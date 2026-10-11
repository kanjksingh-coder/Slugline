// Stage 2 — Anthropic multi-agent coordinator pipeline.
// One developer-owned key powers three agents:
//   1. Coordinator  — routes a source message: process or ignore, by source type.
//   2. Extraction   — interprets the message into structured candidates (same schema
//                     as the legacy InvokeLLM path; deterministic code still validates/writes).
//   3. Verification — scores field-level confidence and flags low-confidence fields
//                     into the Review queue that feeds the dashboard.
// Persistence is delegated to the existing persistCandidate so writes, dedup, and
// venue resolution stay identical to the legacy path.
import { EXTRACTION_PROMPT, persistCandidate } from "./extraction.ts";
import { callAnthropic } from "./anthropic.ts";
import { runEnhancedVerification } from "./crossSourceVerifier.ts";

const CAMPUS_NAMES: Record<string, string> = {
  ucsc: "UC Santa Cruz",
};

const COORDINATOR_PROMPT = `You are the Slugline coordinator. You decide whether a campus source message should be processed for opportunity extraction or ignored.

A real opportunity is an event, application, signup, or announcement with a concrete host, time, or call to action. Ignore casual chat, personal notes, empty text, off-topic conversation, or messages with no actionable campus content.

Return ONLY a JSON object: {"action":"process"|"ignore","reason":"short explanation"}. When in doubt, choose "process".`;

const VERIFICATION_PROMPT = `You are a verification agent for campus opportunity extraction. You are given the original message text and one extracted candidate. Score your confidence in each field based ONLY on how well the text supports it.

Only flag fields that are uncertain, unsupported by the text, internally inconsistent, or likely fabricated. Do not flag fields that are clearly supported or intentionally left empty (e.g. optional eligibility).

Valid field_path values: "title", "summary", "hosts", "time_entries", "location", "eligibility_text", "action_links".

Return ONLY JSON: {"fields":[{"field_path":"...","confidence":"high"|"medium"|"low","reason":"..."}],"overall_confidence":"high"|"medium"|"low"}`;

// Deterministic coercion — the model occasionally returns a string field as an array
// or vice versa; the writer expects exact types, so normalize before persisting.
function asString(v: any): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return v.map(asString).join(" ");
  return String(v);
}
function asStringArray(v: any): string[] {
  if (!v) return [];
  if (Array.isArray(v)) return v.map(asString).filter((s) => s);
  if (typeof v === "string") return [v];
  return [];
}
const OPP_KINDS = ["event", "application", "signup", "announcement"];
const TIME_KINDS = ["event_session", "registration_opens", "registration_deadline", "application_deadline"];
const LINK_KINDS = ["view_original", "register", "apply", "join_online", "info"];
function clampEnum(v: any, allowed: string[], dflt: string): string {
  return typeof v === "string" && allowed.includes(v) ? v : dflt;
}
function normalizeCandidate(c: any): any {
  return {
    title: asString(c.title),
    kind: clampEnum(c.kind, OPP_KINDS, "announcement"),
    summary: asString(c.summary),
    hosts: asStringArray(c.hosts),
    tags: asStringArray(c.tags),
    eligibility_text: c.eligibility_text == null ? null : asString(c.eligibility_text),
    time_entries: (c.time_entries || []).map((te: any) => ({ ...te, kind: clampEnum(te.kind, TIME_KINDS, "event_session"), raw_text: asString(te.raw_text) })),
    location: c.location || undefined,
    action_links: (c.action_links || []).map((l: any) => ({ ...l, kind: clampEnum(l.kind, LINK_KINDS, "info"), label: asString(l.label), url: asString(l.url) })),
    evidence: (c.evidence || []).map((ev: any) => ({ ...ev, quote: asString(ev.quote), field_path: asString(ev.field_path) })),
    uncertainty_reasons: asStringArray(c.uncertainty_reasons),
  };
}

// Robust JSON extraction from an LLM text response (strips fences, slices to outer braces).
function parseJsonResponse(text: string): any | null {
  if (!text) return null;
  let t = text.trim();
  t = t.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start >= 0 && end > start) t = t.slice(start, end + 1);
  try { return JSON.parse(t); } catch { return null; }
}

export async function runCoordinator(text: string, sourceType: string) {
  const userMsg = `Source type: ${sourceType}\n\nMessage:\n"""\n${text.slice(0, 4000)}\n"""\n\nReturn ONLY JSON.`;
  try {
    const res = await callAnthropic({ system: COORDINATOR_PROMPT, messages: [{ role: "user", content: userMsg }], maxTokens: 64, temperature: 0 });
    return parseJsonResponse(res.text) || { action: "process", reason: "coordinator returned no JSON" };
  } catch {
    return { action: "process", reason: "coordinator unavailable, proceeding" };
  }
}

