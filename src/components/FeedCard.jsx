import React from "react";
import { Link } from "react-router-dom";
import { Bookmark, MapPin, Clock, AlertCircle, ExternalLink } from "lucide-react";
import { KindBadge, LifecycleBadge, ReviewBadge, ModeBadge } from "@/components/StatusBadge";
import { formatTimeEntry, deadlineLabel, isDatePassed } from "@/lib/format";
import { getEventSession, getDeadline } from "@/lib/data";
import { cn } from "@/lib/utils";

export default function FeedCard({ opp, saved, onToggleSave, scoreInfo }) {
  const session = getEventSession(opp.time_entries);
  const deadline = getDeadline(opp.time_entries);
  const sessionFmt = session ? formatTimeEntry(session) : null;
  const deadlineFmt = deadline ? formatTimeEntry(deadline) : null;
  const deadlinePassed = deadline ? isDatePassed(deadline) : false;
  const loc = opp.location;

  return (
    <div className={cn(
      "bg-white rounded-xl border p-4 sm:p-5 transition-shadow hover:shadow-md",
      opp.lifecycle === "cancelled" ? "border-red-200 opacity-75" : "border-slate-200",
      opp.review_status === "needs_review" && "border-l-4 border-l-orange-400"
    )}>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <KindBadge kind={opp.kind} />
          {opp.lifecycle !== "active" && <LifecycleBadge lifecycle={opp.lifecycle} />}
          {opp.review_status === "needs_review" && <ReviewBadge status={opp.review_status} />}
        </div>
        <button
          onClick={() => onToggleSave(opp)}
          className={cn("p-1.5 rounded-lg transition-colors", saved ? "text-slate-900 bg-slate-100" : "text-slate-400 hover:text-slate-600 hover:bg-slate-50")}
          aria-label={saved ? "Unsave" : "Save"}
        >
          <Bookmark className={cn("w-4 h-4", saved && "fill-current")} />
        </button>
      </div>

      <Link to={`/opportunities/${opp.id}`} className="block group">
        <h3 className="text-base font-semibold text-slate-900 group-hover:underline mb-1 leading-snug">{opp.title}</h3>
      </Link>

      {opp.host_names && opp.host_names.length > 0 && (
        <p className="text-sm text-slate-500 mb-2">{opp.host_names.join(", ")}</p>
      )}

      {opp.summary && <p className="text-sm text-slate-600 mb-3 line-clamp-2">{opp.summary}</p>}

      <div className="space-y-1.5 mb-3">
        {sessionFmt && (
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{sessionFmt.label}</span>
            {sessionFmt.detail && <span className="text-slate-400">· {sessionFmt.detail}</span>}
          </div>
        )}
        {deadlineFmt && (
          <div className={cn("flex items-center gap-2 text-sm", deadlinePassed ? "text-slate-400 line-through" : "text-rose-600 font-medium")}>
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{deadlineLabel(deadline)}</span>
          </div>
        )}
        {loc && (
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              {loc.venue_name || (loc.mode === "online" ? "Online" : "Location not provided")}
              {loc.room && `, ${loc.room}`}
            </span>
            <ModeBadge mode={loc.mode} />
          </div>
        )}
        {!loc && (
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span>Location not provided</span>
          </div>
        )}
      </div>

      {scoreInfo && scoreInfo.reasons && scoreInfo.reasons.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
          {scoreInfo.reasons.map((r, i) => (
            <span key={i} className="inline-flex items-center px-2 py-0.5 rounded-md text-xs bg-slate-100 text-slate-600">{r}</span>
          ))}
        </div>
      )}

      {opp.tags && opp.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {opp.tags.slice(0, 4).map((t) => (
            <span key={t} className="text-xs text-slate-400">#{t}</span>
          ))}
        </div>
      )}
    </div>
  );
}