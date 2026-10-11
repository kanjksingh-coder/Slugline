import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, ScanLine, Save, RotateCcw } from "lucide-react";

const WEEKDAY_MAP = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function to24h(t) {
  if (!t) return "";
  const m = String(t).match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i);
  if (!m) return String(t);
  let h = parseInt(m[1], 10);
  const min = m[2];
  const ap = m[3]?.toLowerCase();
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${min}`;
}

export default function ScheduleUploader({ onSaved }) {
  const [file, setFile] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [extracted, setExtracted] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const handleScan = async () => {
    if (!file) return;
    setScanning(true);
    setError(null);
    setExtracted(null);
    try {
      const up = await base44.integrations.Core.UploadPrivateFile({ file });
      const signed = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: up.file_uri, expires_in: 600 });
      const res = await base44.integrations.Core.ExtractDataFromUploadedFile({
        file_url: signed.signed_url,
        json_schema: {
          type: "object",
          properties: {
            classes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  course_name: { type: "string" },
                  days: { type: "array", items: { type: "string" } },
                  start_time: { type: "string" },
                  end_time: { type: "string" },
                  location: { type: "string" },
                  instructor: { type: "string" }
                }
              }
            }
          }
        }
      });
      if (res.status !== "success" || !res.output) throw new Error(res.details || "Could not read the schedule");
      const out = res.output;
      const raw = Array.isArray(out) ? out.flatMap((o) => (o && o.classes ? o.classes : o)) : (out && out.classes ? out.classes : []);

      const rows = [];
      for (const c of raw) {
        const days = (c.days || [])
          .map((d) => WEEKDAY_MAP[String(d || "").toLowerCase().trim()])
          .filter((d) => d !== undefined && d !== null);
        const st = to24h(c.start_time);
        const en = to24h(c.end_time);
        if (!c.course_name || days.length === 0 || !st || !en) continue;
        for (const dow of days) {
          rows.push({
            course_name: String(c.course_name).trim(),
            day_of_week: dow,
            start_time: st,
            end_time: en,
            location: c.location ? String(c.location).trim() : "",
            instructor: c.instructor ? String(c.instructor).trim() : ""
          });
        }
      }
      setExtracted(rows);
    } catch (e) {
      setError(e?.message || "Could not scan this file.");
    } finally {
      setScanning(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await base44.entities.ClassSession.bulkCreate(extracted);
      setExtracted(null);
      setFile(null);
      onSaved?.();
    } catch (e) {
      setError(e?.message || "Could not save classes.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
      <div>
        <label className="block">
          <span className="sr-only">Choose schedule file</span>
          <input
            type="file"
            accept="application/pdf,image/png,image/jpeg"
            onChange={(e) => { setFile(e.target.files?.[0] || null); setExtracted(null); setError(null); }}
            className="block w-full text-sm text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-slate-900 file:text-white file:cursor-pointer hover:file:bg-slate-800"
          />
        </label>
        {file && <p className="text-xs text-slate-400 mt-1">{file.name}</p>}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {!extracted ? (
        <button
          onClick={handleScan}
          disabled={!file || scanning}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
        >
          {scanning ? <><Loader2 className="w-4 h-4 animate-spin" /> Scanning…</> : <><ScanLine className="w-4 h-4" /> Scan schedule</>}
        </button>
      ) : (
        <div className="space-y-3">
          <p className="text-sm font-medium text-slate-900">
            Found {extracted.length} class {extracted.length === 1 ? "session" : "sessions"}
          </p>
          {extracted.length === 0 ? (
            <p className="text-sm text-slate-400">No classes detected. Try a clearer photo or PDF.</p>
          ) : (
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {extracted.map((c, i) => (
                <div key={i} className="flex items-center gap-3 text-sm p-2 rounded-lg bg-slate-50">
                  <span className="text-slate-500 w-10 shrink-0">{DAY_LABELS[c.day_of_week]}</span>
                  <span className="text-slate-700 flex-1 truncate">{c.course_name}</span>
                  <span className="text-slate-500 shrink-0">{c.start_time}–{c.end_time}</span>
                  {c.location && <span className="text-slate-400 truncate hidden sm:inline max-w-[40%]">{c.location}</span>}
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={saving || extracted.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</> : <><Save className="w-4 h-4" /> Save to calendar</>}
            </button>
            <button
              onClick={() => { setExtracted(null); setFile(null); }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-slate-500 text-sm hover:bg-slate-100"
            >
              <RotateCcw className="w-4 h-4" /> Start over
            </button>
          </div>
        </div>
      )}
    </div>
  );
}