// Anthropic has no forced JSON-schema mode here, so the exact shape must be specified in the
// prompt. The model otherwise invents its own structure (objects with inline "evidence", singular
// "host", "times" with "type", etc.). This spec matches the legacy EXTRACTION_SCHEMA exactly.
const EXTRACTION_FORMAT = `OUTPUT FORMAT — return ONLY this exact JSON shape, nothing else. Every scalar field MUST be a plain string (never an object, never an array). Put supporting quotes in the "evidence" array, NOT inline on fields.

{
  "schema_version": "1.0",
  "ignored_reason": "",
  "candidates": [
    {
      "title": "string (plain string, NOT an object)",
      "kind": "event" | "application" | "signup" | "announcement",
      "summary": "string (plain string)",
      "hosts": ["string", "string"],
      "tags": ["string"],
      "eligibility_text": "string",
      "time_entries": [
        {
          "kind": "event_session" | "registration_opens" | "registration_deadline" | "application_deadline",
          "raw_text": "string",
          "local_date": "YYYY-MM-DD or null",
          "local_time": "HH:MM or null",
          "end_local_date": "YYYY-MM-DD or null",
          "end_local_time": "HH:MM or null",
          "timezone": "IANA timezone or null",
          "precision": "exact" | "date_only" | "unknown",
          "resolution_status": "explicit" | "inferred" | "confirmed" | "unresolved"
        }
      ],
      "location": {
        "mode": "physical" | "online" | "hybrid" | "unknown",
        "venue_name": "string",
        "room": "string",
        "address": "string",
        "online_url": "string"
      },
      "action_links": [
        { "kind": "view_original" | "register" | "apply" | "join_online" | "info", "label": "string", "url": "string" }
      ],
      "evidence": [
        { "field_path": "title|summary|hosts|time_entries|location|eligibility_text|action_links", "quote": "exact quote from the text" }
      ],
      "uncertainty_reasons": ["string"]
    }
  ]
}

Critical: "title" and "summary" are STRINGS. "hosts" is an ARRAY of strings. Use "time_entries" (not "times"), "kind" (not "type"). Use "action_links" with "kind" (not "type"). Do not add "evidence" as a sub-field of any object — collect all quotes in the top-level "evidence" array. If there is no real opportunity, return {"schema_version":"1.0","ignored_reason":"...","candidates":[]}.`;

export async function runExtractionAgent(text: string, sourceLabel: string, publishedAt: string | null, sourceTimezone: string | null, sourceType: string) {
  const userPrompt = `Source type: ${sourceType}\nSource label: ${sourceLabel}\nPublished at: ${publishedAt || "unknown"}\nSource timezone: ${sourceTimezone || "unknown"}\n\nAnnouncement text:\n"""\n${text}\n"""\n\nReturn ONLY the JSON object described above. No markdown fences, no commentary.`;
  try {
    const res = await callAnthropic({ system: `${EXTRACTION_PROMPT}\n\n${EXTRACTION_FORMAT}`, messages: [{ role: "user", content: userPrompt }], maxTokens: 2048, temperature: 0 });
    const parsed = parseJsonResponse(res.text);
    if (!parsed || !Array.isArray(parsed.candidates)) {
      return { error: "malformed_output", candidates: [], ignored_reason: parsed?.ignored_reason || "" };
    }
    return { candidates: parsed.candidates, ignored_reason: parsed.ignored_reason || "" };
  } catch {
    return { error: "extraction_failed", candidates: [], ignored_reason: "" };
  }
}

export async function runVerificationAgent(candidate: any, text: string): Promise<any | null> {
  const userMsg = `Original message:\n"""\n${text.slice(0, 6000)}\n"""\n\nExtracted candidate (JSON):\n${JSON.stringify(candidate).slice(0, 4000)}\n\nReturn ONLY JSON per the instructions.`;
  try {
    const res = await callAnthropic({ system: VERIFICATION_PROMPT, messages: [{ role: "user", content: userMsg }], maxTokens: 256, temperature: 0 });
    return parseJsonResponse(res.text);
  } catch {
    return null;
  }
}

export interface ProcessOptions {
  text: string;
  sourceType: "manual" | "slack" | "gmail";
  sourceLabel: string;
  sourceUrl?: string | null;
  publishedAt?: string | null;
  sourceTimezone?: string | null;
  campusId?: string;
  sourceMessageId?: string;
  gmailMessageId?: string;
  mailbox?: string;
  slackChannelId?: string;
  slackMessageTs?: string;
  hostByName?: Record<string, any>;
}

