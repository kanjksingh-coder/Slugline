import React, { useMemo } from "react";
import { ChevronLeft, ChevronRight, CalendarDays, AlertCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = {
  event_session: CalendarDays,
  registration_deadline: AlertCircle,
  application_deadline: AlertCircle,
  registration_opens: Clock,
};

const COLORS = {
  event_session: "bg-blue-500",
  registration_deadline: "bg-rose-500",
  application_deadline: "bg-purple-500",
  registration_opens: "bg-amber-500",
};

function buildMonthGrid(year, month) {
  const first = new Date(year, month, 1);
  const startDay = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function entryDateKey(entry) {
  if (entry.starts_at) return new Date(entry.starts_at).toISOString().slice(0, 10);
  if (entry.local_date) return entry.local_date;
  return null;
}

export default function CalendarGrid({ opportunities, view = "month", onEntryClick }) {
  const [cursor, setCursor] = React.useState(new Date());
  const [currentView, setCurrentView] = React.useState(view);

  const entriesByDate = useMemo(() => {
    const map = {};
    for (const opp of opportunities) {
      for (const te of opp.time_entries || []) {
        const key = entryDateKey(te);
        if (!key) continue;
        (map[key] = map[key] || []).push({ entry: te, opportunity: opp });
      }
    }
    return map;
  }, [opportunities]);

  const unscheduled = useMemo(() => {
    return opportunities.filter((o) =>
      !(o.time_entries || []).some((te) => entryDateKey(te))
    );
  }, [opportunities]);

  if (currentView === "agenda") {
    const allEntries = [];
    for (const opp of opportunities) {
      for (const te of opp.time_entries || []) {
        const key = entryDateKey(te);
        if (key) allEntries.push({ entry: te, opportunity: opp, dateKey: key });
      }
    }
    allEntries.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    return (
      <div className="space-y-1">
        <div className="flex justify-end mb-3">
          <button onClick={() => setCurrentView("month")} className="text-sm text-slate-500 hover:text-slate-700">Month view</button>
        </div>
        {allEntries.length === 0 && <p className="text-sm text-slate-400 py-8 text-center">No scheduled entries.</p>}
        {allEntries.map(({ entry, opportunity, dateKey }) => {
          const Icon = ICONS[entry.kind] || CalendarDays;
          const color = COLORS[entry.kind] || "bg-slate-400";
          return (
            <button
              key={`${opportunity.id}-${entry.id}`}
              onClick={() => onEntryClick(opportunity)}
              className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 text-left border border-transparent hover:border-slate-200"
            >
              <div className={cn("w-2 h-2 rounded-full shrink-0", color)} />
              <Icon className="w-4 h-4 text-slate-400 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 truncate">{opportunity.title}</p>
                <p className="text-xs text-slate-500">
                  {new Date(dateKey + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                  {entry.local_time && ` · ${entry.local_time}`}
                  {entry.precision === "date_only" && " · time unspecified"}
                </p>
              </div>
              <span className="text-xs text-slate-400 capitalize">{entry.kind.replace(/_/g, " ")}</span>
            </button>
          );
        })}
        {unscheduled.length > 0 && (
          <div className="pt-4 mt-4 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Unscheduled</p>
            {unscheduled.map((opp) => (
              <button key={opp.id} onClick={() => onEntryClick(opp)} className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 text-left">
                <div className="w-2 h-2 rounded-full bg-slate-300 shrink-0" />
                <p className="text-sm font-medium text-slate-700 truncate">{opp.title}</p>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const cells = buildMonthGrid(year, month);
  const monthName = cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const todayKey = new Date().toISOString().slice(0, 10);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-slate-900">{monthName}</h2>
        <div className="flex items-center gap-2">
          <button onClick={() => setCurrentView("agenda")} className="text-sm text-slate-500 hover:text-slate-700 mr-2">Agenda</button>
          <button onClick={() => setCursor(new Date(year, month - 1, 1))} className="p-1.5 rounded-lg hover:bg-slate-100">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={() => setCursor(new Date())} className="px-3 py-1.5 text-sm rounded-lg hover:bg-slate-100">Today</button>
          <button onClick={() => setCursor(new Date(year, month + 1, 1))} className="p-1.5 rounded-lg hover:bg-slate-100">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-px bg-slate-200 rounded-lg overflow-hidden border border-slate-200">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="bg-slate-50 py-2 text-center text-xs font-medium text-slate-500">{d}</div>
        ))}
        {cells.map((date, i) => {
          if (!date) return <div key={i} className="bg-white min-h-[80px] sm:min-h-[110px]" />;
          const key = date.toISOString().slice(0, 10);
          const entries = entriesByDate[key] || [];
          const isToday = key === todayKey;
          return (
            <div key={i} className={cn("bg-white min-h-[80px] sm:min-h-[110px] p-1.5 overflow-hidden", isToday && "bg-blue-50/30")}>
              <div className={cn("text-xs mb-1", isToday ? "font-bold text-blue-600" : "text-slate-400")}>{date.getDate()}</div>
              <div className="space-y-1">
                {entries.slice(0, 3).map(({ entry, opportunity }) => {
                  const color = COLORS[entry.kind] || "bg-slate-400";
                  return (
                    <button
                      key={`${opportunity.id}-${entry.id}`}
                      onClick={() => onEntryClick(opportunity)}
                      className="w-full flex items-center gap-1 px-1.5 py-0.5 rounded text-left hover:bg-slate-100 min-w-0"
                    >
                      <div className={cn("w-1.5 h-1.5 rounded-full shrink-0", color)} />
                      <span className="text-xs text-slate-700 truncate">{opportunity.title}</span>
                    </button>
                  );
                })}
                {entries.length > 3 && <p className="text-xs text-slate-400 pl-3">+{entries.length - 3} more</p>}
              </div>
            </div>
          );
        })}
      </div>
      {unscheduled.length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Unscheduled ({unscheduled.length})</p>
          <div className="flex flex-wrap gap-2">
            {unscheduled.map((opp) => (
              <button key={opp.id} onClick={() => onEntryClick(opp)} className="px-3 py-1.5 text-sm rounded-lg bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200">
                {opp.title}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}