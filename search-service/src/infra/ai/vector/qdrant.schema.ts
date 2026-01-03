import { getQdrantClient } from "./qdrant.client.ts";
import { config } from "../../config/index.ts";

/**
 * Ensures the Qdrant collection exists.
 * Vector size is not known until you pick an embedding model.
 *
 * For safety in v0, we create the collection with a "size" you provide via env:
 * EMBEDDING_DIM (optional). If not provided, we’ll create with 1536 as a common default,
 * but if your model differs, Qdrant will reject upserts.
 */
export async function ensureQdrantCollections() {
  const client = getQdrantClient();
  const name = config.QDRANT_COLLECTION;

  const dim = Number(process.env.EMBEDDING_DIM || "1536"); // set this if your model differs
  if (!Number.isFinite(dim) || dim <= 0) {
    throw new Error(`Invalid EMBEDDING_DIM: ${process.env.EMBEDDING_DIM}`);
  }

  const existing = await client.getCollections();
  const exists = existing.collections?.some(c => c.name === name);

  if (!exists) {
    await client.createCollection(name, {
      vectors: { size: dim, distance: "Cosine" }
    });
    console.log(`✅ Created Qdrant collection "${name}" (dim=${dim})`);
  } else {
    console.log(`ℹ️ Qdrant collection already exists: "${name}"`);
  }
}
