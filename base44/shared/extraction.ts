// Server-side extraction pipeline — mirrors src/lib/extraction.js so the Gmail
// scan can run entirely backend-side (tokens never reach the client).
// The LLM only interprets; deterministic code validates, normalizes, and writes.
import { resolveLocationFromCandidate } from "./venues.ts";
import { resolveLocationWithAI } from "./locationResolver.ts";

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
              properties: { field_path: { type: "string" }, quote: { type: "string" } },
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

function normalizeTimeEntry(te, sourceTimezone) {
  const tz = te.timezone || sourceTimezone || null;
  let starts_at = null, ends_at = null;
  const local_date = te.local_date || null;
  const local_time = te.local_time || null;
  const end_local_date = te.end_local_date || null;
  const end_local_time = te.end_local_time || null;

  if (te.precision === "exact" && local_date && local_time) {
    try {
      const dtStr = `${local_date}T${local_time}`;
      const tempDate = new Date(dtStr);
      if (tz) {
        const dtf = new Intl.DateTimeFormat("en-US", {
          timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
          hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
        });
        const map = {};
        dtf.formatToParts(tempDate).forEach((p) => { map[p.type] = p.value; });
        const asUTC = Date.UTC(
          parseInt(map.year), parseInt(map.month) - 1, parseInt(map.day),
          parseInt(map.hour) === 24 ? 0 : parseInt(map.hour), parseInt(map.minute), parseInt(map.second)
        );
        starts_at = new Date(asUTC).toISOString();
      } else {
        starts_at = tempDate.toISOString();
      }
      if (end_local_date && end_local_time) {
        ends_at = new Date(`${end_local_date}T${end_local_time}`).toISOString();
      }
    } catch { starts_at = null; }
  }
  return {
    kind: te.kind,
    starts_at, ends_at,
    local_date, local_time, end_local_date, end_local_time,
    timezone: tz,
    precision: te.precision || "unknown",
    raw_text: te.raw_text || "",
    resolution_status: te.resolution_status || (te.precision === "unknown" ? "unresolved" : "explicit"),
  };
}

function validateCandidate(c) {
  const issues = [];
  if (!c.title || c.title.trim().length < 3) issues.push("title too short or missing");
  if (!c.evidence || c.evidence.length === 0) issues.push("no evidence provided");
  if (!c.hosts || c.hosts.length === 0) issues.push("no host identified");
  return { valid: issues.length === 0, issues, needsReview: issues.length > 0 || (c.uncertainty_reasons && c.uncertainty_reasons.length > 0) };
}

// Run the LLM extraction. Returns { candidates, ignored_reason } or { error }.
export async function runLLMExtraction(base44, text, sourceLabel, publishedAt, sourceTimezone) {
  const userPrompt = `Source label: ${sourceLabel}\nPublished at: ${publishedAt || "unknown"}\nSource timezone: ${sourceTimezone || "unknown"}\n\nAnnouncement text:\n"""\n${text}\n"""`;
  let result;
  try {
    result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: `${EXTRACTION_PROMPT}\n\n${userPrompt}`,
      response_json_schema: EXTRACTION_SCHEMA,
    });
  } catch (e) {
    return { error: "extraction_failed", candidates: [], ignored_reason: "" };
  }
  if (!result || !Array.isArray(result.candidates)) {
    return { error: "malformed_output", candidates: [], ignored_reason: result?.ignored_reason || "" };
  }
  return { candidates: result.candidates, ignored_reason: result.ignored_reason || "" };
}

// Persist one candidate as an Opportunity + related records, owned by the caller
// (user-scoped entity writes enforce created_by_id). hostByName is a shared,
// mutable dedup map so hosts aren't re-created across candidates.
export async function persistCandidate(base44, candidate, opts, hostByName) {
  const { sourceLabel, sourceUrl, publishedAt, sourceTimezone, campusId, sourceMessageId, gmailMessageId, mailbox, slackChannelId, slackMessageTs } = opts;
  const validation = validateCandidate(candidate);
  const reviewStatus = validation.needsReview ? "needs_review" : "ready";

  const hostNames = candidate.hosts || [];
  for (const hn of hostNames) {
    const key = (hn || "").toLowerCase();
    if (!hostByName[key] && hn.trim()) {
      const newHost = await base44.entities.Host.create({ name: hn.trim(), verified: false });
      hostByName[key] = newHost;
    }
  }

  const opp = await base44.entities.Opportunity.create({
    title: candidate.title,
    kind: candidate.kind || "announcement",
    summary: candidate.summary || "",
    tags: candidate.tags || [],
    eligibility_text: candidate.eligibility_text || null,
    lifecycle: "active",
    review_status: reviewStatus,
    version: 1,
    source_label: sourceLabel,
    source_url: sourceUrl || null,
    published_at: publishedAt || null,
    host_names: hostNames,
    uncertainty_reasons: candidate.uncertainty_reasons || [],
    gmail_message_id: gmailMessageId || null,
    source_mailbox: mailbox || null,
    slack_channel_id: slackChannelId || null,
    slack_message_ts: slackMessageTs || null,
  });

  if (candidate.time_entries) {
    for (const te of candidate.time_entries) {
      await base44.entities.TimeEntry.create({ opportunity_id: opp.id, ...normalizeTimeEntry(te, sourceTimezone) });
    }
  }
  if (candidate.location) {
    const loc = resolveLocationFromCandidate(candidate.location, campusId);
    // If the deterministic registry didn't match, try AI-powered resolution
    // to catch abbreviated/alternate building names (e.g. "Kresge Acad" → Kresge College).
    if (loc && !loc.latitude && (loc.mode === "physical" || loc.mode === "hybrid") && loc.venue_name) {
      const aiHit = await resolveLocationWithAI(loc.venue_name, campusId);
      if (aiHit) {
        loc.latitude = aiHit.latitude;
        loc.longitude = aiHit.longitude;
        loc.venue_name = aiHit.venue_name;
        loc.geocode_status = "approximate";
      }
    }
    if (loc) await base44.entities.Location.create({ opportunity_id: opp.id, ...loc });
  }
  if (candidate.action_links) {
    for (const link of candidate.action_links) {
      if (link.url && /^https?:\/\//i.test(link.url)) {
        await base44.entities.ActionLink.create({ opportunity_id: opp.id, kind: link.kind, label: link.label, url: link.url });
      }
    }
  }
  if (candidate.evidence) {
    for (const ev of candidate.evidence) {
      await base44.entities.Evidence.create({ opportunity_id: opp.id, field_path: ev.field_path, quote: ev.quote, source_message_id: sourceMessageId });
    }
  }
  if (candidate.uncertainty_reasons && candidate.uncertainty_reasons.length) {
    for (const reason of candidate.uncertainty_reasons) {
      await base44.entities.Review.create({ opportunity_id: opp.id, field_path: "general", proposed_value: "", reason, status: "pending" });
    }
  }
  return opp;
}