// Campus venue registry — manually verified coordinates for known buildings.
// Used by deterministic location resolution; the LLM never invents coordinates.
export const CAMPUS_VENUES = {
  ucsc: {
    name: "UC Santa Cruz",
    venues: [
      { alias: "Baskin Engineering", venue_name: "Baskin Engineering", latitude: 36.9979, longitude: -122.0626 },
      { alias: "Baskin Engineering 1", venue_name: "Baskin Engineering", latitude: 36.9979, longitude: -122.0626 },
      { alias: "Baskin Engineering 2", venue_name: "Baskin Engineering", latitude: 36.9979, longitude: -122.0626 },
      { alias: "BE 1", venue_name: "Baskin Engineering", latitude: 36.9979, longitude: -122.0626 },
      { alias: "BE 2", venue_name: "Baskin Engineering", latitude: 36.9979, longitude: -122.0626 },
      { alias: "Engineering 2", venue_name: "Baskin Engineering", latitude: 36.9979, longitude: -122.0626 },
      { alias: "Engineer 2", venue_name: "Baskin Engineering", latitude: 36.9979, longitude: -122.0626 },
      { alias: "McHenry Library", venue_name: "McHenry Library", latitude: 36.9956, longitude: -122.0597 },
      { alias: "Science Hill", venue_name: "Science Hill", latitude: 36.9975, longitude: -122.0618 },
      { alias: "Earth & Marine", venue_name: "Science Hill", latitude: 36.9975, longitude: -122.0618 },
      { alias: "Earth and Marine", venue_name: "Science Hill", latitude: 36.9975, longitude: -122.0618 },
      { alias: "Earth&Marine", venue_name: "Science Hill", latitude: 36.9975, longitude: -122.0618 },
      { alias: "Quarry Plaza", venue_name: "Quarry Plaza", latitude: 36.9989, longitude: -122.065 },
      { alias: "Crown College", venue_name: "Crown College", latitude: 37.0001, longitude: -122.0548 },
      { alias: "Merrill College", venue_name: "Merrill College", latitude: 37.0006, longitude: -122.0537 },
      { alias: "College Nine", venue_name: "College Nine", latitude: 36.9991, longitude: -122.0513 },
      { alias: "College Ten", venue_name: "College Ten", latitude: 36.9991, longitude: -122.0513 },
      { alias: "Kresge College", venue_name: "Kresge College", latitude: 36.9966, longitude: -122.0648 },
      { alias: "Kresge Acad", venue_name: "Kresge College", latitude: 36.9966, longitude: -122.0648 },
      { alias: "Kresge Academic", venue_name: "Kresge College", latitude: 36.9966, longitude: -122.0648 },
      { alias: "Porter College", venue_name: "Porter College", latitude: 36.9947, longitude: -122.0655 },
      { alias: "Oakes College", venue_name: "Oakes College", latitude: 36.989, longitude: -122.0648 },
      { alias: "Rachel Carson College", venue_name: "Rachel Carson College", latitude: 36.9914, longitude: -122.0641 },
      { alias: "Stevenson College", venue_name: "Stevenson College", latitude: 36.9974, longitude: -122.0573 },
      { alias: "Cowell College", venue_name: "Cowell College", latitude: 36.9974, longitude: -122.0573 },
      { alias: "Digital Arts Research Center", venue_name: "Digital Arts Research Center", latitude: 36.9947, longitude: -122.0608 },
      { alias: "DARC", venue_name: "Digital Arts Research Center", latitude: 36.9947, longitude: -122.0608 },
      { alias: "Physical Sciences", venue_name: "Physical Sciences Building", latitude: 36.9982, longitude: -122.0626 },
      { alias: "Thimann Lecture", venue_name: "Thimann Lecture Hall", latitude: 36.9979, longitude: -122.0626 },
      { alias: "UC Santa Cruz Silicon Valley Campus", venue_name: "UC Santa Cruz Silicon Valley Campus", latitude: 37.4019, longitude: -121.976 },
      { alias: "Silicon Valley Campus", venue_name: "UC Santa Cruz Silicon Valley Campus", latitude: 37.4019, longitude: -121.976 },
      { alias: "Golden Gate Park", venue_name: "Golden Gate Park", latitude: 37.7694, longitude: -122.4862 },
    ],
  },
};

export function lookupCampusVenue(alias, campusId = "ucsc") {
  const campus = CAMPUS_VENUES[campusId];
  if (!campus) return null;
  const norm = (alias || "").trim().toLowerCase();
  if (!norm) return null;
  // exact match first
  const exact = campus.venues.find((v) =>
    v.alias.toLowerCase() === norm || (v.venue_name && v.venue_name.toLowerCase() === norm)
  );
  if (exact) return { ...exact, _exact: true };
  // fuzzy: substring match, prefer the longest alias (most specific building)
  let best = null;
  let bestScore = 0;
  for (const v of campus.venues) {
    const a = v.alias.toLowerCase();
    const vn = (v.venue_name || "").toLowerCase();
    let matched = false;
    if ((vn && (norm.includes(a) || norm.includes(vn))) || a.includes(norm)) {
      matched = true;
    }
    // word-prefix match: first 1-2 words of the input match the alias start
    if (!matched) {
      const words = norm.split(/\s+/).filter(Boolean);
      if (words.length >= 2) {
        const firstTwo = words.slice(0, 2).join(" ");
        if (a.startsWith(firstTwo) || (vn && vn.startsWith(firstTwo))) matched = true;
      }
      if (!matched && words.length >= 1) {
        if (a.startsWith(words[0]) && words[0].length >= 4) matched = true;
      }
    }
    if (matched && (!best || a.length > bestScore)) {
      best = v;
      bestScore = a.length;
    }
  }
  return best ? { ...best, _exact: false } : null;
}

export function resolveLocationFromCandidate(location, campusId) {
  if (!location) return null;
  const mode = location.mode || "unknown";
  const venueName = location.venue_name || "";
  let lat = null, lng = null, geocodeStatus = "unresolved";
  if (mode === "physical" || mode === "hybrid") {
    const hit = lookupCampusVenue(venueName, campusId);
    if (hit) {
      lat = hit.latitude;
      lng = hit.longitude;
      geocodeStatus = hit._exact ? "verified" : "approximate";
    }
  }
  return {
    mode,
    venue_name: venueName || null,
    room: location.room || null,
    address: location.address || null,
    online_url: location.online_url || null,
    latitude: lat,
    longitude: lng,
    geocode_status: geocodeStatus,
  };
}