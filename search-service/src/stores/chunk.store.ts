import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "../infra/config/index.ts";

export type ChunkRecord = {
  tenantId: string;
  docId: string;
  chunkId: string;
  chunkIndex: number;
  heading?: string;
  text: string;
};

type ChunksDb = Record<string, ChunkRecord>; // key = chunkId

export class ChunksStore {
  private baseDir = config.LOCAL_STORE_DIR;
  private filePath = path.join(this.baseDir, "chunks.json");

  private async load(): Promise<ChunksDb> {
    await mkdir(this.baseDir, { recursive: true });
    try {
      const raw = await readFile(this.filePath, "utf-8");
      return JSON.parse(raw) as ChunksDb;
    } catch {
      return {};
    }
  }

  private async save(db: ChunksDb): Promise<void> {
    await mkdir(this.baseDir, { recursive: true });
    await writeFile(this.filePath, JSON.stringify(db, null, 2), "utf-8");
  }

  async upsertChunks(chunks: ChunkRecord[]): Promise<void> {
    if (chunks.length === 0) return;
    const db = await this.load();
    for (const c of chunks) db[c.chunkId] = c;
    await this.save(db);
  }

  async getChunksByIds(chunkIds: string[]): Promise<ChunkRecord[]> {
    const db = await this.load();
    return chunkIds.map(id => db[id]).filter(Boolean);
  }

  async deleteByDocId(tenantId: string, docId: string): Promise<void> {
    const db = await this.load();
    const next: ChunksDb = {};
    for (const [k, v] of Object.entries(db)) {
      if (!(v.tenantId === tenantId && v.docId === docId)) next[k] = v;
    }
    await this.save(next);
  }
}
