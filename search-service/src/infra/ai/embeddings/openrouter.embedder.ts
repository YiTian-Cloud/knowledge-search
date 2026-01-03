import { config } from "../../config/index.ts";
import type { Embedder } from "./embedder.interface.ts";

type OR_EmbeddingsResponse = {
  data?: Array<{ embedding: number[] }>;
  error?: { message?: string };
};

function sleep(ms: number) {
  return new Promise(res => setTimeout(res, ms));
}

async function fetchWithRetry(url: string, init: RequestInit, retries = 4): Promise<Response> {
  let lastErr: any;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const resp = await fetch(url, init);
      if (resp.status === 429 || (resp.status >= 500 && resp.status <= 599)) {
        const backoff = 400 * Math.pow(2, attempt);
        await sleep(backoff);
        continue;
      }
      return resp;
    } catch (e) {
      lastErr = e;
      const backoff = 400 * Math.pow(2, attempt);
      await sleep(backoff);
    }
  }
  throw lastErr ?? new Error("OpenRouter fetch failed");
}

export class OpenRouterEmbedder implements Embedder {
  private baseUrl = config.OPENROUTER_BASE_URL.replace(/\/$/, "");
  private model = config.EMBEDDING_MODEL;

  private headers() {
    const h: Record<string, string> = {
      "Authorization": `Bearer ${config.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json"
    };
    // Optional but recommended by OpenRouter for attribution/routing
    if (config.OPENROUTER_APP_URL) h["HTTP-Referer"] = config.OPENROUTER_APP_URL;
    if (config.OPENROUTER_APP_NAME) h["X-Title"] = config.OPENROUTER_APP_NAME;
    return h;
  }

  private async embeddings(input: string | string[]): Promise<number[][]> {
    const url = `${this.baseUrl}/embeddings`;
    const body = JSON.stringify({
      model: this.model,
      input
    });

    const resp = await fetchWithRetry(url, {
      method: "POST",
      headers: this.headers(),
      body
    });

    const json = (await resp.json()) as OR_EmbeddingsResponse;

    if (!resp.ok) {
      const msg = json?.error?.message || `OpenRouter embeddings error HTTP ${resp.status}`;
      throw new Error(msg);
    }

    const data = json.data ?? [];
    if (!Array.isArray(data) || data.length === 0) {
      throw new Error(
        `OpenRouter embeddings returned no data. Model "${this.model}" may not support embeddings.`
      );
    }

    return data.map(d => d.embedding);
  }

  async embedQuery(text: string): Promise<number[]> {
    const vectors = await this.embeddings(text);
    return vectors[0];
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    // batch to avoid payload limits
    const BATCH = 64;
    const out: number[][] = [];
    for (let i = 0; i < texts.length; i += BATCH) {
      const slice = texts.slice(i, i + BATCH);
      const vecs = await this.embeddings(slice);
      out.push(...vecs);
    }
    return out;
  }
}
