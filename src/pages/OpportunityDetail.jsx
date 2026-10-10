import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { loadOpportunityDetail, toggleSaved, toggleHidden } from "@/lib/data";
import { downloadIcs } from "@/lib/ics";
import { formatTimeEntry, deadlineLabel, isDatePassed, timeUntil } from "@/lib/format";
import { KindBadge, LifecycleBadge, ReviewBadge, ModeBadge } from "@/components/StatusBadge";
import { ArrowLeft, Bookmark, EyeOff, Download, ExternalLink, Quote, AlertTriangle, CheckCircle2, Loader2, Clock, MapPin, Calendar, X } from "lucide-react";
import { cn } from "@/lib/utils";

export default function OpportunityDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reviewing, setReviewing] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const d = await loadOpportunityDetail(id);
        if (active) setDetail(d);
      } catch (e) {
        console.error(e);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [id]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await toggleSaved(id, detail.user_action);
      setDetail({ ...detail, user_action: updated });
    } finally {
      setSaving(false);
    }
  };

  const handleHide = async () => {
    setSaving(true);
    try {
      const updated = await toggleHidden(id, detail.user_action);
      setDetail({ ...detail, user_action: updated });
      navigate("/");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = (entry) => {
    downloadIcs(entry, detail);
  };

  const resolveReview = async (review, decision) => {
    setReviewing(review.id);
    try {
      await base44.entities.Review.update(review.id, { status: decision });
      setDetail({
        ...detail,
        reviews: detail.reviews.map((r) => r.id === review.id ? { ...r, status: decision } : r),
      });
    } finally {
      setReviewing(null);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 text-slate-400 animate-spin" /></div>;
  if (!detail) return <div className="text-center py-20"><p className="text-slate-500">Opportunity not found.</p><Link to="/" className="text-blue-600 text-sm">Back to dashboard</Link></div>;

  const saved = !!detail.user_action?.saved;
  const pendingReviews = detail.reviews.filter((r) => r.status === "pending");

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="w-4 h-4" /> Back
      </button>

      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <KindBadge kind={detail.kind} />
            {detail.lifecycle !== "active" && <LifecycleBadge lifecycle={detail.lifecycle} />}
            {detail.review_status === "needs_review" && <ReviewBadge status={detail.review_status} />}
          </div>
          <div className="flex items-center gap-1">
            <button onClick={handleSave} disabled={saving} className={cn("p-2 rounded-lg transition-colors", saved ? "text-slate-900 bg-slate-100" : "text-slate-400 hover:bg-slate-50")} aria-label="Save">
              <Bookmark className={cn("w-4 h-4", saved && "fill-current")} />
            </button>
            <button onClick={handleHide} disabled={saving} className="p-2 rounded-lg text-slate-400 hover:bg-slate-50" aria-label="Hide">
              <EyeOff className="w-4 h-4" />
            </button>
          </div>
        </div>
        <h1 className="text-xl font-semibold text-slate-900 leading-snug mb-1">{detail.title}</h1>
        {detail.host_names?.length > 0 && (
          <p className="text-sm text-slate-500 mb-3">by {detail.host_names.join(", ")}</p>
        )}
        {detail.summary && <p className="text-sm text-slate-600">{detail.summary}</p>}
        {detail.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {detail.tags.map((t) => <span key={t} className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">#{t}</span>)}
          </div>
        )}
      </div>

      {/* Time entries */}
      <Section title="Times" icon={Clock}>
        {detail.time_entries.length === 0 ? (
          <p className="text-sm text-slate-400 py-3">No time information provided.</p>
        ) : (
          <div className="space-y-2">
            {detail.time_entries.map((te) => {
              const fmt = formatTimeEntry(te);
              const passed = isDatePassed(te);
              const isDeadline = te.kind === "registration_deadline" || te.kind === "application_deadline";
              const canExport = te.precision !== "unknown";
              return (
                <div key={te.id} className={cn("flex items-start justify-between gap-3 p-3 rounded-lg border", passed && "opacity-60", isDeadline ? "border-rose-200 bg-rose-50/30" : "border-slate-200 bg-slate-50/30")}>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">{te.kind.replace(/_/g, " ")}</span>
                      {te.resolution_status === "unresolved" && <span className="text-xs text-orange-600">unresolved</span>}
                      {te.resolution_status === "inferred" && <span className="text-xs text-amber-600">inferred</span>}
                    </div>
                    <p className={cn("text-sm font-medium text-slate-900", passed && "line-through")}>{fmt?.label || "Date unspecified"}</p>
                    {fmt?.detail && <p className="text-xs text-slate-500">{fmt.detail}</p>}
                    {te.raw_text && <p className="text-xs text-slate-400 mt-1 italic">"{te.raw_text}"</p>}
                    {te.starts_at && <p className="text-xs text-slate-400 mt-0.5">{timeUntil(te.starts_at)}</p>}
                  </div>
                  <button
                    onClick={() => handleExport(te)}
                    disabled={!canExport}
                    className={cn("flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium shrink-0", canExport ? "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50" : "text-slate-300 cursor-not-allowed")}
                    title={canExport ? "Export as ICS" : "Cannot export unresolved time"}
                  >
                    <Download className="w-3.5 h-3.5" /> ICS
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      {/* Location */}
      <Section title="Location" icon={MapPin}>
        {detail.location ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <ModeBadge mode={detail.location.mode} />
              {detail.location.geocode_status === "verified" && <span className="text-xs text-emerald-600">verified location</span>}
              {detail.location.geocode_status === "unresolved" && detail.location.mode !== "online" && <span className="text-xs text-orange-600">unresolved</span>}
            </div>
            {detail.location.venue_name && <p className="text-sm text-slate-700">{detail.location.venue_name}{detail.location.room ? `, Room ${detail.location.room}` : ""}</p>}
            {detail.location.address && <p className="text-sm text-slate-500">{detail.location.address}</p>}
            {detail.location.online_url && (
              <a href={detail.location.online_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline">
                <ExternalLink className="w-3.5 h-3.5" /> Join online
              </a>
            )}
            {detail.location.mode !== "online" && detail.location.geocode_status !== "verified" && (
              <p className="text-xs text-slate-400">No verified map coordinates for this venue.</p>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-400 py-2">Location not provided.</p>
        )}
      </Section>

      {/* Eligibility */}
      {detail.eligibility_text && (
        <Section title="Eligibility" icon={CheckCircle2}>
          <p className="text-sm text-slate-600">{detail.eligibility_text}</p>
        </Section>
      )}

      {/* Action links */}
      {detail.action_links.length > 0 && (
        <Section title="Actions" icon={ExternalLink}>
          <div className="space-y-2">
            {detail.action_links.map((link) => (
              <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 hover:bg-slate-50">
                <div>
                  <p className="text-sm font-medium text-slate-900">{link.label}</p>
                  <p className="text-xs text-slate-400 capitalize">{link.kind.replace(/_/g, " ")}</p>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400" />
              </a>
            ))}
          </div>
        </Section>
      )}

      {/* Reviews */}
      {pendingReviews.length > 0 && (
        <Section title="Needs review" icon={AlertTriangle}>
          <div className="space-y-2">
            {pendingReviews.map((r) => (
              <div key={r.id} className="p-3 rounded-lg border border-orange-200 bg-orange-50/30">
                <p className="text-sm text-slate-700 mb-2">{r.reason}</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => resolveReview(r, "confirmed")}
                    disabled={reviewing === r.id}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    {reviewing === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Confirm
                  </button>
                  <button
                    onClick={() => resolveReview(r, "rejected")}
                    disabled={reviewing === r.id}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-500 hover:bg-slate-50"
                  >
                    <X className="w-3.5 h-3.5" /> Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Evidence */}
      <Section title="Evidence" icon={Quote}>
        {detail.evidence.length === 0 ? (
          <p className="text-sm text-slate-400 py-2">No evidence recorded.</p>
        ) : (
          <div className="space-y-2">
            {detail.evidence.map((ev) => (
              <div key={ev.id} className="flex gap-2 p-3 rounded-lg bg-slate-50 border border-slate-100">
                <Quote className="w-3.5 h-3.5 text-slate-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-mono text-slate-400 mb-0.5">{ev.field_path}</p>
                  <p className="text-sm text-slate-600 italic">"{ev.quote}"</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Source / freshness */}
      <Section title="Source & freshness" icon={Calendar}>
        <div className="space-y-1.5 text-sm">
          <div className="flex justify-between"><span className="text-slate-500">Source</span><span className="text-slate-700">{detail.source_label}</span></div>
          {detail.source_url && (
            <div className="flex justify-between"><span className="text-slate-500">Original URL</span>
              <a href={detail.source_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline truncate max-w-[200px]">View original</a>
            </div>
          )}
          {detail.published_at && (
            <div className="flex justify-between"><span className="text-slate-500">Published</span><span className="text-slate-700">{new Date(detail.published_at).toLocaleString()}</span></div>
          )}
          <div className="flex justify-between"><span className="text-slate-500">Imported</span><span className="text-slate-700">{new Date(detail.created_date).toLocaleString()}</span></div>
          <div className="flex justify-between"><span className="text-slate-500">Version</span><span className="text-slate-700">{detail.version}</span></div>
        </div>
      </Section>
    </div>
  );
}

function Section({ title, icon: Icon, children }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-center gap-2 mb-3">
        <Icon className="w-4 h-4 text-slate-400" />
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      </div>
      {children}
    </div>
  );
}