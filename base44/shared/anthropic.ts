// Shared Anthropic (Claude) helper for the Slugline multi-agent workflow.
// One developer-owned API key powers all AI processing; students never need their own key.
// The key and model are read from server-side secrets and never reach the frontend, logs, or prompts.

import { secrets } from "base44:runtime";

const DEFAULT_MODEL = "claude-sonnet-4-5-20250929";
const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";

export function getAnthropicModel(): string {
  return secrets.get("ANTHROPIC_MODEL") || DEFAULT_MODEL;
}

export interface AnthropicMessage {
  role: "user" | "assistant";
  // string = text-only; array = multimodal content blocks (image/document + text) per Anthropic Messages API.
  content: string | any[];
}

export interface AnthropicCallOptions {
  system: string;
  messages: AnthropicMessage[];
  maxTokens?: number;
  temperature?: number;
}

export interface AnthropicResult {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

// Calls the Anthropic Messages API. Throws a clear error on missing key, rate limits, or API failures.
export async function callAnthropic(opts: AnthropicCallOptions): Promise<AnthropicResult> {
  const apiKey = secrets.get("ANTHROPIC_API_KEY");
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not configured. Set it in the app Secrets (dashboard → Secrets).");
  }
  const model = getAnthropicModel();
  const body = {
    model,
    max_tokens: opts.maxTokens ?? 1024,
    temperature: opts.temperature ?? 0,
    system: opts.system,
    messages: opts.messages,
  };
  const headers: Record<string, string> = {
    "x-api-key": apiKey,
    "anthropic-version": "2023-06-01",
    "content-type": "application/json",
  };
  // Workspace-scoped keys require the workspace ID header.
  const workspaceId = secrets.get("ANTHROPIC_WORKSPACE_ID");
  if (workspaceId) headers["anthropic-workspace-id"] = workspaceId;
  const res = await fetch(ANTHROPIC_API_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    let message = `Anthropic API error (HTTP ${res.status})`;
    try {
      const errJson = JSON.parse(errText);
      if (errJson?.error?.message) message = errJson.error.message;
    } catch {
      if (errText) message += ": " + errText.slice(0, 300);
    }
    if (res.status === 429) {
      message = "Anthropic rate limit or insufficient credits. " + message;
    }
    throw new Error(message);
  }
  const data: any = await res.json();
  const text = (data?.content || []).map((c: any) => c.text || "").join("");
  return {
    text,
    model: data?.model || model,
    inputTokens: data?.usage?.input_tokens ?? 0,
    outputTokens: data?.usage?.output_tokens ?? 0,
  };
}