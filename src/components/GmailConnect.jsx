import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { GMAIL_CONNECTOR_ID } from "@/lib/gmailConnector";
import { Mail, Loader2, RefreshCw, LogIn, CheckCircle2, XCircle, AlertTriangle, ShieldCheck, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

export default function GmailConnect() {
  const [authed, setAuthed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("disconnected");
  const [email, setEmail] = useState(null);
  const [lastVerified, setLastVerified] = useState(null);
  const [busy, setBusy] = useState(null); // "connecting" | "verifying" | "disconnecting"
  const [popupOpen, setPopupOpen] = useState(false);
  const [notice, setNotice] = useState(null);
  const [noticeLink, setNoticeLink] = useState(null);

  const applyStatus = (data) => {
    setStatus(data.status);
    setEmail(data.connected_email || null);
    setLastVerified(data.last_verified_at || null);
  };

  const fetchStatus = async () => {
    try {
      const res = await base44.functions.invoke("getGmailConnectionStatus", {});
      applyStatus(res.data);
    } catch (e) {
      setStatus("disconnected");
    }
  };

  // Rule 1: gate on auth before rendering any connector UI.
  useEffect(() => {
    base44.auth.isAuthenticated().then(async (isAuthed) => {
      setAuthed(isAuthed);
      if (isAuthed) await fetchStatus();
      setLoading(false);
    });
  }, []);

  const handleVerify = async () => {
    setBusy("verifying");
    setNotice(null);
    setNoticeLink(null);
    try {
      const res = await base44.functions.invoke("verifyGmailConnection", {});
      applyStatus(res.data);
    } catch (e) {
      setNotice("We couldn't check Gmail right now. Please try again later.");
    } finally {
      setBusy(null);
    }
  };

  // Rule 3: open OAuth in a popup, poll for close, then verify (real backend check).
  const handleConnect = async () => {
    setBusy("connecting");
    setNotice(null);
    setNoticeLink(null);
    try {
      const url = await base44.connectors.connectAppUser(GMAIL_CONNECTOR_ID);
      const popup = window.open(url, "_blank");
      if (!popup) {
        window.location.href = url; // popup blocked — redirect fallback
        return;
      }
      setPopupOpen(true);
      const timer = setInterval(() => {
        if (!popup || popup.closed) {
          clearInterval(timer);
          setPopupOpen(false);
          setBusy(null);
          handleVerify();
        }
      }, 500);
    } catch (e) {
      setBusy(null);
      setNotice("Gmail wasn't connected. You can try again whenever you're ready.");
    }
  };

  const handleDisconnect = async () => {
    const ok = window.confirm("Disconnect this Gmail account? Slugline will stop accessing it.");
    if (!ok) return;
    setBusy("disconnecting");
    setNotice(null);
    setNoticeLink(null);
    try {
      await base44.functions.invoke("disconnectGmail", {}); // disable local access first
    } catch (e) { /* best-effort local disable */ }
    let revoked = true;
    try {
      await base44.connectors.disconnectAppUser(GMAIL_CONNECTOR_ID);
    } catch (e) {
      revoked = false;
    }
    await fetchStatus();
    setBusy(null);
    if (!revoked) {
      setNotice("Slugline stopped accessing Gmail. To fully remove the connection, visit your Google account connections.");
      setNoticeLink("https://myaccount.google.com/connections");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin" /> Checking Gmail…
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <button onClick={() => base44.auth.redirectToLogin()} className="inline-flex items-center gap-2 text-sm font-medium text-slate-900 hover:underline">
          <LogIn className="w-4 h-4" /> Sign in to connect Gmail
        </button>
      </div>
    );
  }

  const configured = GMAIL_CONNECTOR_ID !== "PENDING_REGISTRATION";

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5" aria-live="polite">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <Mail className="w-5 h-5 text-slate-700" />
          <h3 className="font-semibold text-slate-900">Gmail</h3>
          <StatusPill status={status} />
        </div>
        <div className="flex items-center gap-2">
          {["connected", "reconnect_required", "permission_missing"].includes(status) && (
            <button onClick={handleVerify} disabled={!!busy} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500" title="Check connection" aria-label="Check connection">
              <RefreshCw className={cn("w-4 h-4", busy === "verifying" && "animate-spin")} />
            </button>
          )}
        </div>
      </div>

      {!configured && (
        <p className="text-sm text-slate-500">Gmail connection is not available yet.</p>
      )}

      {configured && status === "disconnected" && (
        <>
          <p className="text-sm text-slate-500 mb-3">
            Connect Gmail to find opportunities in your email. Slugline requests read-only access. It cannot send, edit, or delete your emails. Connecting verifies your account; it does not start an email scan.
          </p>
          <button onClick={handleConnect} disabled={!!busy} className="inline-flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50">
            {busy === "connecting" ? <><Loader2 className="w-4 h-4 animate-spin" /> Connecting…</> : <><Mail className="w-4 h-4" /> Connect Gmail</>}
          </button>
          <p className="text-xs text-slate-400 mt-3 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" /> Read-only. Your password stays with Google.
          </p>
        </>
      )}

      {popupOpen && (
        <p className="text-sm text-slate-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Complete the Google sign-in in the other window…</p>
      )}

      {busy === "verifying" && !popupOpen && (
        <p className="text-sm text-slate-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Checking connection…</p>
      )}

      {status === "connected" && email && (
        <div className="space-y-2">
          <div>
            <p className="text-xs text-slate-400 uppercase tracking-wide">Connected Gmail</p>
            <p className="text-sm font-medium text-slate-900">{email}</p>
          </div>
          {lastVerified && <p className="text-xs text-slate-400">Last checked {new Date(lastVerified).toLocaleString()}</p>}
          <p className="text-xs text-slate-400">Email scanning will be available in the next update.</p>
          <button onClick={handleDisconnect} disabled={!!busy} className="text-sm text-slate-500 hover:text-slate-700 disabled:opacity-50">
            {busy === "disconnecting" ? "Disconnecting…" : "Disconnect"}
          </button>
        </div>
      )}

      {status === "reconnect_required" && (
        <div className="space-y-2">
          <p className="text-sm text-amber-700 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> Please reconnect Gmail to restore access.</p>
          <button onClick={handleConnect} disabled={!!busy} className="inline-flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50">
            {busy === "connecting" ? <><Loader2 className="w-4 h-4 animate-spin" /> Connecting…</> : "Reconnect Gmail"}
          </button>
        </div>
      )}

      {status === "permission_missing" && (
        <div className="space-y-2">
          <p className="text-sm text-amber-700">Gmail read access is needed to scan opportunities. You can continue using Slugline without connecting.</p>
          <button onClick={handleConnect} disabled={!!busy} className="inline-flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50">
            Authorize again
          </button>
        </div>
      )}

      {status === "temporarily_unavailable" && (
        <p className="text-sm text-slate-500">We couldn't check Gmail right now. Please try again later.</p>
      )}

      {notice && <p className="text-sm text-slate-500 mt-3">{notice}</p>}
      {noticeLink && (
        <a href={noticeLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-700 mt-1">
          Google account connections <ExternalLink className="w-3 h-3" />
        </a>
      )}
    </section>
  );
}

function StatusPill({ status }) {
  if (status === "connected") return <span className="inline-flex items-center gap-1 text-xs text-emerald-600"><CheckCircle2 className="w-3.5 h-3.5" /> Connected</span>;
  if (status === "disconnected") return <span className="inline-flex items-center gap-1 text-xs text-slate-400"><XCircle className="w-3.5 h-3.5" /> Not connected</span>;
  if (status === "reconnect_required" || status === "permission_missing") return <span className="inline-flex items-center gap-1 text-xs text-amber-600"><AlertTriangle className="w-3.5 h-3.5" /> Action needed</span>;
  if (status === "temporarily_unavailable") return <span className="inline-flex items-center gap-1 text-xs text-slate-400"><AlertTriangle className="w-3.5 h-3.5" /> Unavailable</span>;
  if (status === "not_configured") return <span className="inline-flex items-center gap-1 text-xs text-slate-400"><XCircle className="w-3.5 h-3.5" /> Not available</span>;
  return null;
}