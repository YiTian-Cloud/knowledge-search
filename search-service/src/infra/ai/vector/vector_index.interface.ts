export type VectorChunk = {
    id: string;          // chunkId
    vector: number[];
    payload: {
      tenantId: string;
      docId: string;
      chunkIndex: number;
      title?: string;
      source?: string;
      heading?: string;
      contentHash: string;
      updatedAt: string;
      // add more fields anytime (tags, productArea, etc.)
      [k: string]: unknown;
    };
  };
  
  export type VectorSearchHit = {
    id: string;
    score: number;
    payload: VectorChunk["payload"];
  };
  
  export interface VectorIndex {
    upsert(chunks: VectorChunk[]): Promise<void>;
    query(vector: number[], topK: number, tenantId: string): Promise<VectorSearchHit[]>;
    deleteByDocId(docId: string, tenantId: string): Promise<void>;
  }
  