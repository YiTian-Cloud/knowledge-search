import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "../infra/config/index.ts";

export type DocumentRecord = {
  tenantId: string;
  docId: string;
  title?: string;
  source?: string;
  contentHash: string;
  indexedAt: string;
};

type DocsDb = Record<string, DocumentRecord>; // key = `${tenantId}:${docId}`

export class DocumentsStore {
  private baseDir = config.LOCAL_STORE_DIR;
  private filePath = path.join(this.baseDir, "documents.json");

  private key(tenantId: string, docId: string) {
    return `${tenantId}:${docId}`;
  }

  private async load(): Promise<DocsDb> {
    await mkdir(this.baseDir, { recursive: true });
    try {
      const raw = await readFile(this.filePath, "utf-8");
      return JSON.parse(raw) as DocsDb;
    } catch {
      return {};
    }
  }

  private async save(db: DocsDb): Promise<void> {
    await mkdir(this.baseDir, { recursive: true });
    await writeFile(this.filePath, JSON.stringify(db, null, 2), "utf-8");
  }

  async getHash(tenantId: string, docId: string): Promise<string | null> {
    const db = await this.load();
    return db[this.key(tenantId, docId)]?.contentHash ?? null;
  }

  async upsertDocument(rec: Omit<DocumentRecord, "indexedAt">): Promise<void> {
    const db = await this.load();
    db[this.key(rec.tenantId, rec.docId)] = {
      ...rec,
      indexedAt: new Date().toISOString()
    };
    await this.save(db);
  }
}
