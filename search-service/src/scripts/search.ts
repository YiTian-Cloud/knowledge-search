import { config } from "../infra/config/index.ts";
import { semanticSearch } from "../domain/search/pipelines/query.pipeline.ts";

const q = process.argv.slice(2).join(" ").trim();

if (!q) {
  console.log(`Usage: npm run search -- "your query here"`);
  process.exit(1);
}

const results = await semanticSearch({
  tenantId: config.TENANT_ID,
  text: q,
  topK: config.TOPK_DEFAULT
});

console.log(`\nQuery: ${q}`);
console.log(`Top ${results.length} results:\n`);

for (const [i, r] of results.entries()) {
  console.log(`${i + 1}. score=${r.score.toFixed(4)} doc=${r.docId}`);
  if (r.heading) console.log(`   heading: ${r.heading}`);
  if (r.source) console.log(`   source: ${r.source}`);
  console.log(`   snippet: ${r.snippet}\n`);
}
