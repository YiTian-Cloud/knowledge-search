import { QdrantClient } from "@qdrant/js-client-rest";
import { config } from "../../config/index.ts";

export function getQdrantClient() {
  return new QdrantClient({ url: config.QDRANT_URL });
}
