import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Plug, Loader2, FileText, Trash2, AlertCircle } from "lucide-react";

export default function Sources() {
  const [messages, setMessages] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const resp = await base44.entities.SourceMessage.filter({}, { sort: "-created_date", limit: 100 });
      setMessages(resp.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (msg) => {
    if (!confirm("Delete this source message and all its derived opportunities, evidence, and time entries?")) return;
    // Delete derived records
    const [times, locs, links, evidence, opps] = await Promise.all([
      base44.entities.TimeEntry.filter({ opportunity_id: { $exists: true } }, { limit: 500 }),
      base44.entities.Location.filter({}, { limit: 500 }),
      base44.entities.ActionLink.filter({}, { limit: 500 }),
      base44.entities.Evidence.filter({ source_message_id: msg.id }, { limit: 500 }),
      base44.entities.Opportunity.filter({ source_label: msg.source_label }, { limit: 500 }),
    ]);
    // Only delete opportunities whose evidence came solely from this message
    const oppIdsFromMsg = new Set((evidence.items || []).map((e) => e.opportunity_id));
    for (const ev of (evidence.items || [])) {
      await base44.entities.Evidence.delete(ev.id);
    }
    for (const o of (opps.items || [])) {
      if (oppIdsFromMsg.has(o.id)) {
        // delete related time entries, locations, links
        for (const t of (times.items || []).filter((t) => t.opportunity_id === o.id)) await base44.entities.TimeEntry.delete(t.id);
        for (const l of (locs.items || []).filter((l) => l.opportunity_id === o.id)) await base44.entities.Location.delete(l.id);
        for (const l of (links.items || []).filter((l) => l.opportunity_id === o.id)) await base44.entities.ActionLink.delete(l.id);
        await base44.entities.Opportunity.delete(o.id);
      }
    }
    await base44.entities.SourceMessage.delete(msg.id);
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Sources</h1>
        <p className="text-sm text-slate-500 mt-1">Imported source messages. Manual import is the active path. Live connectors (Slack, Discord, Gmail) are deferred — they require authorized API access not yet configured.</p>
      </div>

      {/* Connector status */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">Connectors</h2>
        <div className="space-y-2">
          <ConnectorRow name="Manual paste" status="active" desc="Paste announcement text — always available." />
          <ConnectorRow name="Slack" status="deferred" desc="Requires an installed app in a controlled workspace. Not connected." />
          <ConnectorRow name="Discord" status="deferred" desc="Requires a bot with message-content intent. Not connected." />
          <ConnectorRow name="Gmail" status="deferred" desc="Restricted OAuth scope. Not connected." />
        </div>
      </div>

      {/* Source messages */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">Imported messages ({messages?.length || 0})</h2>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 text-slate-400 animate-spin" /></div>
        ) : !messages || messages.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">No messages imported yet.</p>
        ) : (
          <div className="space-y-2">
            {messages.map((m) => (
              <div key={m.id} className="flex items-start justify-between gap-3 p-3 rounded-lg border border-slate-200">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                    <span className="text-sm font-medium text-slate-900">{m.source_label}</span>
                    {m.source_label?.includes("synthetic") && <span className="text-xs px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">synthetic</span>}
                  </div>
                  <p className="text-xs text-slate-400 truncate">{m.text.slice(0, 120)}{m.text.length > 120 ? "..." : ""}</p>
                  <p className="text-xs text-slate-400 mt-1">Imported {new Date(m.created_date).toLocaleString()}</p>
                </div>
                <button onClick={() => handleDelete(m)} className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ConnectorRow({ name, status, desc }) {
  const styles = {
    active: { dot: "bg-emerald-500", label: "Active", text: "text-emerald-600" },
    deferred: { dot: "bg-slate-300", label: "Not connected", text: "text-slate-400" },
  };
  const s = styles[status];
  return (
    <div className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <Plug className="w-4 h-4 text-slate-400 shrink-0" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-900">{name}</p>
          <p className="text-xs text-slate-400">{desc}</p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <span className={`w-2 h-2 rounded-full ${s.dot}`} />
        <span className={`text-xs font-medium ${s.text}`}>{s.label}</span>
      </div>
    </div>
  );
}