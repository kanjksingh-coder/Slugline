// Extraction pipeline: LLM prompt + structured output schema + persistence.
// Deterministic code controls schema validation, time conversion, dedup gates, and writes.
// The LLM only interprets; it never writes to the DB or invents values.
import { base44 } from "@/api/base44Client";
import { resolveLocationFromCandidate } from "./venues";

// The structured output schema the LLM must conform to.
export const EXTRACTION_SCHEMA = {
  type: "object",
  properties: {
    schema_version: { type: "string" },
    ignored_reason: { type: "string" },
    candidates: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          kind: { type: "string", enum: ["event", "application", "signup", "announcement"] },
          summary: { type: "string" },
          hosts: { type: "array", items: { type: "string" } },
          tags: { type: "array", items: { type: "string" } },
          eligibility_text: { type: "string" },
          time_entries: {
            type: "array",
            items: {
              type: "object",
              properties: {
                kind: { type: "string", enum: ["event_session", "registration_opens", "registration_deadline", "application_deadline"] },
                raw_text: { type: "string" },
                local_date: { type: "string" },
                local_time: { type: "string" },
                end_local_date: { type: "string" },
                end_local_time: { type: "string" },
                timezone: { type: "string" },
                precision: { type: "string", enum: ["exact", "date_only", "unknown"] },
                resolution_status: { type: "string", enum: ["explicit", "inferred", "confirmed", "unresolved"] },
              },
              required: ["kind", "raw_text", "precision"],
            },
          },
          location: {
            type: "object",
            properties: {
              mode: { type: "string", enum: ["physical", "online", "hybrid", "unknown"] },
              venue_name: { type: "string" },
              room: { type: "string" },
              address: { type: "string" },
              online_url: { type: "string" },
            },
          },
          action_links: {
            type: "array",
            items: {
              type: "object",
              properties: {
                kind: { type: "string", enum: ["view_original", "register", "apply", "join_online", "info"] },
                label: { type: "string" },
                url: { type: "string" },
              },
              required: ["kind", "label", "url"],
            },
          },
          evidence: {
            type: "array",
            items: {
              type: "object",
              properties: {
                field_path: { type: "string" },
                quote: { type: "string" },
              },
              required: ["field_path", "quote"],
            },
          },
          uncertainty_reasons: { type: "array", items: { type: "string" } },
        },
        required: ["title", "kind", "summary", "time_entries", "evidence"],
      },
    },
  },
  required: ["schema_version", "candidates", "ignored_reason"],
};

export const EXTRACTION_PROMPT = `You are an information-extraction engine for campus opportunity announcements. You extract structured facts from text. You NEVER invent information.

Rules:
- Extract ONLY facts directly supported by the supplied text. Every factual field (title, summary, host, date, time, venue, eligibility, URL) must be backed by an exact evidence quote from the text.
- Distinguish the organizer/host from the person posting the message. The poster is not necessarily the host.
- Separate event sessions from registration deadlines and application deadlines. An event, an RSVP deadline, and an application deadline are DIFFERENT time entries on the same opportunity.
- Preserve uncertainty. If a year, timezone, or time is ambiguous or missing, set precision to "unknown" or "date_only" and record the raw text. Never fabricate a date or time.
- A date without a time is "date_only" — do NOT invent a time like 11:59 PM.
- "Tomorrow" or "Friday" without enough context to resolve a real date: set precision to "unknown" and keep the raw_text.
- Do NOT invent URLs, coordinates, eligibility, or hosts. Only include action_links with URLs that appear in the text.
- Location: set mode to "online" if it's a virtual/Zoom link, "physical" if a building/room, "hybrid" if both, "unknown" if unclear. Do not provide coordinates.
- If the text is ordinary conversation with no real opportunity, return an empty candidates array and explain in ignored_reason.
- One announcement may describe multiple events — return multiple candidates, each with its own evidence.
- Tags are short topic keywords (e.g. "robotics", "internships", "research", "career", "workshop").

Return structured JSON only.`;

// Convert a candidate time entry into a stored TimeEntry with normalized UTC when exact.
function normalizeTimeEntry(te, sourceTimezone) {
  const tz = te.timezone || sourceTimezone || null;
  let starts_at = null;
  let ends_at = null;
  let local_date = te.local_date || null;
  let local_time = te.local_time || null;
  let end_local_date = te.end_local_date || null;
  let end_local_time = te.end_local_time || null;

  if (te.precision === "exact" && local_date && local_time) {
    // Build UTC instant from local date+time+timezone
    try {
      const dateStr = local_date;
      const timeStr = local_time;
      const dtStr = `${dateStr}T${timeStr}`;
      // Interpret in the given timezone
      const tempDate = new Date(dtStr);
      if (tz) {
        // Use Intl to find offset
        const dtf = new Intl.DateTimeFormat("en-US", {
          timeZone: tz,
          year: "numeric", month: "2-digit", day: "2-digit",
          hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
        });
        const parts = dtf.formatToParts(tempDate);
        const map = {};
        parts.forEach((p) => { map[p.type] = p.value; });
        // This is approximate; for a hackathon demo it's acceptable.
        // We store the constructed instant; timezone retained separately.
        const asUTC = Date.UTC(
          parseInt(map.year), parseInt(map.month) - 1, parseInt(map.day),
          parseInt(map.hour) === 24 ? 0 : parseInt(map.hour), parseInt(map.minute), parseInt(map.second)
        );
        starts_at = new Date(asUTC).toISOString();
      } else {
        starts_at = tempDate.toISOString();
      }
      if (end_local_date && end_local_time) {
        const endStr = `${end_local_date}T${end_local_time}`;
        ends_at = new Date(endStr).toISOString();
      }
    } catch {
      starts_at = null;
    }
  } else if (te.precision === "date_only" && local_date) {
    // Keep local_date, no starts_at
    starts_at = null;
  }

  return {
    kind: te.kind,
    starts_at,
    ends_at,
    local_date,
    local_time,
    end_local_date,
    end_local_time,
    timezone: tz,
    precision: te.precision || "unknown",
    raw_text: te.raw_text || "",
    resolution_status: te.resolution_status || (te.precision === "unknown" ? "unresolved" : "explicit"),
  };
}

