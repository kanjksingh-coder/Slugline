// Gmail scan orchestrator — runs entirely server-side. Uses the signed-in
// student's own Gmail connection (app-user token), verifies read-only scope,
// lists up to 25 matching messages (excluding spam/trash), dedups by message
// id, decodes bodies, runs extraction, and persists opportunities under the
// caller's ownership. Never modifies emails.
import { GMAIL_CONNECTOR_ID } from "./gmail.ts";
import { runLLMExtraction, persistCandidate } from "./extraction.ts";

const GMAIL_READONLY_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const GMAIL_API = "https://gmail.googleapis.com/gmail/v1";
const GOOGLE_TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo";
const MAX_MESSAGES = 25;
const MAX_BODY_CHARS = 12000;

function decodeBase64Url(b64) {
  if (!b64) return "";
  const std = b64.replace(/-/g, "+").replace(/_/g, "/");
  const pad = std + "=".repeat((4 - (std.length % 4)) % 4);
  try { return atob(pad); } catch { return ""; }
}

function getPartText(parts, mime) {
  for (const p of parts || []) {
    if (p.mimeType === mime && p.body && p.body.data) return decodeBase64Url(p.body.data);
    if (p.parts) { const n = getPartText(p.parts, mime); if (n) return n; }
  }
  return "";
}

