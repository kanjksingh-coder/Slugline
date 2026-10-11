// Schedule extraction agent — uses Anthropic (Claude) vision to read an uploaded
// class-schedule PDF or image and return structured weekly class sessions.
// One developer-owned key powers the call; the file is fetched via a short-lived
// signed URL, base64-encoded, and sent as a vision content block.
import { callAnthropic } from "./anthropic.ts";

const SCHEDULE_PROMPT = `You are a class-schedule extraction agent for a university student. You are given an image or PDF of the student's weekly class schedule. Extract every recurring class session visible in the document.

For each class, extract:
- course_name: the course title or code (e.g. "CSE 101" or "Introduction to Algorithms"). Use the most specific name shown.
- days: an array of weekday names the class meets, spelled out: "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday".
- start_time: the start time. Use 12-hour with am/pm (e.g. "10:00 am") or 24-hour (e.g. "10:00") — keep what the document shows.
- end_time: the end time, same format.
- location: building and room if shown (e.g. "Engineering 2, Room 399"). Empty string if not shown.
- instructor: instructor name if shown. Empty string if not shown.

Rules:
- Extract ONLY real recurring class sessions. Ignore headers, footers, notes, exam dates, office hours, and one-off events.
- If a class meets on multiple days, list all days in the "days" array as a single entry.
- If a time is ambiguous, do your best to interpret it and keep the raw format you read.
- Do not invent values that are not visible in the document.

Return ONLY a JSON object: {"classes":[...]}. If no classes are found, return {"classes":[]}. No markdown, no commentary.`;

function parseJsonResponse(text: string): any | null {
  if (!text) return null;
  let t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start >= 0 && end > start) t = t.slice(start, end + 1);
  try { return JSON.parse(t); } catch { return null; }
}

function bytesToBase64(bytes: Uint8Array): string {
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  }
  return btoa(chunks.join(""));
}

export async function runScheduleExtraction(base44: any, { fileUri, contentType }: { fileUri: string; contentType: string }) {
  // 1. Short-lived signed URL so the server can fetch the privately-stored file.
  const signed = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri, expires_in: 300 });
  const resp = await fetch(signed.signed_url, { signal: AbortSignal.timeout(30000) });
  if (!resp.ok) throw new Error("Could not read the uploaded schedule file");
  const buf = await resp.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const base64 = bytesToBase64(bytes);

  // 2. Build the vision content block (PDF document vs image).
  // Detect the real image type from magic bytes — the uploaded content-type header
  // can disagree with the actual bytes (e.g. a JPEG served as image/png).
  const isPdf = contentType === "application/pdf" || (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46); // %PDF
  let imageMediaType = "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) imageMediaType = "image/jpeg";
  else if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) imageMediaType = "image/png";
  const mediaBlock = isPdf
    ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: base64 } }
    : { type: "image", source: { type: "base64", media_type: imageMediaType, data: base64 } };

  // 3. Call Claude with the schedule + extraction prompt.
  const res = await callAnthropic({
    system: SCHEDULE_PROMPT,
    messages: [{ role: "user", content: [mediaBlock, { type: "text", text: "Extract every class session from this schedule. Return ONLY the JSON object." }] }],
    maxTokens: 2048,
    temperature: 0,
  });

  const parsed = parseJsonResponse(res.text);
  if (!parsed || !Array.isArray(parsed.classes)) return { classes: [] };
  return { classes: parsed.classes };
}