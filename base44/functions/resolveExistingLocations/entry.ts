// One-time maintenance function: re-resolves locations for existing
// opportunities that have no coordinates. Tries the deterministic venue
// registry first (which may have been updated since the original import),
// then falls back to the AI resolver for ambiguous venue text.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { resolveLocationFromCandidate } from '../../shared/venues.ts';
import { resolveLocationWithAI } from '../../shared/locationResolver.ts';

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const campusId = body.campusId || 'ucsc';

    // Resolve campus from profile if not provided.
    let campus = campusId;
    if (!body.campusId) {
      try {
        const r = await base44.entities.Profile.filter({}, { limit: 1 });
        const p = (r.items || [])[0];
        if (p?.campus_id) campus = p.campus_id;
      } catch { /* default ucsc */ }
    }

    // Find all Location records with unresolved geocode status.
    const locsResp = await base44.entities.Location.filter(
      { geocode_status: 'unresolved' },
      { limit: 500 }
    );
    const unresolved = locsResp.items || [];

    let resolved = 0;
    let aiResolved = 0;
    let stillUnresolved = 0;
    const details = [];

    for (const loc of unresolved) {
      let updated = false;

      // 1. Try deterministic registry (may have new aliases since original import).
      if (loc.venue_name && (loc.mode === 'physical' || loc.mode === 'hybrid')) {
        const det = resolveLocationFromCandidate(loc, campus);
        if (det?.latitude) {
          await base44.entities.Location.update(loc.id, {
            latitude: det.latitude,
            longitude: det.longitude,
            venue_name: det.venue_name || loc.venue_name,
            geocode_status: det.geocode_status,
          });
          resolved++;
          updated = true;
          details.push({ id: loc.id, venue: loc.venue_name, method: 'registry' });
        }
      }

      // 2. Fall back to AI resolver.
      if (!updated && loc.venue_name && (loc.mode === 'physical' || loc.mode === 'hybrid')) {
        const aiHit = await resolveLocationWithAI(loc.venue_name, campus);
        if (aiHit) {
          await base44.entities.Location.update(loc.id, {
            latitude: aiHit.latitude,
            longitude: aiHit.longitude,
            venue_name: aiHit.venue_name,
            geocode_status: 'approximate',
          });
          aiResolved++;
          updated = true;
          details.push({ id: loc.id, venue: loc.venue_name, method: 'ai', matched: aiHit.venue_name });
        }
      }

      if (!updated) stillUnresolved++;
    }

    return Response.json({
      ok: true,
      total: unresolved.length,
      resolved_by_registry: resolved,
      resolved_by_ai: aiResolved,
      still_unresolved: stillUnresolved,
      details,
    });
  } catch (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }
}