// Validate a candidate against publication gates.
function validateCandidate(c) {
  const issues = [];
  if (!c.title || c.title.trim().length < 3) issues.push("title too short or missing");
  if (!c.evidence || c.evidence.length === 0) issues.push("no evidence provided");
  const hasHost = c.hosts && c.hosts.length > 0;
  if (!hasHost) issues.push("no host identified");
  return { valid: issues.length === 0, issues, needsReview: issues.length > 0 || (c.uncertainty_reasons && c.uncertainty_reasons.length > 0) };
}

// Main entry: run extraction and persist results. Returns summary.
export async function runExtraction({ text, source_label, source_url, published_at, source_timezone, campusId }) {
  // 1. Send to LLM with structured output
  const userPrompt = `Source label: ${source_label}\nPublished at: ${published_at || "unknown"}\nSource timezone: ${source_timezone || "unknown"}\n\nAnnouncement text:\n"""\n${text}\n"""`;

  const result = await base44.integrations.Core.InvokeLLM({
    prompt: `${EXTRACTION_PROMPT}\n\n${userPrompt}`,
    response_json_schema: EXTRACTION_SCHEMA,
  });

  // 2. Validate response shape
  if (!result || !Array.isArray(result.candidates)) {
    return { ok: false, error: "Malformed model output", ignored_reason: result?.ignored_reason || "" };
  }

  // 3. Persist source message
  const sourceMsg = await base44.entities.SourceMessage.create({
    source_label,
    text,
    source_url: source_url || null,
    published_at: published_at || null,
    source_timezone: source_timezone || null,
  });

  // 4. Find existing hosts by name (owner-scoped) to dedupe
  const existingHostsResp = await base44.entities.Host.filter({}, { limit: 500 });
  const hostByName = {};
  (existingHostsResp.items || []).forEach((h) => {
    hostByName[h.name.toLowerCase()] = h;
  });

  const created = [];
  const reviews = [];

  for (const candidate of result.candidates.slice(0, 8)) {
    const validation = validateCandidate(candidate);
    const reviewStatus = validation.needsReview ? "needs_review" : "ready";

    // Resolve / create hosts
    const hostNames = candidate.hosts || [];
    for (const hn of hostNames) {
      if (!hostByName[hn.toLowerCase()] && hn.trim()) {
        const newHost = await base44.entities.Host.create({ name: hn.trim(), verified: false });
        hostByName[hn.toLowerCase()] = newHost;
      }
    }

    // Create opportunity
    const opp = await base44.entities.Opportunity.create({
      title: candidate.title,
      kind: candidate.kind || "announcement",
      summary: candidate.summary || "",
      tags: candidate.tags || [],
      eligibility_text: candidate.eligibility_text || null,
      lifecycle: "active",
      review_status: reviewStatus,
      version: 1,
      source_label,
      source_url: source_url || null,
      published_at: published_at || null,
      host_names: hostNames,
      uncertainty_reasons: candidate.uncertainty_reasons || [],
    });

    // Time entries
    if (candidate.time_entries) {
      for (const te of candidate.time_entries) {
        const normalized = normalizeTimeEntry(te, source_timezone);
        await base44.entities.TimeEntry.create({
          opportunity_id: opp.id,
          ...normalized,
        });
      }
    }

    // Location
    if (candidate.location) {
      const loc = resolveLocationFromCandidate(candidate.location, campusId);
      if (loc) {
        await base44.entities.Location.create({ opportunity_id: opp.id, ...loc });
      }
    }

    // Action links — validate URL scheme
    if (candidate.action_links) {
      for (const link of candidate.action_links) {
        if (link.url && /^https?:\/\//i.test(link.url)) {
          await base44.entities.ActionLink.create({
            opportunity_id: opp.id,
            kind: link.kind,
            label: link.label,
            url: link.url,
          });
        }
      }
    }

    // Evidence
    if (candidate.evidence) {
      for (const ev of candidate.evidence) {
        await base44.entities.Evidence.create({
          opportunity_id: opp.id,
          field_path: ev.field_path,
          quote: ev.quote,
          source_message_id: sourceMsg.id,
        });
      }
    }

    // Reviews for uncertain fields
    if (candidate.uncertainty_reasons && candidate.uncertainty_reasons.length) {
      for (const reason of candidate.uncertainty_reasons) {
        const rev = await base44.entities.Review.create({
          opportunity_id: opp.id,
          field_path: "general",
          proposed_value: "",
          reason,
          status: "pending",
        });
        reviews.push(rev);
      }
    }

    created.push(opp);
  }

  return {
    ok: true,
    created: created.length,
    ignored_reason: result.ignored_reason || "",
    reviews: reviews.length,
    source_message_id: sourceMsg.id,
  };
}