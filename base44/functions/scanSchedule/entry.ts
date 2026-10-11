import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { runScheduleExtraction } from "../../shared/scheduleScan.ts";

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    if (!body.file_uri) return Response.json({ error: 'file_uri required' }, { status: 400 });
    const result = await runScheduleExtraction(base44, {
      fileUri: body.file_uri,
      contentType: body.content_type || 'application/pdf',
    });
    return Response.json({ ok: true, classes: result.classes });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}