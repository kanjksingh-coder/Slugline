import React from "react";
import { cn } from "@/lib/utils";

const KIND_STYLES = {
  event: { label: "Event", className: "bg-blue-50 text-blue-700 border-blue-200" },
  application: { label: "Application", className: "bg-purple-50 text-purple-700 border-purple-200" },
  signup: { label: "Sign-up", className: "bg-amber-50 text-amber-700 border-amber-200" },
  announcement: { label: "Announcement", className: "bg-slate-50 text-slate-600 border-slate-200" },
};

const LIFECYCLE_STYLES = {
  active: null,
  cancelled: { label: "Cancelled", className: "bg-red-50 text-red-700 border-red-200" },
  archived: { label: "Archived", className: "bg-slate-100 text-slate-500 border-slate-200" },
};

export function KindBadge({ kind }) {
  const s = KIND_STYLES[kind] || KIND_STYLES.announcement;
  return <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border", s.className)}>{s.label}</span>;
}

export function LifecycleBadge({ lifecycle }) {
  const s = LIFECYCLE_STYLES[lifecycle];
  if (!s) return null;
  return <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border", s.className)}>{s.label}</span>;
}

export function ReviewBadge({ status }) {
  if (status === "needs_review") {
    return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border bg-orange-50 text-orange-700 border-orange-200">Needs review</span>;
  }
  return null;
}

export function ModeBadge({ mode }) {
  const map = {
    physical: { label: "In person", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    online: { label: "Online", className: "bg-sky-50 text-sky-700 border-sky-200" },
    hybrid: { label: "Hybrid", className: "bg-indigo-50 text-indigo-700 border-indigo-200" },
    unknown: { label: "Location unknown", className: "bg-slate-50 text-slate-500 border-slate-200" },
  };
  const s = map[mode] || map.unknown;
  return <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border", s.className)}>{s.label}</span>;
}