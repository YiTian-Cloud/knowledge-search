import { config } from "../../../infra/config/index.ts";

/**
 * Split markdown by headings. Then split large sections into fixed-size chunks with overlap.
 */
export function chunkMarkdown(input: {
  text: string;
  docId: string;
  tenantId: string;
  contentHash: string;
}): Array<{ chunkIndex: number; heading?: string; text: string }> {
  const { text } = input;

  // Heading splitter (keeps headings as section titles)
  const parts = text.split(/\n(?=#{1,6}\s+)/g);
  const sections = parts
    .map(p => p.trim())
    .filter(Boolean)
    .map(sec => {
      const m = sec.match(/^(#{1,6})\s+(.*)\n?/);
      if (m) {
        const heading = m[2].trim();
        return { heading, body: sec };
      }
      return { heading: "Preamble", body: sec };
    });

  const out: Array<{ chunkIndex: number; heading?: string; text: string }> = [];
  let idx = 0;

  for (const s of sections) {
    const body = s.body.trim();
    if (!body) continue;

    // If small enough, keep it as one chunk
    if (body.length <= config.CHUNK_MAX_CHARS) {
      out.push({ chunkIndex: idx++, heading: s.heading, text: body });
      continue;
    }

    // Otherwise sliding window
    const step = Math.max(200, config.CHUNK_MAX_CHARS - config.CHUNK_OVERLAP_CHARS);
    for (let start = 0; start < body.length; start += step) {
      const end = Math.min(body.length, start + config.CHUNK_MAX_CHARS);
      const chunkText = body.slice(start, end).trim();
      if (chunkText) out.push({ chunkIndex: idx++, heading: s.heading, text: chunkText });
      if (end >= body.length) break;
    }
  }

  return out;
}
