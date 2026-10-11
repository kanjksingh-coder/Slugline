import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { SLACK_CONNECTOR_ID } from "@/lib/slackConnector";
import SlackScan from "./SlackScan";
import { Slack, Loader2, RefreshCw, LogIn, CheckCircle2, XCircle } from "lucide-react";

export default function SlackConnect() {
  const [authed, setAuthed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [profile, setProfile] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState(null);

  // Rule 2: the data fetch doubles as the connection check.
  const fetchData = async () => {
    setFetching(true);
    setError(null);
    try {
      const res = await base44.functions.invoke("slackProfile", {});
      setProfile(res.data);
      setConnected(true);
    } catch (e) {
      setConnected(false);
      setProfile(null);
      setError(e?.message || "Not connected");
    } finally {
      setFetching(false);
    }
  };

  // Rule 1: gate on auth before rendering any connector UI.
  useEffect(() => {
    base44.auth.isAuthenticated().then(async (isAuthed) => {
      setAuthed(isAuthed);
      if (isAuthed) await fetchData();
      setLoading(false);
    });
  }, []);

  // Rule 3: open OAuth in a popup, poll for close, then re-fetch.
  const handleConnect = async () => {
    setError(null);
    try {
      const url = await base44.connectors.connectAppUser(SLACK_CONNECTOR_ID);
      const popup = window.open(url, "_blank");
      const timer = setInterval(() => {
        if (!popup || popup.closed) {
          clearInterval(timer);
          fetchData();
        }
      }, 500);
    } catch (e) {
      setError(e?.message || "Failed to start connection");
    }
  };

  const handleDisconnect = async () => {
    try {
      await base44.connectors.disconnectAppUser(SLACK_CONNECTOR_ID);
      setConnected(false);
      setProfile(null);
      setError(null);
    } catch (e) {
      setError(e?.message || "Failed to disconnect");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin" /> Checking Slack…
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <button
          onClick={() => base44.auth.redirectToLogin()}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-900 hover:underline"
        >
          <LogIn className="w-4 h-4" /> Sign in to connect Slack
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Slack className="w-5 h-5 text-purple-600" />
          <h3 className="font-semibold text-slate-900">Slack</h3>
          {connected ? (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-600">
              <CheckCircle2 className="w-3.5 h-3.5" /> Connected
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
              <XCircle className="w-3.5 h-3.5" /> Not connected
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {connected && (
            <button onClick={fetchData} disabled={fetching} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500" title="Refresh">
              <RefreshCw className={fetching ? "w-4 h-4 animate-spin" : "w-4 h-4"} />
            </button>
          )}
          {connected ? (
            <button onClick={handleDisconnect} className="text-sm text-slate-500 hover:text-slate-700">Disconnect</button>
          ) : (
            <button
              onClick={handleConnect}
              disabled={fetching}
              className="px-3 py-1.5 text-sm rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Connect Slack
            </button>
          )}
        </div>
      </div>

      {fetching && !profile && (
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading…
        </div>
      )}

      {!connected && !fetching && (
        <p className="text-sm text-slate-500">
          Connect your Slack account to verify access. Read-only identity check — nothing is posted or modified.
        </p>
      )}

      {profile && (
        <div className="space-y-3">
          <div>
            <p className="text-xs text-slate-400 uppercase tracking-wide">User</p>
            <p className="text-sm font-medium text-slate-900">{profile.name || profile.user_id}</p>
          </div>
          {profile.team_name && (
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide">Workspace</p>
              <p className="text-sm font-medium text-slate-900">{profile.team_name}</p>
            </div>
          )}
        </div>
      )}

      {connected && <SlackScan />}
    </div>
  );
}