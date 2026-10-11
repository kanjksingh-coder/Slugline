import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2 } from "lucide-react";
import ScheduleUploader from "@/components/ScheduleUploader";
import ClassList from "@/components/ClassList";

export default function Schedule() {
  const [classes, setClasses] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const resp = await base44.entities.ClassSession.filter({}, { sort: "day_of_week", limit: 200 });
      setClasses(resp.items || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (c) => {
    await base44.entities.ClassSession.delete(c.id);
    load();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Class Schedule</h1>
        <p className="text-sm text-slate-500 mt-1">Upload a PDF or photo of your class schedule. We'll scan it and add your classes to the calendar.</p>
      </div>
      <ScheduleUploader onSaved={load} />
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">My classes ({classes?.length || 0})</h2>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 text-slate-400 animate-spin" /></div>
        ) : (
          <ClassList classes={classes} onDelete={handleDelete} />
        )}
      </div>
    </div>
  );
}