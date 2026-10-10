import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { runExtraction } from "@/lib/extraction";
import { FIXTURES, seedFixture } from "@/lib/fixtures";
import { Loader2, FileText, Shield, AlertTriangle, CheckCircle2, FlaskConical, ArrowLeft } from "lucide-react";

export default function Import() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [sourceLabel, setSourceLabel] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [publishedAt, setPublishedAt] = useState("");
  const [sourceTimezone, setSourceTimezone] = useState("America/Los_Angeles");
  const [consented, setConsented] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [seeding, setSeeding] = useState(false);

  const canSubmit = text.trim().length > 10 && sourceLabel.trim() && consented && !loading;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const profileResp = await base44.entities.Profile.filter({}, { limit: 1 });
      const campusId = (profileResp.items || [])[0]?.campus_id || "ucsc";
      const res = await runExtraction({
        text,
        source_label: sourceLabel,
        source_url: sourceUrl || null,
        published_at: publishedAt ? new Date(publishedAt).toISOString() : null,
        source_timezone: sourceTimezone,
        campusId,
      });
      setResult(res);
      if (res.ok) {
        setText("");
        setSourceLabel("");
        setSourceUrl("");
        setPublishedAt("");
        setConsented(false);
      }
    } catch (e) {
      console.error(e);
      setError(e.message || "Extraction failed. The AI provider may be unavailable.");
    } finally {
      setLoading(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    setError(null);
    try {
      const profileResp = await base44.entities.Profile.filter({}, { limit: 1 });
      const campusId = (profileResp.items || [])[0]?.campus_id || "ucsc";
      let created = 0;
      for (const f of FIXTURES) {
        const r = await seedFixture(f, campusId);
        created += r.created;
      }
      setResult({ ok: true, created, synthetic: true });
    } catch (e) {
      setError(e.message);
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700 mb-3">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <h1 className="text-2xl font-semibold text-slate-900">Import announcement</h1>
        <p className="text-sm text-slate-500 mt-1">Paste a campus announcement. The AI extracts opportunities with evidence — it never invents details.</p>
      </div>

      {/* Consent disclosure */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
        <div className="flex gap-3">
          <Shield className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-800">
            <p className="font-medium mb-1">What gets sent to the AI</p>
            <p className="text-amber-700">The announcement text, source label, and publication time are sent to the AI provider for extraction. No credentials, recipient lists, or your profile data are sent.</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 bg-white rounded-xl border border-slate-200 p-5">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Announcement text *</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={8}
            placeholder="Paste the full announcement here..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 resize-y"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Source label *</label>
            <input
              value={sourceLabel}
              onChange={(e) => setSourceLabel(e.target.value)}
              placeholder="#robotics-club, email, flyer..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Source URL (optional)</label>
            <input
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Published at (optional)</label>
            <input
              type="datetime-local"
              value={publishedAt}
              onChange={(e) => setPublishedAt(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Source timezone</label>
            <select
              value={sourceTimezone}
              onChange={(e) => setSourceTimezone(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            >
              <option value="America/Los_Angeles">Pacific (Los Angeles)</option>
              <option value="America/New_York">Eastern (New York)</option>
              <option value="America/Chicago">Central (Chicago)</option>
              <option value="America/Denver">Mountain (Denver)</option>
              <option value="UTC">UTC</option>
            </select>
          </div>
        </div>

        <label className="flex items-start gap-2 cursor-pointer">
          <input type="checkbox" checked={consented} onChange={(e) => setConsented(e.target.checked)} className="mt-0.5" />
          <span className="text-sm text-slate-600">I understand this text will be sent to the AI provider for extraction.</span>
        </label>

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Extracting...</> : <><FileText className="w-4 h-4" /> Extract opportunities</>}
        </button>
      </form>

      {result && result.ok && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="text-sm text-emerald-800">
            <p className="font-medium">
              {result.synthetic
                ? `Loaded ${result.created} synthetic sample opportunities.`
                : `Extracted ${result.created} ${result.created === 1 ? "opportunity" : "opportunities"}.`}
            </p>
            {result.ignored_reason && <p className="text-emerald-700 mt-0.5">Ignored: {result.ignored_reason}</p>}
            {result.reviews > 0 && <p className="text-emerald-700 mt-0.5">{result.reviews} field(s) flagged for review.</p>}
            <button onClick={() => navigate("/")} className="text-emerald-700 font-medium underline mt-2">View on dashboard →</button>
          </div>
        </div>
      )}

      {/* Synthetic sample */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-start gap-3">
          <FlaskConical className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-900">No announcements handy?</p>
            <p className="text-sm text-slate-500 mt-0.5 mb-3">Load a clearly-labeled synthetic sample dataset (3 opportunities + 1 ignored chat message) for a repeatable demo.</p>
            <button
              onClick={handleSeed}
              disabled={seeding}
              className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <FlaskConical className="w-4 h-4" />}
              Load synthetic samples
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}