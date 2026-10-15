import React, { useEffect, useState, useCallback } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import FilterBar from "@/components/FilterBar";
import FeedCard from "@/components/FeedCard";
import { loadOpportunitiesWithRelations, loadUserActions, toggleSaved, getNextActionDate, getDeadline } from "@/lib/data";
import { sortOpportunities } from "@/lib/scoring";
import { Sparkles, Loader2 } from "lucide-react";

export default function Home() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [opps, setOpps] = useState(null);
  const [actions, setActions] = useState({});
  const [profile, setProfile] = useState(null);
  const [followedHosts, setFollowedHosts] = useState([]);
  const [hosts, setHosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);

  const filters = {
    q: searchParams.get("q") || "",
    kind: searchParams.get("kind") || "",
    host_id: searchParams.get("host_id") || "",
    mode: searchParams.get("mode") || "",
    interest: searchParams.get("interest") || "",
    saved: searchParams.get("saved") === "1",
  };

  const updateFilters = (next) => {
    const params = {};
    Object.entries(next).forEach(([k, v]) => { if (v) params[k] = v; });
    if (next.saved) params.saved = "1";
    setSearchParams(params);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [profileResp, followsResp, hostsResp] = await Promise.all([
        base44.entities.Profile.filter({}, { limit: 1 }),
        base44.entities.HostFollow.filter({}, { limit: 100 }),
        base44.entities.Host.filter({}, { limit: 200 }),
      ]);
      const p = (profileResp.items || [])[0] || { interests: [] };
      setProfile(p);
      setFollowedHosts((followsResp.items || []).map((f) => f.host_name));
      setHosts(hostsResp.items || []);

      // Build query
      const query = { lifecycle: "active" };
      if (filters.kind) query.kind = filters.kind;
      if (filters.host_id) {
        const host = hostsResp.items.find((h) => h.id === filters.host_id);
        if (host) query.host_names = host.name;
      }
      if (filters.q) {
        query.$or = [
          { title: { $regex: filters.q, $options: "i" } },
          { summary: { $regex: filters.q, $options: "i" } },
        ];
      }

      const { items } = await loadOpportunitiesWithRelations(query, { limit: 100 });

      // Filter by mode, interest, saved client-side (mode/interest need relation data)
      let filtered = items;
      if (filters.mode) {
        filtered = filtered.filter((o) => o.location?.mode === filters.mode);
      }
      if (filters.interest) {
        const i = filters.interest.toLowerCase();
        filtered = filtered.filter((o) => o.tags?.some((t) => t.toLowerCase().includes(i)));
      }
      if (filters.saved) {
        const savedIds = Object.values(actions).filter((a) => a.saved).map((a) => a.opportunity_id);
        filtered = filtered.filter((o) => savedIds.includes(o.id));
      }

      // Hide hidden items
      const hiddenIds = Object.values(actions).filter((a) => a.hidden).map((a) => a.opportunity_id);
      filtered = filtered.filter((o) => !hiddenIds.includes(o.id));

      // Enrich with scoring helpers
      const followedHostIds = (followsResp.items || []).map((f) => f.host_id);
      const enriched = filtered.map((o) => {
        const nextAction = getNextActionDate(o.time_entries);
        const deadline = getDeadline(o.time_entries);
        return {
          ...o,
          _nextActionDate: nextAction ? (nextAction.starts_at || nextAction.local_date) : null,
          _nextDeadlineDate: deadline ? (deadline.starts_at || deadline.local_date) : null,
          _campusMatch: o.location?.geocode_status === "verified",
        };
      });

      const sorted = sortOpportunities(enriched, p, followedHostIds);
      setOpps(sorted);
    } catch (e) {
      console.error(e);
      setOpps([]);
    } finally {
      setLoading(false);
    }
  }, [filters.q, filters.kind, filters.host_id, filters.mode, filters.interest, filters.saved]);

  useEffect(() => {
    // Load actions first, then opps (saved filter depends on actions)
    base44.entities.UserAction.filter({}, { limit: 500 }).then((r) => {
      const map = {};
      (r.items || []).forEach((a) => { map[a.opportunity_id] = a; });
      setActions(map);
    }).catch(() => {});
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleToggleSave = async (opp) => {
    setSavingId(opp.id);
    try {
      const updated = await toggleSaved(opp.id, actions[opp.id]);
      setActions((prev) => ({ ...prev, [opp.id]: updated }));
    } finally {
      setSavingId(null);
    }
  };

  const followedHostIds = hosts.filter((h) => followedHosts.includes(h.name)).map((h) => h.id);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">Opportunities ranked by your interests, followed hosts, and upcoming deadlines.</p>
      </div>

      <FilterBar filters={filters} onChange={updateFilters} hosts={hosts} interests={profile?.interests || []} />

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 text-slate-400 animate-spin" /></div>
      ) : !opps || opps.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {opps.map((opp) => (
            <FeedCard
              key={opp.id}
              opp={opp}
              saved={!!actions[opp.id]?.saved}
              onToggleSave={handleToggleSave}
              scoreInfo={opp._score}
            />
          ))}
        </div>
      )}

      <footer className="pt-8 mt-4 border-t border-slate-200 dark:border-slate-800 text-center">
        <Link to="/privacy-policy" className="text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 transition-colors">
          Privacy Policy
        </Link>
      </footer>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="text-center py-16">
      <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center mb-4">
        <Sparkles className="w-5 h-5 text-slate-400" />
      </div>
      <h3 className="text-base font-medium text-slate-900 mb-1">No opportunities yet</h3>
      <p className="text-sm text-slate-500 max-w-sm mx-auto">
        Import an announcement or load the synthetic sample dataset to see opportunities here.
      </p>
    </div>
  );
}