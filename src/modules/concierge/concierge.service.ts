import type { GeminiContent, GeminiRequest, ModelCaller } from './gemini.client.js';
import { buildSystemPrompt } from './concierge.prompt.js';
import {
  executeTool,
  toListingCard,
  toolDeclarations,
  type ListingCard,
  type ToolDeps,
} from './concierge.tools.js';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface ConciergeResult {
  reply: string;
  listings: ListingCard[];
}

const MAX_TOOL_ROUNDS = 3;
const MAX_CARDS = 6;

const FALLBACK_REPLY =
  'Sorry, I could not put an answer together just now. Could you rephrase your question, or try browsing the listings directly?';

interface ConciergeDeps extends ToolDeps {
  callModel: ModelCaller;
}

/**
 * Runs one assistant turn. The model may search real listings through tools; whatever it
 * finds is what the visitor is shown, so recommendations always come from the database.
 */
export async function runConcierge(
  messages: ChatMessage[],
  deps: ConciergeDeps,
): Promise<ConciergeResult> {
  const categories = await deps.listCategories().catch(() => []);

  const contents: GeminiContent[] = messages.map((message) => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: message.content }],
  }));

  const baseRequest: Omit<GeminiRequest, 'contents'> = {
    systemInstruction: {
      parts: [{ text: buildSystemPrompt(categories.map((category) => category.name)) }],
    },
    tools: toolDeclarations,
    toolConfig: { functionCallingConfig: { mode: 'AUTO' } },
    generationConfig: { temperature: 0.4, maxOutputTokens: 700 },
  };

  let cards: ListingCard[] = [];

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    // On the last round tools are withdrawn so the model must answer with what it has.
    const request: GeminiRequest =
      round === MAX_TOOL_ROUNDS
        ? { ...baseRequest, tools: undefined, toolConfig: undefined, contents }
        : { ...baseRequest, contents };

    const response = await deps.callModel(request);
    const content = response.candidates?.[0]?.content;

    if (!content || content.parts.length === 0) {
      return { reply: FALLBACK_REPLY, listings: cards };
    }

    const calls = content.parts.filter((part) => part.functionCall);

    if (calls.length === 0) {
      const reply = content.parts
        .map((part) => part.text ?? '')
        .join('')
        .trim();
      return { reply: reply || FALLBACK_REPLY, listings: cards };
    }

    // Keep the model's turn exactly as received, then answer each tool call.
    contents.push(content);

    const responses = await Promise.all(
      calls.map(async (part) => {
        const call = part.functionCall!;
        const result = await executeTool(call.name, call.args ?? {}, deps).catch(() => ({
          response: { error: 'The tool is unavailable right now.' },
          listings: undefined,
        }));

        if (result.listings && call.name === 'search_listings') {
          cards = result.listings.slice(0, MAX_CARDS).map(toListingCard);
        }

        return { functionResponse: { name: call.name, response: result.response } };
      }),
    );

    contents.push({ role: 'user', parts: responses });
  }

  return { reply: FALLBACK_REPLY, listings: cards };
}
