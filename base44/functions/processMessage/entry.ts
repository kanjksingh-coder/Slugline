// Manual-import entry point for the Anthropic coordinator pipeline (Stage 2).
// Runs the full multi-agent flow (coordinator -> extraction -> verification) on a
// pasted announcement and persists opportunities under the caller's ownership.
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { processMessageWithAgents } from '../../shared/anthropicPipeline.ts';

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ ok: false, error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { text, source_label, source_url, published_at, source_timezone, campusId } = body;
    if (!text || text.trim().length < 10) {
      return Response.json({ ok: false, error: 'Announcement text is too short.' }, { status: 400 });
    }

    // Resolve campus from the caller's profile unless explicitly provided.
    let campus = campusId || 'ucsc';
    if (!campusId) {
      try {
        const r = await base44.entities.Profile.filter({}, { limit: 1 });
        const p = (r.items || [])[0];
        if (p && p.campus_id) campus = p.campus_id;
      } catch { /* default ucsc */ }
    }

    const result = await processMessageWithAgents(base44, {
      text,
      sourceType: 'manual',
      sourceLabel: source_label || 'Manual import',
      sourceUrl: source_url || null,
      publishedAt: published_at || null,
      sourceTimezone: source_timezone || null,
      campusId: campus,
    });
    return Response.json(result);
  } catch (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }
}