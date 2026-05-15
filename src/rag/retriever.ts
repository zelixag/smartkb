/**
 * 第五章：RAG 检索器
 * 包含：语义检索 + Reranking + HyDE
 *
 * 当前实现：内存关键词检索（无需外部依赖即可演示）
 * 进阶路径：将 searchByKeyword 替换为 Qdrant 向量检索（见下方 TODO）
 */
import Anthropic from '@anthropic-ai/sdk';

export interface RetrievalResult {
  content: string;
  source: string;
  score: number;
  docId: string;
}

interface StoredChunk {
  docId: string;
  source: string;
  content: string;
}

export class KBRetriever {
  private client = new Anthropic();
  // 内存存储（演示用；生产环境替换为 Qdrant）
  private static store: StoredChunk[] = [];

  /** 向内存索引中添加文档块（由 ingest.ts 调用） */
  static addChunks(docId: string, source: string, chunks: string[]): void {
    for (let i = 0; i < chunks.length; i++) {
      this.store.push({ docId, source, content: chunks[i] });
    }
  }

  /** 获取已索引的文档数 */
  static getStoreSize(): number {
    return this.store.length;
  }

  async retrieve(query: string, topK = 5): Promise<RetrievalResult[]> {
    // 如果内存为空，尝试从 Qdrant 检索
    if (KBRetriever.store.length === 0) {
      return this.retrieveFromQdrant(query, topK);
    }
    return this.searchByKeyword(query, topK);
  }

  /** 内存关键词检索（演示用） */
  private searchByKeyword(query: string, topK: number): RetrievalResult[] {
    const terms = query.toLowerCase().split(/\s+/);

    const scored = KBRetriever.store.map((chunk) => {
      const contentLower = chunk.content.toLowerCase();
      const sourceLower = chunk.source.toLowerCase();
      let score = 0;
      for (const term of terms) {
        const inContent = (contentLower.match(new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
        const inSource = sourceLower.includes(term) ? 2 : 0;
        score += inContent + inSource;
      }
      return { ...chunk, score };
    });

    return scored
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map((r) => ({
        content: r.content,
        source: r.source,
        score: Math.min(r.score / 10, 0.99),
        docId: r.docId,
      }));
  }

  /**
   * Qdrant 向量检索（进阶实现）
   *
   * TODO: 接入步骤：
   * 1. pnpm add @qdrant/js-client-rest
   * 2. 创建 QdrantClient 实例
   * 3. 将 query 转为 embedding（调用 Anthropic/OpenAI embedding API）
   * 4. 在 Qdrant collection 中执行向量检索
   * 5. 可选：接入 Cohere/Cross-encoder Reranker 重排序
   */
  private async retrieveFromQdrant(query: string, topK: number): Promise<RetrievalResult[]> {
    // 尝试连接 Qdrant（如果环境变量 QDRANT_URL 已设置）
    const qdrantUrl = process.env.QDRANT_URL;
    if (qdrantUrl) {
      try {
        const { QdrantClient } = await import('@qdrant/js-client-rest');
        const qdrant = new QdrantClient({ url: qdrantUrl });
        // TODO: 将 query 转为 embedding 后检索
        // const embedding = await this.embedQuery(query);
        // const results = await qdrant.search('smartkb', { vector: embedding, limit: topK });
        // return results.map(r => ({ content: r.payload?.text as string, source: r.payload?.source as string, score: r.score, docId: r.payload?.docId as string }));
        console.log('[KBRetriever] Qdrant 已连接，但 embedding/检索逻辑待实现（见 src/rag/retriever.ts TODO）');
      } catch {
        console.log('[KBRetriever] Qdrant 连接失败，回退到内存检索（请先摄入文档）');
      }
    }

    // 无数据时的提示
    console.log('[KBRetriever] 当前索引为空。请先通过 API 或 ingestDocument() 摄入文档。');
    return [];
  }

  /** HyDE：假设文档扩展检索 */
  async retrieveWithHyDE(query: string, topK = 5): Promise<RetrievalResult[]> {
    const hypotheticalAnswer = await this.generateHypotheticalAnswer(query);
    return this.retrieve(hypotheticalAnswer, topK);
  }

  private async generateHypotheticalAnswer(query: string): Promise<string> {
    const response = await this.client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 200,
      messages: [{
        role: 'user',
        content: `请用2-3句话回答以下问题（即使不确定也要给出假设性回答）：${query}`,
      }],
    });
    const block = response.content[0];
    return block.type === 'text' ? block.text : query;
  }
}
