// Slack scan orchestrator — runs entirely server-side. Uses the signed-in
// student's own Slack connection (app-user token), lists channels they're in,
// reads recent messages, dedups by message ts, runs extraction, and persists
// opportunities under the caller's ownership. Never posts or modifies anything.
import { SLACK_CONNECTOR_ID } from "./slack.ts";
import { runLLMExtraction, persistCandidate } from "./extraction.ts";

const SLACK_API = "https://slack.com/api";
const MAX_CHANNELS = 30;
const MAX_MESSAGES = 25;
const MIN_TEXT_LENGTH = 40;

export async function scanSlack(base44, { days } = {}) {
  const user = await base44.auth.me();
  if (!user) throw new Error("Unauthorized");

  // 1. Obtain the app-user Slack token (server-side only).
  let accessToken;
  try {
    const conn = await base44.asServiceRole.connectors.getCurrentAppUserConnection(SLACK_CONNECTOR_ID);
    accessToken = conn.accessToken;
  } catch (e) {
    return { ok: false, error: "not_connected" };
  }

  // 2. Verify the token with auth.test.
  const testRes = await fetch(`${SLACK_API}/auth.test`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!testRes.ok) return { ok: false, error: "slack_failed" };
  const test = await testRes.json();
  if (!test.ok) return { ok: false, error: "not_connected", detail: test.error };

  const dayCount = Math.max(1, Math.min(30, parseInt(days) || 7));
  const oldest = Math.floor((Date.now() - dayCount * 86400000) / 1000);
  const latest = Math.floor(Date.now() / 1000);

  // 3. List channels the user is a member of (public + private).
  const channels = [];
  let cursor = null;
  while (channels.length < 200) {
    let url = `${SLACK_API}/conversations.list?limit=200&types=public_channel,private_channel`;
    if (cursor) url += `&cursor=${encodeURIComponent(cursor)}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(10000) });
    if (!res.ok) return { ok: false, error: "slack_list_failed" };
    const data = await res.json();
    if (!data.ok) return { ok: false, error: "slack_list_failed", detail: data.error };
    for (const c of (data.channels || [])) {
      if (c.is_member && !c.is_archived) channels.push({ id: c.id, name: c.name });
    }
    cursor = data.response_metadata && data.response_metadata.next_cursor;
    if (!cursor) break;
  }
  const scanChannels = channels.slice(0, MAX_CHANNELS);

  // 4. Campus id for venue resolution.
  let campusId = "ucsc";
  try {
    const profRes = await base44.entities.Profile.filter({}, { limit: 1 });
    const p = (profRes.items || [])[0];
    if (p && p.campus_id) campusId = p.campus_id;
  } catch (e) { /* default ucsc */ }

  // 5. Load existing hosts once for dedup across the whole scan.
  const hostByName = {};
  try {
    const hostsResp = await base44.entities.Host.filter({}, { limit: 500 });
    (hostsResp.items || []).forEach((h) => { hostByName[h.name.toLowerCase()] = h; });
  } catch (e) { /* best-effort */ }

  // 6. Collect candidate messages from each channel.
  const candidates = [];
  for (const ch of scanChannels) {
    if (candidates.length >= MAX_MESSAGES) break;
    try {
      const hres = await fetch(`${SLACK_API}/conversations.history?channel=${ch.id}&oldest=${oldest}&latest=${latest}&limit=50`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10000),
      });
      if (!hres.ok) continue;
      const hdata = await hres.json();
      if (!hdata.ok) continue;
      for (const m of (hdata.messages || [])) {
        if (candidates.length >= MAX_MESSAGES) break;
        // skip bot/system messages (keep file_share which carries real text)
        if (m.subtype && m.subtype !== "file_share") continue;
        const text = (m.text || "").trim();
        if (text.length < MIN_TEXT_LENGTH) continue;
        candidates.push({ channel: ch, ts: m.ts, text });
      }
    } catch (e) { /* skip unreadable channel */ }
  }

  if (candidates.length === 0) {
    return { ok: true, days: dayCount, channels_scanned: scanChannels.length, messages_checked: 0, opportunities_found: 0, duplicates_skipped: 0, failures: 0, ignored: 0, opportunities: [], message: "no_messages" };
  }

  // 7. Dedup by slack message ts (RLS-scoped to the caller).
  const tsKeys = candidates.map((c) => c.ts);
  const processedKeys = new Set();
  try {
    const dupRes = await base44.entities.Opportunity.filter({ slack_message_ts: { $in: tsKeys } }, { limit: 100, fields: ["slack_message_ts"] });
    (dupRes.items || []).forEach((o) => { if (o.slack_message_ts) processedKeys.add(o.slack_message_ts); });
  } catch (e) { /* best-effort */ }

  // 8. Process each non-duplicate message sequentially.
  let messagesChecked = 0, opportunitiesFound = 0, duplicatesSkipped = 0, failures = 0, ignored = 0;
  const createdOpps = [];
  for (const cand of candidates) {
    if (processedKeys.has(cand.ts)) { duplicatesSkipped++; continue; }
    messagesChecked++;
    try {
      const publishedAt = cand.ts ? new Date(parseFloat(cand.ts) * 1000).toISOString() : null;
      const sourceLabel = `Slack: #${cand.channel.name}`;
      const sourceMsg = await base44.entities.SourceMessage.create({
        source_label: sourceLabel, text: cand.text, source_url: null,
        published_at: publishedAt, source_timezone: null,
      });

      const extraction = await runLLMExtraction(base44, cand.text, sourceLabel, publishedAt, null);
      if (extraction.error) { failures++; continue; }
      if (!extraction.candidates || extraction.candidates.length === 0) { ignored++; continue; }

      for (const candidate of extraction.candidates.slice(0, 8)) {
        const opp = await persistCandidate(base44, candidate, {
          sourceLabel, sourceUrl: null, publishedAt, sourceTimezone: null, campusId,
          sourceMessageId: sourceMsg.id, slackChannelId: cand.channel.id, slackMessageTs: cand.ts,
        }, hostByName);
        if (opp) {
          opportunitiesFound++;
          createdOpps.push({ id: opp.id, title: opp.title, kind: opp.kind, host_names: opp.host_names, review_status: opp.review_status });
        }
      }
    } catch (e) {
      failures++;
    }
  }

  return { ok: true, days: dayCount, channels_scanned: scanChannels.length, messages_checked: messagesChecked, opportunities_found: opportunitiesFound, duplicates_skipped: duplicatesSkipped, failures, ignored, opportunities: createdOpps };
}