// Shared Gmail connection adapter for the getGmailConnectionStatus,
// verifyGmailConnection, and disconnectGmail backend functions.
// Keeps the connector id, Gmail profile verification, scope inspection,
// and the connection-record state machine in one place so the HTTP
// handlers stay thin and UI code never touches provider tokens.

export const GMAIL_CONNECTOR_ID = "6acaf336d2abac34d316bb5c";
const GMAIL_READONLY_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const GMAIL_PROFILE_URL = "https://gmail.googleapis.com/gmail/v1/users/me/profile";
const GOOGLE_TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo";

function isConfigured() {
  return !!GMAIL_CONNECTOR_ID && GMAIL_CONNECTOR_ID !== "PENDING_REGISTRATION";
}

async function findRecord(base44, userId) {
  const res = await base44.entities.UserGmailConnection.filter({ owner_user_id: userId }, { limit: 1 });
  return (res.items || [])[0];
}

function categorizeHttpError(status) {
  if (status === 401 || status === 403) return { code: "permission_denied", status: "reconnect_required" };
  if (status === 429) return { code: "rate_limited", status: "temporarily_unavailable" };
  return { code: "provider_error", status: "temporarily_unavailable" };
}

export async function getConnectionStatus(base44) {
  const user = await base44.auth.me();
  if (!user) return { status: "unauthorized" };
  if (!isConfigured()) return { status: "not_configured" };
  const rec = await findRecord(base44, user.id);
  if (!rec) return { status: "disconnected" };
  return {
    status: rec.status,
    connected_email: rec.connected_email || null,
    last_verified_at: rec.last_verified_at || null,
    last_error_code: rec.last_error_code || null,
  };
}

// Writes the record, rechecking the generation so a late verification
// cannot restore a connection that was disconnected mid-flight.
async function writeRecord(base44, userId, fields, generationAtStart) {
  const current = await findRecord(base44, userId);
  if (current && current.connection_generation !== generationAtStart) {
    return; // a disconnect or new connect happened mid-flight — drop this write
  }
  if (current) {
    await base44.entities.UserGmailConnection.update(current.id, fields);
    return;
  }
  // Narrow the duplicate-creation window for a brand-new connection.
  const recheck = await findRecord(base44, userId);
  if (recheck) {
    if (recheck.connection_generation === generationAtStart) {
      await base44.entities.UserGmailConnection.update(recheck.id, fields);
    }
    return;
  }
  await base44.entities.UserGmailConnection.create({
    owner_user_id: userId,
    provider: "gmail",
    connection_generation: 1,
    ...fields,
  });
}

export async function verifyGmailConnection(base44) {
  const user = await base44.auth.me();
  if (!user) throw new Error("Unauthorized");
  if (!isConfigured()) return { status: "not_configured" };

  const rec = await findRecord(base44, user.id);
  const generationAtStart = rec ? rec.connection_generation : 0;
  const now = new Date().toISOString();

  // 1. Obtain the current app user's Gmail token (server-side only, never returned).
  let accessToken;
  try {
    const conn = await base44.asServiceRole.connectors.getCurrentAppUserConnection(GMAIL_CONNECTOR_ID);
    accessToken = conn.accessToken;
  } catch (e) {
    await writeRecord(base44, user.id, { status: "disconnected", connected_email: null, last_error_code: "no_connection", disconnected_at: now }, generationAtStart);
    return { status: "disconnected", last_error_code: "no_connection" };
  }

  // 2. Inspect granted scopes server-side — a profile call alone doesn't prove gmail.readonly.
  let grantedScopes = [];
  try {
    const tiRes = await fetch(`${GOOGLE_TOKENINFO_URL}?access_token=${encodeURIComponent(accessToken)}`, { signal: AbortSignal.timeout(10000) });
    if (tiRes.ok) {
      const ti = await tiRes.json();
      grantedScopes = (ti.scope || "").split(" ").filter(Boolean);
    }
  } catch (e) { /* best-effort scope inspection */ }
  const hasReadonly = grantedScopes.includes(GMAIL_READONLY_SCOPE);

  // 3. Validate access via the Gmail profile endpoint (no message contents fetched).
  const profileRes = await fetch(GMAIL_PROFILE_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!profileRes.ok) {
    const cat = categorizeHttpError(profileRes.status);
    await writeRecord(base44, user.id, { status: cat.status, last_error_code: cat.code, last_verified_at: now }, generationAtStart);
    return { status: cat.status, last_error_code: cat.code };
  }
  const profile = await profileRes.json();
  const email = profile.emailAddress || null;

  if (!hasReadonly) {
    await writeRecord(base44, user.id, { status: "permission_missing", connected_email: email, granted_scopes: grantedScopes, last_verified_at: now, last_error_code: "readonly_scope_missing" }, generationAtStart);
    return { status: "permission_missing", connected_email: email, last_error_code: "readonly_scope_missing" };
  }

  // 4. Persist connected — only if no disconnect happened mid-flight.
  const connectedAt = (!rec || !rec.connected_at) ? now : rec.connected_at;
  await writeRecord(base44, user.id, {
    status: "connected",
    connected_email: email,
    granted_scopes: grantedScopes,
    last_verified_at: now,
    last_error_code: null,
    connected_at: connectedAt,
  }, generationAtStart);

  return { status: "connected", connected_email: email, last_verified_at: now };
}

export async function disconnectGmail(base44) {
  const user = await base44.auth.me();
  if (!user) throw new Error("Unauthorized");
  if (!isConfigured()) return { status: "not_configured" };

  const rec = await findRecord(base44, user.id);
  const now = new Date().toISOString();

  // Disable local access first and bump the generation so a late verify can't restore it.
  if (rec) {
    await base44.entities.UserGmailConnection.update(rec.id, {
      status: "disconnected",
      connected_email: null,
      disconnected_at: now,
      last_error_code: null,
      connection_generation: (rec.connection_generation || 0) + 1,
    });
  }

  return { status: "disconnected" };
}