function stripHtml(html) {
  return (html || "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/\s+/g, " ").trim();
}

function extractMessageText(payload) {
  const headers = {};
  (payload.headers || []).forEach((h) => { headers[(h.name || "").toLowerCase()] = h.value || ""; });
  let body = "";
  if (payload.body && payload.body.data) body = decodeBase64Url(payload.body.data);
  if (!body && payload.parts) {
    body = getPartText(payload.parts, "text/plain");
    if (!body) body = stripHtml(getPartText(payload.parts, "text/html"));
  }
  if (body.length > MAX_BODY_CHARS) body = body.slice(0, MAX_BODY_CHARS);
  return { subject: headers.subject || "", from: headers.from || "", date: headers.date || "", body };
}

export async function scanGmail(base44, { days, from } = {}) {
  const user = await base44.auth.me();
  if (!user) throw new Error("Unauthorized");

  // 1. The signed-in user must have a verified Gmail connection.
  const connResp = await base44.entities.UserGmailConnection.filter({ owner_user_id: user.id }, { limit: 1 });
  const connRec = (connResp.items || [])[0];
  if (!connRec || connRec.status !== "connected" || !connRec.connected_email) {
    return { ok: false, error: "not_connected" };
  }
  const mailbox = connRec.connected_email;

  // 2. Obtain the app-user token and confirm gmail.readonly was granted.
  let accessToken;
  try {
    const conn = await base44.asServiceRole.connectors.getCurrentAppUserConnection(GMAIL_CONNECTOR_ID);
    accessToken = conn.accessToken;
  } catch (e) {
    return { ok: false, error: "not_connected" };
  }
  let scopes = [];
  try {
    const tiRes = await fetch(`${GOOGLE_TOKENINFO_URL}?access_token=${encodeURIComponent(accessToken)}`, { signal: AbortSignal.timeout(10000) });
    if (tiRes.ok) { const ti = await tiRes.json(); scopes = (ti.scope || "").split(" ").filter(Boolean); }
  } catch (e) { /* best-effort */ }
  if (!scopes.includes(GMAIL_READONLY_SCOPE)) {
    return { ok: false, error: "permission_missing" };
  }

  // 3. Build the Gmail search query (date range + optional sender, exclude spam/trash).
  const beforeMs = Date.now();
  const dayCount = Math.max(1, Math.min(90, parseInt(days) || 7));
  const afterMs = beforeMs - dayCount * 86400000;
  let q = `after:${Math.floor(afterMs / 1000)} before:${Math.floor(beforeMs / 1000)} -in:spam -in:trash`;
  if (from && from.trim()) q += ` from:${from.trim()}`;

  // 4. List up to MAX_MESSAGES message ids (paginate).
  const authHeader = { Authorization: `Bearer ${accessToken}` };
  const messageIds = [];
  let pageToken = null;
  while (messageIds.length < MAX_MESSAGES) {
    let listUrl = `${GMAIL_API}/users/me/messages?max=${MAX_MESSAGES - messageIds.length}&q=${encodeURIComponent(q)}`;
    if (pageToken) listUrl += `&pageToken=${encodeURIComponent(pageToken)}`;
    const listRes = await fetch(listUrl, { headers: authHeader, signal: AbortSignal.timeout(10000) });
    if (!listRes.ok) return { ok: false, error: "gmail_list_failed", status: listRes.status };
    const listData = await listRes.json();
    for (const m of listData.messages || []) messageIds.push(m.id);
    pageToken = listData.nextPageToken;
    if (!pageToken) break;
  }
  const candidateIds = messageIds.slice(0, MAX_MESSAGES);

  if (candidateIds.length === 0) {
    return { ok: true, mailbox, days: dayCount, emails_checked: 0, opportunities_found: 0, duplicates_skipped: 0, failures: 0, ignored: 0, opportunities: [], message: "no_emails" };
  }

  // 5. Dedup: message ids that already produced an opportunity for this user (RLS-scoped).
  const processedIds = new Set();
  try {
    const dupRes = await base44.entities.Opportunity.filter({ gmail_message_id: { $in: candidateIds } }, { limit: 100, fields: ["gmail_message_id"] });
    (dupRes.items || []).forEach((o) => { if (o.gmail_message_id) processedIds.add(o.gmail_message_id); });
  } catch (e) { /* best-effort */ }

  // 6. Campus id for venue resolution.
  let campusId = "ucsc";
  try {
    const profRes = await base44.entities.Profile.filter({}, { limit: 1 });
    const p = (profRes.items || [])[0];
    if (p && p.campus_id) campusId = p.campus_id;
  } catch (e) { /* default ucsc */ }

  // 7. Load existing hosts once for dedup across the whole scan.
  const hostByName = {};
  try {
    const hostsResp = await base44.entities.Host.filter({}, { limit: 500 });
    (hostsResp.items || []).forEach((h) => { hostByName[h.name.toLowerCase()] = h; });
  } catch (e) { /* best-effort */ }

  // 8. Process each non-duplicate message sequentially.
  let emailsChecked = 0, opportunitiesFound = 0, duplicatesSkipped = 0, failures = 0, ignored = 0;
  const createdOpps = [];
  for (const msgId of candidateIds) {
    if (processedIds.has(msgId)) { duplicatesSkipped++; continue; }
    emailsChecked++;
    try {
      const msgRes = await fetch(`${GMAIL_API}/users/me/messages/${msgId}?format=full`, { headers: authHeader, signal: AbortSignal.timeout(15000) });
      if (!msgRes.ok) { failures++; continue; }
      const msg = await msgRes.json();
      const { from, date, body } = extractMessageText(msg.payload || {});
      if (!body || body.trim().length < 1) { ignored++; continue; }

      const publishedAt = date ? new Date(date).toISOString() : null;
      const sourceLabel = `Gmail: ${from || "unknown sender"}`;
      const sourceMsg = await base44.entities.SourceMessage.create({
        source_label: sourceLabel, text: body, source_url: null,
        published_at: publishedAt, source_timezone: null,
      });

      const extraction = await runLLMExtraction(base44, body, sourceLabel, publishedAt, null);
      if (extraction.error) { failures++; continue; }
      if (!extraction.candidates || extraction.candidates.length === 0) { ignored++; continue; }

      for (const candidate of extraction.candidates.slice(0, 8)) {
        const opp = await persistCandidate(base44, candidate, {
          sourceLabel, sourceUrl: null, publishedAt, sourceTimezone: null, campusId,
          sourceMessageId: sourceMsg.id, gmailMessageId: msgId, mailbox,
        }, hostByName);
        if (opp) {
          opportunitiesFound++;
          createdOpps.push({ id: opp.id, title: opp.title, kind: opp.kind, host_names: opp.host_names, review_status: opp.review_status });
        }
      }
    } catch (e) {
      failures++; // a failed message is not marked processed — it can be retried next scan
    }
  }

  return { ok: true, mailbox, days: dayCount, emails_checked: emailsChecked, opportunities_found: opportunitiesFound, duplicates_skipped: duplicatesSkipped, failures, ignored, opportunities: createdOpps };
}