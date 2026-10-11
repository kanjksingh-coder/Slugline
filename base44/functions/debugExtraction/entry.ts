// TEMP debug — returns the raw Anthropic extraction output so we can inspect the model's shape.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { callAnthropic } from '../../shared/anthropic.ts';
import { EXTRACTION_PROMPT } from '../../shared/extraction.ts';

function parseJsonResponse(text: string): any | null {
  if (!text) return null;
  let t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start >= 0 && end > start) t = t.slice(start, end + 1);
  try { return JSON.parse(t); } catch (e) { return { __parseError: String(e), __raw: text }; }
}

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const text = body.text || "Robotics club info session Thursday November 6 5pm Engineering 2 Room 399. Register at https://robotics.ucsc.edu/join.";
    const userPrompt = `Source type: manual\nSource label: debug\nPublished at: unknown\nSource timezone: America/Los_Angeles\n\nAnnouncement text:\n"""\n${text}\n"""\n\nReturn ONLY a JSON object matching the schema. No markdown, no commentary.`;
    const res = await callAnthropic({ system: EXTRACTION_PROMPT, messages: [{ role: "user", content: userPrompt }], maxTokens: 2048, temperature: 0 });
    return Response.json({ rawText: res.text, parsed: parseJsonResponse(res.text), model: res.model, tokens: { in: res.inputTokens, out: res.outputTokens } });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}