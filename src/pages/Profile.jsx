import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, Plus, X, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import AccountSettings from "@/components/AccountSettings";

const CAMPUSES = [
  { id: "ucsc", name: "UC Santa Cruz" },
  { id: "ucb", name: "UC Berkeley" },
  { id: "ucla", name: "UCLA" },
  { id: "ucd", name: "UC Davis" },
  { id: "ucsd", name: "UC San Diego" },
];

const TIMEZONES = [
  { id: "America/Los_Angeles", label: "Pacific (Los Angeles)" },
  { id: "America/New_York", label: "Eastern (New York)" },
  { id: "America/Chicago", label: "Central (Chicago)" },
  { id: "America/Denver", label: "Mountain (Denver)" },
  { id: "UTC", label: "UTC" },
];

const SUGGESTED_INTERESTS = ["robotics", "internships", "research", "career", "workshop", "coding", "design", "entrepreneurship", "sustainability", "music", "theater", "volunteering"];

export default function Profile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newInterest, setNewInterest] = useState("");
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const resp = await base44.entities.Profile.filter({}, { limit: 1 });
        const p = (resp.items || [])[0];
        if (!p) {
          // Create default profile
          const created = await base44.entities.Profile.create({
            campus_id: "ucsc",
            campus_name: "UC Santa Cruz",
            timezone: "America/Los_Angeles",
            interests: [],
          });
          setProfile(created);
        } else {
          setProfile(p);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const update = async (changes) => {
    setSaving(true);
    try {
      const updated = await base44.entities.Profile.update(profile.id, changes);
      setProfile(updated);
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 1500);
    } finally {
      setSaving(false);
    }
  };

  const addInterest = (interest) => {
    const i = interest.trim().toLowerCase();
    if (!i || (profile.interests || []).includes(i)) return;
    update({ interests: [...(profile.interests || []), i] });
    setNewInterest("");
  };

  const removeInterest = (interest) => {
    update({ interests: (profile.interests || []).filter((i) => i !== interest) });
  };

  if (loading || !profile) return <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 text-slate-400 animate-spin" /></div>;

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Profile</h1>
        <p className="text-sm text-slate-500 mt-1">Your campus, timezone, and interests shape what appears in your feed.</p>
      </div>

      {/* Account: name, email, logout */}
      <AccountSettings />

      {/* Campus & timezone */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Campus</label>
          <select
            value={profile.campus_id}
            onChange={(e) => {
              const c = CAMPUSES.find((x) => x.id === e.target.value);
              update({ campus_id: c.id, campus_name: c.name });
            }}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          >
            {CAMPUSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5">Timezone</label>
          <select
            value={profile.timezone}
            onChange={(e) => update({ timezone: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          >
            {TIMEZONES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <p className="text-xs text-slate-400 mt-1">Times display in your timezone. Source timezones are retained in opportunity details.</p>
        </div>
      </div>

      {/* Interests */}
      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <label className="block text-sm font-medium text-slate-700 mb-2">Interests</label>
        <div className="flex flex-wrap gap-2 mb-3">
          {(profile.interests || []).map((i) => (
            <span key={i} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 text-white text-sm">
              {i}
              <button onClick={() => removeInterest(i)} className="hover:bg-white/20 rounded"><X className="w-3 h-3" /></button>
            </span>
          ))}
          {(profile.interests || []).length === 0 && <p className="text-sm text-slate-400">No interests yet. Add some below.</p>}
        </div>
        <div className="flex gap-2 mb-3">
          <input
            value={newInterest}
            onChange={(e) => setNewInterest(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addInterest(newInterest))}
            placeholder="Add an interest..."
            className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
          <button onClick={() => addInterest(newInterest)} className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-sm hover:bg-slate-200">
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <div>
          <p className="text-xs text-slate-400 mb-2">Suggestions:</p>
          <div className="flex flex-wrap gap-1.5">
            {SUGGESTED_INTERESTS.filter((s) => !(profile.interests || []).includes(s)).slice(0, 8).map((s) => (
              <button key={s} onClick={() => addInterest(s)} className="px-2.5 py-1 rounded-lg border border-slate-200 text-sm text-slate-600 hover:bg-slate-50">
                + {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={cn("flex items-center gap-1.5 text-sm text-emerald-600 transition-opacity", savedMsg ? "opacity-100" : "opacity-0")}>
        <Check className="w-4 h-4" /> Saved
      </div>
    </div>
  );
}