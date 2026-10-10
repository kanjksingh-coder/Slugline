import React, { useState, useMemo } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

const KINDS = [
  { value: "", label: "All types" },
  { value: "event", label: "Events" },
  { value: "application", label: "Applications" },
  { value: "signup", label: "Sign-ups" },
  { value: "announcement", label: "Announcements" },
];

const MODES = [
  { value: "", label: "Any mode" },
  { value: "physical", label: "In person" },
  { value: "online", label: "Online" },
  { value: "hybrid", label: "Hybrid" },
];

export default function FilterBar({ filters, onChange, hosts = [], interests = [] }) {
  const update = (key, value) => onChange({ ...filters, [key]: value });

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={filters.q || ""}
          onChange={(e) => update("q", e.target.value)}
          placeholder="Search opportunities..."
          className="w-full pl-9 pr-9 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
        />
        {filters.q && (
          <button onClick={() => update("q", "")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <select
          value={filters.kind || ""}
          onChange={(e) => update("kind", e.target.value)}
          className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        >
          {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
        <select
          value={filters.host_id || ""}
          onChange={(e) => update("host_id", e.target.value)}
          className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        >
          <option value="">All hosts</option>
          {hosts.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
        </select>
        <select
          value={filters.mode || ""}
          onChange={(e) => update("mode", e.target.value)}
          className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        >
          {MODES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </select>
        <select
          value={filters.interest || ""}
          onChange={(e) => update("interest", e.target.value)}
          className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        >
          <option value="">All interests</option>
          {interests.map((i) => <option key={i} value={i}>{i}</option>)}
        </select>
        <label className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border cursor-pointer select-none",
          filters.saved ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600")}>
          <input type="checkbox" checked={!!filters.saved} onChange={(e) => update("saved", e.target.checked)} className="sr-only" />
          Saved only
        </label>
      </div>
    </div>
  );
}