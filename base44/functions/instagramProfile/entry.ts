import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Workspace-registered Instagram Business app-user connector ("Slugline").
const CONNECTOR_ID = "6aca949dc3cf55f53dc1828d";

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // Current app user's Instagram OAuth token — kept server-side, never returned to the client.
    const { accessToken } = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);

    // Instagram Graph API: token goes as a query param, NOT an Authorization header.
    const meUrl = `https://graph.instagram.com/me?fields=id,username&access_token=${encodeURIComponent(accessToken)}`;
    const meRes = await fetch(meUrl, { signal: AbortSignal.timeout(10000) });
    if (!meRes.ok) {
      const details = await meRes.text();
      return Response.json({ error: 'Instagram profile fetch failed', details }, { status: 502 });
    }
    const me = await meRes.json();

    // Read-only: fetch the 5 most recent media posts. No publish/mutate calls.
    const mediaUrl = `https://graph.instagram.com/${me.id}/media?fields=id,caption,media_type,media_url,permalink,timestamp&access_token=${encodeURIComponent(accessToken)}&limit=5`;
    const mediaRes = await fetch(mediaUrl, { signal: AbortSignal.timeout(10000) });
    if (!mediaRes.ok) {
      const details = await mediaRes.text();
      return Response.json({ error: 'Instagram media fetch failed', details }, { status: 502 });
    }
    const media = await mediaRes.json();

    return Response.json({
      username: me.username,
      user_id: me.id,
      posts: (media.data || []).map((p) => ({
        id: p.id,
        caption: p.caption || "",
        media_type: p.media_type,
        media_url: p.media_url || null,
        permalink: p.permalink,
        timestamp: p.timestamp,
      })),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}