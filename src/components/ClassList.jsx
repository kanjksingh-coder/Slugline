import React from "react";
import { GraduationCap, MapPin, Clock, Trash2 } from "lucide-react";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function ClassList({ classes, onDelete }) {
  if (!classes || classes.length === 0) {
    return <p className="text-sm text-slate-400 py-6 text-center">No classes saved yet. Upload a schedule to get started.</p>;
  }

  const byCourse = {};
  for (const c of classes) (byCourse[c.course_name] = byCourse[c.course_name] || []).push(c);
  const sortedCourses = Object.keys(byCourse).sort();

  return (
    <div className="space-y-4">
      {sortedCourses.map((name) => {
        const sessions = byCourse[name].sort((a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time));
        return (
          <div key={name} className="rounded-lg border border-slate-200 p-4">
            <div className="flex items-center gap-2 mb-2">
              <GraduationCap className="w-4 h-4 text-emerald-600" />
              <h3 className="font-semibold text-slate-900">{name}</h3>
              {sessions[0].instructor && <span className="text-xs text-slate-400">· {sessions[0].instructor}</span>}
            </div>
            <div className="space-y-1.5">
              {sessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-3 min-w-0 flex-wrap">
                    <span className="text-slate-500 w-10">{DAYS[s.day_of_week]}</span>
                    <span className="text-slate-700 flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-slate-400" />{s.start_time}–{s.end_time}</span>
                    {s.location && <span className="text-slate-500 flex items-center gap-1 truncate"><MapPin className="w-3.5 h-3.5 text-slate-400" />{s.location}</span>}
                  </div>
                  <button onClick={() => onDelete(s)} className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 shrink-0">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}