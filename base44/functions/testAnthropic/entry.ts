// Admin-only Anthropic connection test (Stage 1).
// Sends a harmless fixed prompt and reports model + token usage so the developer can confirm
// the API key works. Never sends user content, emails, or secrets to the model.

import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { callAnthropic, getAnthropicModel } from '../../shared/anthropic.ts';

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden: admin only' }, { status: 403 });

    const result = await callAnthropic({
      system: "You are a connection test assistant. Reply briefly and safely.",
      messages: [{ role: "user", content: "Reply with exactly: Slugline AI connection OK. Nothing else." }],
      maxTokens: 32,
      temperature: 0,
    });

    return Response.json({
      ok: true,
      provider: "anthropic",
      model: result.model,
      configuredModel: getAnthropicModel(),
      response: result.text,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
    });
  } catch (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }
}