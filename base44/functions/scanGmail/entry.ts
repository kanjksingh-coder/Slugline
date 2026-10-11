import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { scanGmail } from "../../shared/gmailScan.ts";

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    return Response.json(await scanGmail(base44, { days: body.days, from: body.from }));
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}