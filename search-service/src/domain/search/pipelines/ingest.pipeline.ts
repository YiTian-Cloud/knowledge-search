import { normalizeText } from "../utils/normalize.ts";
import { sha1, sha256 } from "../utils/hash.ts";
import { chunkMarkdown } from "../chunking/chunk_markdown.ts";
import { DocumentsStore } from "../../../stores/documents.store.ts";
import { ChunksStore } from "../../../stores/chunks.store.ts";
import { OpenRouterEmbedder } from "../../../infra/ai/embeddings/openrouter.embedder.ts";
import { QdrantVectorIndex } from "../../../infra/ai/vector/qdrant.index.ts";
import type { VectorChunk } from "../../../infra/ai/vector/vector_index.interface.ts";

const docsStore = new DocumentsStore();
const chunksStore = new ChunksStore();
const embedder = new OpenRouterEmbedder();
const vectorIndex = new QdrantVectorIndex();

export async function ingestDocument(input: {
  tenantId: string;
  docId: string;
  title?: string;
  source?: string;
  text: string;
}): Promise<{ skipped: boolean; chunkCount: number }> {
  const normalized = normalizeText(input.text);
  const contentHash = sha256(normalized);

  const prevHash = await docsStore.getHash(input.tenantId, input.docId);
  if (prevHash === contentHash) {
    return { skipped: true, chunkCount: 0 };
  }

  // Chunk
  const chunks = chunkMarkdown({
    text: normalized,
    docId: input.docId,
    tenantId: input.tenantId,
    contentHash
  });

  // Persist chunks text first (source of truth)
  await docsStore.upsertDocument({
    tenantId: input.tenantId,
    docId: input.docId,
    title: input.title,
    source: input.source,
    contentHash
  });

  // clean local chunk store & qdrant for this doc (idempotent)
  await chunksStore.deleteByDocId(input.tenantId, input.docId);
  await vectorIndex.deleteByDocId(input.docId, input.tenantId);

  // Store chunk text
  const chunkRecords = chunks.map(c => {
    const chunkId = sha1(`${input.tenantId}:${input.docId}:${c.chunkIndex}:${contentHash}`);
    return {
      tenantId: input.tenantId,
      docId: input.docId,
      chunkId,
      chunkIndex: c.chunkIndex,
      heading: c.heading,
      text: c.text
    };
  });
  await chunksStore.upsertChunks(chunkRecords);

  // Embed + upsert vectors
  const vectors = await embedder.embedDocuments(chunkRecords.map(c => c.text));

  if (vectors.length !== chunkRecords.length) {
    throw new Error(
      `Embedding count mismatch: got ${vectors.length}, expected ${chunkRecords.length}`
    );
  }

  const now = new Date().toISOString();
  const points: VectorChunk[] = chunkRecords.map((c, i) => ({
    id: c.chunkId,
    vector: vectors[i],
    payload: {
      tenantId: c.tenantId,
      docId: c.docId,
      chunkIndex: c.chunkIndex,
      title: input.title,
      source: input.source,
      heading: c.heading,
      contentHash,
      updatedAt: now
    }
  }));

  await vectorIndex.upsert(points);

  return { skipped: false, chunkCount: chunkRecords.length };
}
