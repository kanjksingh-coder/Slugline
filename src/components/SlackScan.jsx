import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Loader2, ScanLine, Shield, AlertTriangle, CheckCircle2, Hash, ExternalLink } from "lucide-react";
import { KindBadge, ReviewBadge } from "@/components/StatusBadge";

const RANGES = [
  { value: 1, label: "Last 1 day" },
  { value: 7, label: "Last 7 days" },
  { value: 14, label: "Last 14 days" },
  { value: 30, label: "Last 30 days" },
];

export default function SlackScan() {
  const navigate = useNavigate();
  const [days, setDays] = useState(7);
  const [consented, setConsented] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const canScan = consented && !scanning;

  const handleScan = async () => {
    if (!canScan) return;
    setScanning(true);
    setError(null);
    setResult(null);
    try {
      const res = await base44.functions.invoke("scanSlack", { days });
      setResult(res.data);
    } catch (e) {
      setError(e?.message || "Scan failed. The Slack or AI provider may be unavailable.");
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="mt-4 pt-4 border-t border-slate-100 space-y-4">
      <div>
        <p className="text-sm font-medium text-slate-900">Scan Slack for opportunities</p>
        <p className="text-xs text-slate-500 mt-0.5">Reads recent messages from up to 30 channels you're in and extracts events, deadlines, and sign-ups. Nothing is posted or modified.</p>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1 flex items-center gap-1"><Hash className="w-3 h-3" /> Look back</label>
        <select value={days} onChange={(e) => setDays(parseInt(e.target.value))} className="w-full sm:w-48 px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/10">
          {RANGES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
        <div className="flex gap-2">
          <Shield className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-800">Matching message content is sent to the AI extraction provider to identify opportunities. No credentials or private DMs are sent.</p>
        </div>
      </div>

      <label className="flex items-start gap-2 cursor-pointer">
        <input type="checkbox" checked={consented} onChange={(e) => setConsented(e.target.checked)} className="mt-0.5" />
        <span className="text-xs text-slate-600">I understand matching message content will be sent to the AI provider for extraction.</span>
      </label>

      {error && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /><span>{error}</span>
        </div>
      )}

      <button onClick={handleScan} disabled={!canScan} className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed">
        {scanning ? <><Loader2 className="w-4 h-4 animate-spin" /> Scanning… this can take a minute</> : <><ScanLine className="w-4 h-4" /> Scan Slack</>}
      </button>

      {result && !result.ok && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {result.error === "not_connected" && "Slack isn't connected. Connect it above first."}
            {result.error === "slack_list_failed" && "We couldn't read your Slack channels. Your connection may be missing channel-read access — try reconnecting."}
            {result.error === "slack_failed" && "We couldn't reach Slack right now. Please try again later."}
            {!["not_connected", "slack_list_failed", "slack_failed"].includes(result.error) && "Scan failed. Please try again."}
          </span>
        </div>
      )}

      {result && result.ok && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Stat label="Channels scanned" value={result.channels_scanned} />
            <Stat label="Messages checked" value={result.messages_checked} />
            <Stat label="Opportunities found" value={result.opportunities_found} />
            <Stat label="Duplicates skipped" value={result.duplicates_skipped} />
          </div>

          {result.messages_checked === 0 && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-600">
              <span>No messages found in your channels in the last {result.days} days. Try a wider range.</span>
            </div>
          )}

          {result.opportunities.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {result.opportunities.length} opportunit{result.opportunities.length === 1 ? "y" : "ies"} extracted — review below
              </p>
              <ul className="space-y-2">
                {result.opportunities.map((opp) => (
                  <li key={opp.id} className="p-3 rounded-lg border border-slate-200 bg-white">
                    <div className="flex items-center gap-1.5 mb-1">
                      <KindBadge kind={opp.kind} />
                      {opp.review_status === "needs_review" && <ReviewBadge status={opp.review_status} />}
                    </div>
                    <button onClick={() => navigate(`/opportunities/${opp.id}`)} className="text-left text-sm font-medium text-slate-900 hover:underline">{opp.title}</button>
                    {opp.host_names && opp.host_names.length > 0 && (
                      <p className="text-xs text-slate-500 mt-0.5">{opp.host_names.join(", ")}</p>
                    )}
                  </li>
                ))}
              </ul>
              <button onClick={() => navigate("/")} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-900 hover:underline mt-1">
                Go to dashboard <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="text-lg font-semibold text-slate-900">{value}</p>
    </div>
  );
}