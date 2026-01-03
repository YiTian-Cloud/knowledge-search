import { config } from "../../config/index.ts";
import { getQdrantClient } from "./qdrant.client.ts";
import type { VectorIndex, VectorChunk, VectorSearchHit } from "./vector_index.interface.ts";

export class QdrantVectorIndex implements VectorIndex {
  private client = getQdrantClient();
  private collection = config.QDRANT_COLLECTION;

  async upsert(chunks: VectorChunk[]): Promise<void> {
    if (chunks.length === 0) return;

    // batch upserts for safety
    const BATCH = 256;
    for (let i = 0; i < chunks.length; i += BATCH) {
      const slice = chunks.slice(i, i + BATCH);
      await this.client.upsert(this.collection, {
        wait: true,
        points: slice.map(c => ({
          id: c.id,
          vector: c.vector,
          payload: c.payload
        }))
      });
    }
  }

  async query(vector: number[], topK: number, tenantId: string): Promise<VectorSearchHit[]> {
    const res = await this.client.search(this.collection, {
      vector,
      limit: topK,
      filter: {
        must: [{ key: "tenantId", match: { value: tenantId } }]
      }
    });

    return res.map(r => ({
      id: String(r.id),
      score: r.score,
      payload: (r.payload ?? {}) as any
    }));
  }

  async deleteByDocId(docId: string, tenantId: string): Promise<void> {
    await this.client.delete(this.collection, {
      wait: true,
      filter: {
        must: [
          { key: "tenantId", match: { value: tenantId } },
          { key: "docId", match: { value: docId } }
        ]
      }
    });
  }
}
