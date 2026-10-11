// Enhanced verification — multi-agent cross-checking for uncertain opportunities.
// When the initial verification agent flags low confidence, these agents try to
// confirm the event before marking it unresolved:
//   Agent A (Cross-Source): searches existing SourceMessages and Opportunities from
//     other connected sources (Slack, Gmail, Instagram, manual) for the same event.
//   Agent B (Web Lookup): searches the internet via InvokeLLM for the event online.
// Only if BOTH agents fail to confirm do we leave the opportunity as needs_review.

import { callAnthropic } from "./anthropic.ts";

function parseJsonResponse(text: string): any | null {
  if (!text) return null;
  let t = text.trim();
  t = t.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start >= 0 && end > start) t = t.slice(start, end + 1);
  try { return JSON.parse(t); } catch { return null; }
}

// Extract the most distinctive keywords from a title for searching.
function titleKeywords(title: string): string[] {
  if (!title) return [];
  const stop = new Set(["the", "a", "an", "and", "or", "of", "to", "in", "at", "on", "for", "is", "with", "by", "this", "that", "join", "us", "our", "my", "we", "are", "you", "your", "event", "session", "meeting", "workshop", "seminar", "lecture", "talk", "panel", "info", "information", "session"]);
  return title.toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stop.has(w))
    .slice(0, 5);
}

// Agent A: Cross-source verification.
// Searches existing SourceMessages and Opportunities for the same event from
// a different source. If found, the event is cross-verified.
export async function crossCheckSources(base44: any, candidate: any, currentSourceLabel: string): Promise<{
  verified: boolean;
  method: string;
  evidence: string;
}> {
  const title = candidate.title || "";
  const hosts = candidate.hosts || [];
  const keywords = titleKeywords(title);

  // Search Opportunities with similar titles from different sources.
  if (keywords.length >= 2) {
    try {
      // Build a regex that matches if the title contains at least 2 of the keywords.
      const pattern = keywords.map((k) => `(?=.*${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`).join("");
      const oppResp = await base44.entities.Opportunity.filter(
        { title: { $regex: pattern, $options: "i" } },
        { limit: 20, fields: ["title", "source_label", "host_names"] }
      );
      const matches = (oppResp.items || []).filter(
        (o: any) => o.source_label !== currentSourceLabel && o.title?.toLowerCase() !== title.toLowerCase()
      );
      if (matches.length > 0) {
        const m = matches[0];
        return {
          verified: true,
          method: "cross_source",
          evidence: `Found matching opportunity "${m.title}" from source "${m.source_label}"`,
        };
      }
    } catch { /* best-effort */ }
  }

  // Search SourceMessages for text mentioning the title + a host.
  if (title.length >= 5) {
    try {
      const searchTerms = [title, ...hosts].filter(Boolean).slice(0, 2);
      for (const term of searchTerms) {
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 60);
        const msgResp = await base44.entities.SourceMessage.filter(
          { text: { $regex: escaped, $options: "i" } },
          { limit: 10, fields: ["source_label", "text"] }
        );
        const fromOtherSource = (msgResp.items || []).filter(
          (m: any) => m.source_label !== currentSourceLabel
        );
        if (fromOtherSource.length > 0) {
          return {
            verified: true,
            method: "cross_source",
            evidence: `Found mention in ${fromOtherSource.length} message(s) from other sources (${fromOtherSource[0].source_label})`,
          };
        }
      }
    } catch { /* best-effort */ }
  }

  return { verified: false, method: "cross_source", evidence: "No matching entries found in other sources" };
}

// Agent B: Web lookup verification.
// Uses InvokeLLM with internet context to search for the event online.
export async function lookupOnline(base44: any, candidate: any, campusName: string): Promise<{
  verified: boolean;
  method: string;
  evidence: string;
}> {
  const title = candidate.title || "";
  const hosts = (candidate.hosts || []).join(", ");
  const summary = (candidate.summary || "").slice(0, 300);
  const timeEntries = (candidate.time_entries || [])
    .map((te: any) => te.raw_text || te.local_date || "")
    .filter(Boolean)
    .join("; ");

  const prompt = `Search the web for the following campus event and determine if it is a real, verifiable event. Look for official university pages, event calendars, social media posts, or news articles that confirm this event exists.

Event title: ${title}
Host/Organizer: ${hosts}
Campus: ${campusName}
Date info: ${timeEntries}
Description: ${summary}

Return ONLY a JSON object: {"verified": true|false, "confidence": "high"|"medium"|"low", "evidence": "what you found online, or why you could not verify", "source_url": "url if found"}`;

  try {
    const result = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt,
      add_context_from_internet: true,
      model: "gemini_3_flash",
      response_json_schema: {
        type: "object",
        properties: {
          verified: { type: "boolean" },
          confidence: { type: "string" },
          evidence: { type: "string" },
          source_url: { type: "string" },
        },
      },
    });
    if (result && typeof result.verified === "boolean") {
      return {
        verified: result.verified,
        method: "web_lookup",
        evidence: result.evidence || (result.verified ? "Verified online" : "Could not verify online"),
      };
    }
    return { verified: false, method: "web_lookup", evidence: "Web lookup returned no usable result" };
  } catch {
    return { verified: false, method: "web_lookup", evidence: "Web lookup unavailable" };
  }
}

// Orchestrator: runs both agents in parallel. Returns the combined verdict.
// Only returns verified=false if BOTH agents failed to confirm.
export async function runEnhancedVerification(
  base44: any,
  candidate: any,
  currentSourceLabel: string,
  campusName: string
): Promise<{
  verified: boolean;
  cross_source: { verified: boolean; evidence: string };
  web_lookup: { verified: boolean; evidence: string };
  verification_method: string | null;
}> {
  const [crossSource, webLookup] = await Promise.all([
    crossCheckSources(base44, candidate, currentSourceLabel),
    lookupOnline(base44, candidate, campusName),
  ]);

  const verified = crossSource.verified || webLookup.verified;
  const method = crossSource.verified
    ? "cross_source"
    : webLookup.verified
      ? "web_lookup"
      : null;

  return {
    verified,
    cross_source: { verified: crossSource.verified, evidence: crossSource.evidence },
    web_lookup: { verified: webLookup.verified, evidence: webLookup.evidence },
    verification_method: method,
  };
}