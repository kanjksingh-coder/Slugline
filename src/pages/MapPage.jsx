import React, { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { loadOpportunitiesWithRelations } from "@/lib/data";
import MapView from "@/components/MapView";
import FilterBar from "@/components/FilterBar";
import { Loader2 } from "lucide-react";

export default function MapPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [opps, setOpps] = useState(null);
  const [classes, setClasses] = useState([]);
  const [hosts, setHosts] = useState([]);
  const [profile, setProfile] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);

  const filters = {
    q: searchParams.get("q") || "",
    kind: searchParams.get("kind") || "",
    host_id: searchParams.get("host_id") || "",
    mode: searchParams.get("mode") || "",
    interest: searchParams.get("interest") || "",
  };

  const updateFilters = (next) => {
    const params = {};
    Object.entries(next).forEach(([k, v]) => { if (v) params[k] = v; });
    setSearchParams(params);
  };

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [hostsResp, profileResp, classesResp] = await Promise.all([
          base44.entities.Host.filter({}, { limit: 200 }),
          base44.entities.Profile.filter({}, { limit: 1 }),
          base44.entities.ClassSession.filter({}, { limit: 200 }),
        ]);
        setHosts(hostsResp.items || []);
        setProfile((profileResp.items || [])[0] || { interests: [] });
        setClasses(classesResp.items || []);

        const query = {};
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
        const { items } = await loadOpportunitiesWithRelations(query, { limit: 200 });
        let filtered = items;
        if (filters.mode) filtered = filtered.filter((o) => o.location?.mode === filters.mode);
        if (filters.interest) {
          const i = filters.interest.toLowerCase();
          filtered = filtered.filter((o) => o.tags?.some((t) => t.toLowerCase().includes(i)));
        }
        setOpps(filtered);
      } finally {
        setLoading(false);
      }
    })();
  }, [filters.q, filters.kind, filters.host_id, filters.mode, filters.interest]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Map</h1>
        <p className="text-sm text-slate-500 mt-1">Events, deadlines, and class locations on campus.</p>
      </div>
      <FilterBar filters={filters} onChange={updateFilters} hosts={hosts} interests={profile?.interests || []} />
      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 text-slate-400 animate-spin" /></div>
      ) : (!opps || opps.length === 0) && classes.length === 0 ? (
        <p className="text-sm text-slate-400 py-12 text-center">Nothing to map yet. Import an announcement or upload your class schedule.</p>
      ) : (
        <MapView opportunities={opps} classes={classes} selectedId={selectedId} onSelect={(id) => navigate(`/opportunities/${id}`)} />
      )}
    </div>
  );
}