import "dotenv/config";

function must(name: string): string {
  const v = process.env[name];
  if (!v || !v.trim()) throw new Error(`Missing required env var: ${name}`);
  return v.trim();
}

function opt(name: string, fallback: string): string {
  const v = process.env[name];
  return (v && v.trim()) ? v.trim() : fallback;
}

export const config = {
  // Qdrant
  QDRANT_URL: opt("QDRANT_URL", "http://localhost:6333"),
  QDRANT_COLLECTION: opt("QDRANT_COLLECTION", "knowledge_chunks_v1"),

  // OpenRouter
  OPENROUTER_API_KEY: must("OPENROUTER_API_KEY"),
  OPENROUTER_BASE_URL: opt("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1"),
  EMBEDDING_MODEL: must("EMBEDDING_MODEL"),
  OPENROUTER_APP_URL: opt("OPENROUTER_APP_URL", ""),
  OPENROUTER_APP_NAME: opt("OPENROUTER_APP_NAME", "egain-search-service"),

  // Ingestion
  TENANT_ID: opt("TENANT_ID", "dev"),
  KNOWLEDGE_DIR: opt("KNOWLEDGE_DIR", "../backend-pseudocode/data/knowledge"),

  // Local store
  LOCAL_STORE_DIR: opt("LOCAL_STORE_DIR", ".local_store"),

  // Chunking (v0 defaults)
  CHUNK_MAX_CHARS: Number(opt("CHUNK_MAX_CHARS", "2200")),
  CHUNK_OVERLAP_CHARS: Number(opt("CHUNK_OVERLAP_CHARS", "200")),
  TOPK_DEFAULT: Number(opt("TOPK_DEFAULT", "8"))
};
