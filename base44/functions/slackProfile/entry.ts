import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';

// Workspace-registered Slack app-user connector ("Slugline Slack").
const CONNECTOR_ID = "6acbcccbb4a819b4a264b0ee";

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    // Current app user's Slack OAuth token — kept server-side, never returned to the client.
    const { accessToken } = await base44.asServiceRole.connectors.getCurrentAppUserConnection(CONNECTOR_ID);

    // Slack users.identity: read-only, returns the user and team. Requires identity.basic.
    const res = await fetch(`https://slack.com/api/users.identity?token=${encodeURIComponent(accessToken)}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const details = await res.text();
      return Response.json({ error: 'Slack identity fetch failed', details }, { status: 502 });
    }
    const data = await res.json();
    if (!data.ok) {
      return Response.json({ error: data.error || 'Slack API error' }, { status: 502 });
    }

    return Response.json({
      user_id: data.user?.id,
      name: data.user?.name,
      team_id: data.team?.id,
      team_name: data.team?.name,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}