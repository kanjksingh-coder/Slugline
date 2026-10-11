// Re-runs enhanced verification (cross-source + web lookup) on existing
// opportunities that are currently marked as needs_review. If either agent
// can confirm the event, the opportunity is upgraded to "ready".
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { runEnhancedVerification } from '../../shared/crossSourceVerifier.ts';

const CAMPUS_NAMES: Record<string, string> = {
  ucsc: "UC Santa Cruz",
};

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const campusId = body.campusId || 'ucsc';

    let campus = campusId;
    if (!body.campusId) {
      try {
        const r = await base44.entities.Profile.filter({}, { limit: 1 });
        const p = (r.items || [])[0];
        if (p?.campus_id) campus = p.campus_id;
      } catch { /* default ucsc */ }
    }
    const campusName = CAMPUS_NAMES[campus] || "UC Santa Cruz";

    // Find all opportunities currently marked as needs_review.
    const oppResp = await base44.entities.Opportunity.filter(
      { review_status: 'needs_review', lifecycle: 'active' },
      { limit: 200, fields: ['title', 'kind', 'summary', 'host_names', 'source_label', 'tags', 'uncertainty_reasons'] }
    );
    const opps = oppResp.items || [];

    let verified = 0;
    let stillUnresolved = 0;
    const details = [];

    for (const opp of opps) {
      // Load time entries for the candidate (web lookup uses date info).
      let timeEntries: any[] = [];
      try {
        const teResp = await base44.entities.TimeEntry.filter({ opportunity_id: opp.id }, { limit: 20 });
        timeEntries = teResp.items || [];
      } catch { /* best-effort */ }

      const candidate = {
        title: opp.title,
        hosts: opp.host_names || [],
        summary: opp.summary || '',
        tags: opp.tags || [],
        time_entries: timeEntries.map((te) => ({ raw_text: te.raw_text, local_date: te.local_date })),
      };

      const result = await runEnhancedVerification(base44, candidate, opp.source_label || '', campusName);

      if (result.verified) {
        await base44.entities.Opportunity.update(opp.id, {
          review_status: 'ready',
          uncertainty_reasons: [],
        });
        // Resolve any pending review entries for this opportunity.
        try {
          const reviewsResp = await base44.entities.Review.filter(
            { opportunity_id: opp.id, status: 'pending' },
            { limit: 50 }
          );
          for (const rev of (reviewsResp.items || [])) {
            await base44.entities.Review.update(rev.id, { status: 'confirmed', reason: `Verified via ${result.verification_method}: ${result.cross_source.verified ? result.cross_source.evidence : result.web_lookup.evidence}` });
          }
        } catch { /* best-effort */ }
        verified++;
        details.push({ id: opp.id, title: opp.title, method: result.verification_method, evidence: result.cross_source.verified ? result.cross_source.evidence : result.web_lookup.evidence });
      } else {
        stillUnresolved++;
        details.push({ id: opp.id, title: opp.title, method: null, cross_source: result.cross_source.evidence, web_lookup: result.web_lookup.evidence });
      }
    }

    return Response.json({
      ok: true,
      total: opps.length,
      verified,
      still_unresolved: stillUnresolved,
      details,
    });
  } catch (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }
}