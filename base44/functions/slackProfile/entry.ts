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

    // Slack auth.test: read-only, works with any valid user token, returns user and team.
    const res = await fetch('https://slack.com/api/auth.test', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      const details = await res.text();
      return Response.json({ error: 'Slack auth check failed', details }, { status: 502 });
    }
    const data = await res.json();
    if (!data.ok) {
      return Response.json({ error: data.error || 'Slack API error' }, { status: 502 });
    }

    return Response.json({
      user_id: data.user_id,
      name: data.user,
      team_id: data.team_id,
      team_name: data.team,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}