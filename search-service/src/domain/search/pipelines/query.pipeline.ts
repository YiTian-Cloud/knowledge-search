import { OpenRouterEmbedder } from "../../../infra/ai/embeddings/openrouter.embedder.ts";
import { QdrantVectorIndex } from "../../../infra/ai/vector/qdrant.index.ts";
import { ChunksStore } from "../../../stores/chunks.store.ts";
import type { SearchResult } from "../../../types/search.ts";
import { config } from "../../../infra/config/index.ts";

const embedder = new OpenRouterEmbedder();
const vectorIndex = new QdrantVectorIndex();
const chunksStore = new ChunksStore();

function makeSnippet(text: string, maxLen = 240): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length <= maxLen ? t : t.slice(0, maxLen - 1) + "…";
}

export async function semanticSearch(input: {
  tenantId: string;
  text: string;
  topK?: number;
}): Promise<SearchResult[]> {
  const topK = input.topK ?? config.TOPK_DEFAULT;

  const qVec = await embedder.embedQuery(input.text);
  const hits = await vectorIndex.query(qVec, topK, input.tenantId);

  const chunkIds = hits.map(h => h.id);
  const chunks = await chunksStore.getChunksByIds(chunkIds);
  const chunkMap = new Map(chunks.map(c => [c.chunkId, c]));

  const results: SearchResult[] = hits.map(h => {
    const c = chunkMap.get(h.id);
    const snippet = c ? makeSnippet(c.text) : "";
    return {
      docId: h.payload.docId,
      chunkId: h.id,
      score: h.score,
      title: h.payload.title,
      source: h.payload.source,
      heading: h.payload.heading,
      snippet
    };
  });

  return results;
}
