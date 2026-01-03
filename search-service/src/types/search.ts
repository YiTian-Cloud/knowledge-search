export type SemanticSearchQuery = {
    tenantId: string;
    text: string;
    topK?: number;
  };
  
  export type SearchResult = {
    docId: string;
    chunkId: string;
    score: number;
    title?: string;
    source?: string;
    heading?: string;
    snippet: string;
  };
  