import { AppError } from '../../utils/app-error.js';

export interface GeminiPart {
  text?: string;
  functionCall?: { name: string; args?: Record<string, unknown> };
  functionResponse?: { name: string; response: Record<string, unknown> };
  [key: string]: unknown;
}

export interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

export interface GeminiRequest {
  systemInstruction: { parts: { text: string }[] };
  contents: GeminiContent[];
  tools?: unknown[];
  toolConfig?: unknown;
  generationConfig?: Record<string, unknown>;
}

export interface GeminiResponse {
  candidates?: { content?: GeminiContent; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
}

export type ModelCaller = (request: GeminiRequest) => Promise<GeminiResponse>;

interface ClientOptions {
  apiKey: string;
  model: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/** Calls the Gemini REST API. The key is sent in a header and never leaves the server. */
export function createGeminiCaller({
  apiKey,
  model,
  timeoutMs = 25_000,
  fetchImpl = fetch,
}: ClientOptions): ModelCaller {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  return async (request) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(request),
        signal: controller.signal,
      });

      if (!response.ok) {
        // Log the provider detail for us; the visitor only sees a friendly message.
        console.error(
          'Gemini request failed:',
          response.status,
          await response.text().catch(() => ''),
        );
        throw new AppError(
          response.status === 429 ? 429 : 502,
          response.status === 429
            ? 'The assistant is busy right now. Please try again in a moment.'
            : 'The assistant is unavailable right now. Please try again shortly.',
          'AI_UNAVAILABLE',
        );
      }

      return (await response.json()) as GeminiResponse;
    } catch (error) {
      if (error instanceof AppError) throw error;
      console.error('Gemini request error:', error);
      throw new AppError(
        502,
        'The assistant took too long to respond. Please try again.',
        'AI_UNAVAILABLE',
      );
    } finally {
      clearTimeout(timer);
    }
  };
}
