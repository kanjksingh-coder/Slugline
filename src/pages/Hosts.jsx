import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { loadOpportunitiesWithRelations } from "@/lib/data";
import { Building2, Loader2, CheckCircle2, Star } from "lucide-react";
import { cn } from "@/lib/utils";

export default function Hosts() {
  const [hosts, setHosts] = useState(null);
  const [follows, setFollows] = useState({});
  const [oppCounts, setOppCounts] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [hostsResp, followsResp] = await Promise.all([
          base44.entities.Host.filter({}, { limit: 200, sort: "name" }),
          base44.entities.HostFollow.filter({}, { limit: 200 }),
        ]);
        const hostList = hostsResp.items || [];
        setHosts(hostList);
        const fMap = {};
        (followsResp.items || []).forEach((f) => { fMap[f.host_id] = f; });
        setFollows(fMap);

        // Count upcoming opportunities per host
        const { items: opps } = await loadOpportunitiesWithRelations({ lifecycle: "active" }, { limit: 200 });
        const counts = {};
        opps.forEach((o) => {
          (o.host_names || []).forEach((hn) => {
            const h = hostList.find((x) => x.name === hn);
            if (h) counts[h.id] = (counts[h.id] || 0) + 1;
          });
        });
        setOppCounts(counts);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const toggleFollow = async (host) => {
    const existing = follows[host.id];
    if (existing) {
      await base44.entities.HostFollow.delete(existing.id);
      setFollows((prev) => {
        const n = { ...prev };
        delete n[host.id];
        return n;
      });
    } else {
      const created = await base44.entities.HostFollow.create({ host_id: host.id, host_name: host.name });
      setFollows((prev) => ({ ...prev, [host.id]: created }));
    }
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 text-slate-400 animate-spin" /></div>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Hosts</h1>
        <p className="text-sm text-slate-500 mt-1">Organizers extracted from your imported announcements. Follow a host to boost its opportunities in your feed.</p>
      </div>

      {(!hosts || hosts.length === 0) ? (
        <div className="text-center py-16">
          <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">No hosts yet. Import an announcement to populate the directory.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {hosts.map((h) => {
            const followed = !!follows[h.id];
            const count = oppCounts[h.id] || 0;
            return (
              <div key={h.id} className="bg-white rounded-xl border border-slate-200 p-4">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4 text-slate-500" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 truncate">{h.name}</h3>
                      {h.verified && <span className="flex items-center gap-1 text-xs text-emerald-600"><CheckCircle2 className="w-3 h-3" /> verified</span>}
                    </div>
                  </div>
                  <button
                    onClick={() => toggleFollow(h)}
                    className={cn("flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium shrink-0", followed ? "bg-slate-900 text-white" : "border border-slate-200 text-slate-600 hover:bg-slate-50")}
                  >
                    <Star className={cn("w-3.5 h-3.5", followed && "fill-current")} />
                    {followed ? "Following" : "Follow"}
                  </button>
                </div>
                {h.official_urls?.length > 0 && (
                  <a href={h.official_urls[0]} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline block mb-2 truncate">{h.official_urls[0]}</a>
                )}
                <p className="text-xs text-slate-400">{count} upcoming {count === 1 ? "opportunity" : "opportunities"}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}