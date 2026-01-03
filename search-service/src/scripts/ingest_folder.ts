import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { config } from "../infra/config/index.ts";
import { ingestDocument } from "../domain/search/pipelines/ingest.pipeline.ts";

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

function docIdFromPath(rootDir: string, filePath: string): string {
  const rel = path.relative(rootDir, filePath).replace(/\\/g, "/");
  return rel;
}

function titleFromMarkdown(md: string): string | undefined {
  const m = md.match(/^#\s+(.+)$/m);
  return m ? m[1].trim() : undefined;
}

async function main() {
  const root = path.resolve(config.KNOWLEDGE_DIR);
  const files = (await walk(root)).filter(f => f.endsWith(".md"));

  if (files.length === 0) {
    console.log(`No .md files found under ${root}`);
    return;
  }

  console.log(`Found ${files.length} markdown files under ${root}`);
  let ingested = 0;
  let skipped = 0;

  for (const f of files) {
    const st = await stat(f);
    if (!st.isFile()) continue;

    const md = await readFile(f, "utf-8");
    const docId = docIdFromPath(root, f);
    const title = titleFromMarkdown(md);

    const res = await ingestDocument({
      tenantId: config.TENANT_ID,
      docId,
      title,
      source: `file:${docId}`,
      text: md
    });

    if (res.skipped) {
      skipped++;
      console.log(`↪️  skipped: ${docId}`);
    } else {
      ingested++;
      console.log(`✅ ingested: ${docId} (chunks=${res.chunkCount})`);
    }
  }

  console.log(`\nDone. ingested=${ingested}, skipped=${skipped}`);
}

await main();