// Full per-message pipeline: coordinator -> extraction -> per-candidate verify + persist.
// Scans pass sourceMessageId + hostByName; manual import passes neither (they're created/loaded here).
export async function processMessageWithAgents(base44: any, opts: ProcessOptions) {
  const { text, sourceType, sourceLabel, sourceUrl, publishedAt, sourceTimezone, campusId, gmailMessageId, mailbox, slackChannelId, slackMessageTs } = opts;

  // Source message (create only for manual import; scans pass their own).
  let sourceMsgId = opts.sourceMessageId;
  if (!sourceMsgId) {
    const sm = await base44.entities.SourceMessage.create({
      source_label: sourceLabel, text,
      source_url: sourceUrl || null, published_at: publishedAt || null,
      source_timezone: sourceTimezone || null,
    });
    sourceMsgId = sm.id;
  }

  // Host dedup map (scans share one across the whole scan; manual import loads its own).
  let hostByName = opts.hostByName;
  if (hostByName === undefined) {
    hostByName = {};
    try {
      const r = await base44.entities.Host.filter({}, { limit: 500 });
      (r.items || []).forEach((h) => { hostByName[h.name.toLowerCase()] = h; });
    } catch { /* best-effort */ }
  }

  // 1. Coordinator — route or ignore.
  const coord = await runCoordinator(text, sourceType);
  if (coord.action === "ignore") {
    return { ok: true, created: 0, ignored_reason: coord.reason || "ignored by coordinator", reviews: 0, opportunities: [] };
  }

  // 2. Extraction agent.
  const extraction = await runExtractionAgent(text, sourceLabel, publishedAt, sourceTimezone, sourceType);
  if (extraction.error) return { ok: false, error: extraction.error, created: 0, reviews: 0, opportunities: [] };
  if (!extraction.candidates.length) {
    return { ok: true, created: 0, ignored_reason: extraction.ignored_reason || "no candidates", reviews: 0, opportunities: [] };
  }

  // 3. Per candidate: persist, then verify and flag low-confidence fields.
  const createdOpps = [];
  let totalReviews = 0;
  for (const rawCandidate of extraction.candidates.slice(0, 8)) {
    const candidate = normalizeCandidate(rawCandidate);
    if (!candidate.title || candidate.title.trim().length < 3) continue;
    const opp = await persistCandidate(base44, candidate, {
      sourceLabel, sourceUrl: sourceUrl || null, publishedAt, sourceTimezone, campusId,
      sourceMessageId: sourceMsgId, gmailMessageId, mailbox, slackChannelId, slackMessageTs,
    }, hostByName);
    if (!opp) continue;
    createdOpps.push({ id: opp.id, title: opp.title, kind: opp.kind, host_names: opp.host_names, review_status: opp.review_status });

    // Verification agent — independent second pass for field-level confidence.
    const ver = await runVerificationAgent(candidate, text);
    if (ver && Array.isArray(ver.fields)) {
      const lowFields = ver.fields.filter((f) => f.confidence === "low" && f.field_path);
      if (lowFields.length > 0) {
        // Enhanced verification: cross-check with other sources + web lookup
        // before marking as unresolved. Only if both fail do we keep needs_review.
        const campusName = (CAMPUS_NAMES as any)[campusId || "ucsc"] || "UC Santa Cruz";
        const enhanced = await runEnhancedVerification(base44, candidate, sourceLabel, campusName);

        if (enhanced.verified) {
          // Cross-source or web lookup confirmed the event — clear the uncertainty.
          opp.review_status = "ready";
          await base44.entities.Opportunity.update(opp.id, {
            review_status: "ready",
            uncertainty_reasons: [],
          });
          const last = createdOpps[createdOpps.length - 1];
          if (last && last.id === opp.id) last.review_status = "ready";
        } else {
          // Both agents failed — keep as needs_review and create review entries.
          for (const f of lowFields) {
            await base44.entities.Review.create({
              opportunity_id: opp.id, field_path: f.field_path,
              proposed_value: "", reason: f.reason || "low confidence", status: "pending",
            });
            totalReviews++;
          }
          if (opp.review_status !== "needs_review") {
            await base44.entities.Opportunity.update(opp.id, { review_status: "needs_review" });
            opp.review_status = "needs_review";
            const last = createdOpps[createdOpps.length - 1];
            if (last && last.id === opp.id) last.review_status = "needs_review";
          }
        }
      }
    }
  }

  return { ok: true, created: createdOpps.length, ignored_reason: "", reviews: totalReviews, opportunities: createdOpps };
}