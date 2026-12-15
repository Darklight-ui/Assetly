/**
 * Minimal, provider-agnostic chat-completions client.
 *
 * Assetly talks to any OpenAI-compatible endpoint (OpenAI, Azure OpenAI gateways,
 * Together, Groq, OpenRouter, a self-hosted vLLM/Ollama gateway, etc.). The rest of
 * the AI features treat a missing/invalid key as "AI disabled" and fall back to
 * deterministic heuristics, so the product keeps working without a provider.
 *
 * No third-party SDK is required; this uses the global fetch that ships with
 * Node 18+ / the Next.js runtime.
 */

export type AiTextPart = { type: "text"; text: string };
export type AiImagePart = { type: "image_url"; image_url: { url: string } };
export type AiContent = string | Array<AiTextPart | AiImagePart>;
export type AiMessage = {
  role: "system" | "user" | "assistant";
  content: AiContent;
};

export type AiConfig = {
  enabled: boolean;
  apiKey: string;
  baseUrl: string;
  model: string;
  visionModel: string;
  requestTimeoutMs: number;
};

/** Thrown when a feature needs a provider but none is configured. */
export class AiUnavailableError extends Error {
  constructor(message = "AI provider is not configured.") {
    super(message);
    this.name = "AiUnavailableError";
  }
}

export function getAiConfig(): AiConfig {
  const apiKey = (process.env.AI_API_KEY ?? "").trim();
  const baseUrl = (
    process.env.AI_BASE_URL?.trim() || "https://api.openai.com/v1"
  ).replace(/\/+$/, "");
  const model = process.env.AI_MODEL?.trim() || "gpt-4o-mini";
  const visionModel = process.env.AI_VISION_MODEL?.trim() || model;
  const timeout = Number(process.env.AI_REQUEST_TIMEOUT_MS ?? "") || 20000;

  return {
    enabled: apiKey.length > 0,
    apiKey,
    baseUrl,
    model,
    visionModel,
    requestTimeoutMs: Math.min(Math.max(timeout, 2000), 60000),
  };
}

export function isAiEnabled(): boolean {
  return getAiConfig().enabled;
}

/** Pull the first JSON object/array out of a model response, tolerating prose or fences. */
export function extractJsonValue(text: string): unknown {
  const trimmed = text.trim();

  const direct = tryParse(trimmed);
  if (direct !== undefined) return direct;

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    const parsed = tryParse(fenced[1].trim());
    if (parsed !== undefined) return parsed;
  }

  const objectSlice = sliceBetween(trimmed, "{", "}");
  if (objectSlice) {
    const parsed = tryParse(objectSlice);
    if (parsed !== undefined) return parsed;
  }

  const arraySlice = sliceBetween(trimmed, "[", "]");
  if (arraySlice) {
    const parsed = tryParse(arraySlice);
    if (parsed !== undefined) return parsed;
  }

  throw new Error("AI provider returned a response without parseable JSON.");
}

function tryParse(value: string): unknown | undefined {
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

function sliceBetween(text: string, open: string, close: string): string | null {
  const start = text.indexOf(open);
  const end = text.lastIndexOf(close);
  if (start === -1 || end === -1 || end <= start) return null;
  return text.slice(start, end + 1);
}

type RequestOptions = {
  messages: AiMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  /** Ask the provider for strict JSON output when it supports `response_format`. */
  jsonMode?: boolean;
};

type ChatCompletionResponse = {
  choices?: Array<{ message?: { content?: unknown } }>;
};

/**
 * Send a chat request and return the parsed JSON payload. Throws on network errors,
 * non-2xx responses, timeouts or unreadable output so callers can fall back safely.
 */
export async function requestJson<T>(options: RequestOptions): Promise<T> {
  const config = getAiConfig();
  if (!config.enabled) throw new AiUnavailableError();

  const payload = {
    model: options.model ?? config.model,
    temperature: options.temperature ?? 0.1,
    max_tokens: options.maxTokens ?? 900,
    messages: options.messages,
  };

  const attempts = options.jsonMode === false ? [false] : [true, false];
  let lastError: unknown;

  for (const jsonMode of attempts) {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? config.requestTimeoutMs,
    );
    try {
      const response = await fetch(`${config.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify(
          jsonMode ? { ...payload, response_format: { type: "json_object" } } : payload,
        ),
        signal: controller.signal,
      });

      if (!response.ok) {
        lastError = new Error(`AI provider responded with status ${response.status}.`);
        // Retry once without response_format: some providers reject it with a 400.
        continue;
      }

      const data = (await response.json()) as ChatCompletionResponse;
      const content = data.choices?.[0]?.message?.content;
      const text =
        typeof content === "string"
          ? content
          : Array.isArray(content)
            ? content
                .map((part) =>
                  typeof part === "object" && part && "text" in part
                    ? String((part as { text?: unknown }).text ?? "")
                    : "",
                )
                .join("")
            : "";

      if (!text.trim()) {
        lastError = new Error("AI provider returned an empty response.");
        continue;
      }

      return extractJsonValue(text) as T;
    } catch (error) {
      lastError = error;
      if (error instanceof Error && error.name === "AbortError") {
        lastError = new Error("AI provider request timed out.");
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("AI provider request failed.");
}
