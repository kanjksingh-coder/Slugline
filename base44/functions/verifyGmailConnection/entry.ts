import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { verifyGmailConnection } from "../../shared/gmail.ts";

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    return Response.json(await verifyGmailConnection(base44));
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}