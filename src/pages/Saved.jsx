import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import FeedCard from "@/components/FeedCard";
import { loadOpportunitiesWithRelations, loadUserActions, toggleSaved } from "@/lib/data";
import { sortOpportunities } from "@/lib/scoring";
import { Bookmark, Loader2 } from "lucide-react";

export default function Saved() {
  const [opps, setOpps] = useState(null);
  const [actions, setActions] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const actionsMap = await loadUserActions(
          (await base44.entities.UserAction.filter({ saved: true }, { limit: 200 })).items?.map((a) => a.opportunity_id) || []
        );
        setActions(actionsMap);
        const savedIds = Object.values(actionsMap).filter((a) => a.saved).map((a) => a.opportunity_id);
        if (savedIds.length === 0) {
          setOpps([]);
          return;
        }
        const { items } = await loadOpportunitiesWithRelations({ id: { $in: savedIds } }, { limit: 100 });
        const [profileResp, followsResp] = await Promise.all([
          base44.entities.Profile.filter({}, { limit: 1 }),
          base44.entities.HostFollow.filter({}, { limit: 100 }),
        ]);
        const p = (profileResp.items || [])[0] || { interests: [] };
        const followedHostIds = (followsResp.items || []).map((f) => f.host_id);
        const sorted = sortOpportunities(items, p, followedHostIds);
        setOpps(sorted);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleToggleSave = async (opp) => {
    const updated = await toggleSaved(opp.id, actions[opp.id]);
    setActions((prev) => ({ ...prev, [opp.id]: updated }));
    setOpps((prev) => prev.filter((o) => o.id !== opp.id));
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 text-slate-400 animate-spin" /></div>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Saved</h1>
        <p className="text-sm text-slate-500 mt-1">Opportunities you've bookmarked. Saving doesn't sign you up or send a message.</p>
      </div>
      {(!opps || opps.length === 0) ? (
        <div className="text-center py-16">
          <Bookmark className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="text-sm text-slate-500">No saved opportunities yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {opps.map((opp) => (
            <FeedCard key={opp.id} opp={opp} saved={true} onToggleSave={handleToggleSave} scoreInfo={opp._score} />
          ))}
        </div>
      )}
    </div>
  );
}