// AI-powered location resolver — uses Claude to match ambiguous venue text
// to known campus buildings when the deterministic registry lookup fails.
// The LLM only picks from the provided venue list; it never invents coordinates.

import { callAnthropic } from "./anthropic.ts";
import { CAMPUS_VENUES } from "./venues.ts";

function parseJsonResponse(text: string): any | null {
  if (!text) return null;
  let t = text.trim();
  t = t.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start >= 0 && end > start) t = t.slice(start, end + 1);
  try { return JSON.parse(t); } catch { return null; }
}

// Build a compact list of known venue names for the campus.
function getKnownVenueNames(campusId: string): string[] {
  const campus = CAMPUS_VENUES[campusId];
  if (!campus) return [];
  const names = new Set<string>();
  for (const v of campus.venues) {
    names.add(v.venue_name);
  }
  return Array.from(names);
}

const RESOLVER_PROMPT = `You are a campus location resolver. You match informal or abbreviated venue text to the correct campus building from a known list.

Rules:
- Match based on building name, college affiliation, or common abbreviation. "Kresge Acad 3105" matches "Kresge College". "Engineering 2" or "BE 2" matches "Baskin Engineering". "Earth & Marine" matches "Science Hill".
- Only return a match if you are reasonably confident. If the text is too vague, off-campus, or doesn't clearly correspond to a known building, return null.
- Return ONLY JSON: {"match": "venue_name from the list" | null, "confidence": "high" | "medium" | "low"}`;

export async function resolveLocationWithAI(venueText: string, campusId: string): Promise<{ venue_name: string; latitude: number; longitude: number } | null> {
  const knownNames = getKnownVenueNames(campusId);
  if (knownNames.length === 0 || !venueText?.trim()) return null;

  const userMsg = `Campus: ${(CAMPUS_VENUES[campusId] as any)?.name || campusId}\nKnown buildings: ${JSON.stringify(knownNames)}\n\nVenue text to resolve: "${venueText}"\n\nReturn ONLY JSON.`;

  try {
    const res = await callAnthropic({
      system: RESOLVER_PROMPT,
      messages: [{ role: "user", content: userMsg }],
      maxTokens: 64,
      temperature: 0,
    });
    const parsed = parseJsonResponse(res.text);
    if (!parsed?.match) return null;

    // Validate the match is actually in the registry — the LLM must pick from the list.
    const campus = CAMPUS_VENUES[campusId];
    const hit = campus?.venues.find(
      (v) => v.venue_name?.toLowerCase() === String(parsed.match).toLowerCase()
    );
    if (!hit) return null;

    return { venue_name: hit.venue_name, latitude: hit.latitude, longitude: hit.longitude };
  } catch {
    return null;
  }
}