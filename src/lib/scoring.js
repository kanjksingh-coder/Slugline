// Relevance scoring — transparent, deterministic, tunable.
// +4 followed host, +2 per matched interest (cap +6), +2 deadline within 7 days, +1 campus match.
export function scoreOpportunity(opp, profile, followedHostIds, now = new Date()) {
  let score = 0;
  const reasons = [];

  // Followed host
  if (opp.host_names && opp.host_names.length) {
    const followed = opp.host_names.some((h) => followedHostIds.includes(h));
    if (followed) {
      score += 4;
      reasons.push("Followed host");
    }
  }

  // Interests
  const interests = profile?.interests || [];
  if (interests.length && opp.tags) {
    let matched = 0;
    let interestBonus = 0;
    for (const interest of interests) {
      const i = interest.toLowerCase();
      if (opp.tags.some((t) => (t || "").toLowerCase().includes(i))) {
        matched++;
        interestBonus = Math.min(interestBonus + 2, 6);
      }
    }
    if (matched > 0) {
      score += interestBonus;
      reasons.push(`Matches ${matched > 1 ? matched + " interests" : interests.find((i) => opp.tags.some((t) => t.toLowerCase().includes(i.toLowerCase())))}`);
    }
  }

  // Deadline within 7 days — caller passes nextDeadlineDate on the opp
  if (opp._nextDeadlineDate) {
    const diff = (new Date(opp._nextDeadlineDate) - now) / (1000 * 60 * 60 * 24);
    if (diff >= 0 && diff <= 7) {
      score += 2;
      reasons.push("Deadline this week");
    }
  }

  // Campus match
  if (opp._campusMatch) {
    score += 1;
    reasons.push("On your campus");
  }

  return { score, reasons };
}

export function sortOpportunities(opps, profile, followedHostIds) {
  const now = new Date();
  return opps
    .map((o) => ({ ...o, _score: scoreOpportunity(o, profile, followedHostIds, now) }))
    .sort((a, b) => {
      if (b._score.score !== a._score.score) return b._score.score - a._score.score;
      const aDate = a._nextActionDate ? new Date(a._nextActionDate).getTime() : Infinity;
      const bDate = b._nextActionDate ? new Date(b._nextActionDate).getTime() : Infinity;
      if (aDate !== bDate) return aDate - bDate;
      return (a.id || "").localeCompare(b.id || "");
    });
}