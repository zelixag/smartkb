/**
 * 知识库相关工具定义
 * 章节：第三章（工具定义）+ 第五章（接入 RAG）+ 第七章（文档上传）
 */
import { StructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { KBRetriever } from '../rag/retriever';
import { ingestDocument } from '../rag/ingest';

export class SearchKBTool extends StructuredTool {
  name = 'search_kb';
  description = '在公司知识库中语义搜索，返回最相关的文档片段。用于回答员工问题。';
  schema = z.object({
    query: z.string().describe('搜索查询，用自然语言描述'),
    topK: z.number().optional().default(5).describe('返回结果数量'),
  });

  private retriever: KBRetriever;

  constructor() {
    super();
    this.retriever = new KBRetriever();
  }

  async _call({ query, topK }: { query: string; topK?: number }): Promise<string> {
    try {
      const results = await this.retriever.retrieve(query, topK ?? 5);
      if (results.length === 0) {
        return '知识库中未找到相关内容。当前索引为空，请先通过 upload_doc 上传文档。';
      }
      return results
        .map((r, i) => `[${i + 1}] 来源：${r.source}（相关度：${r.score.toFixed(2)}）\n${r.content}`)
        .join('\n\n---\n\n');
    } catch (e) {
      return `检索失败：${e instanceof Error ? e.message : String(e)}`;
    }
  }
}

export class UploadDocTool extends StructuredTool {
  name = 'upload_doc';
  description = '上传新文档到知识库并自动索引。支持 PDF、DOCX、TXT、MD 格式。索引完成后立即可检索。';
  schema = z.object({
    filePath: z.string().describe('文档的绝对路径或相对于项目根目录的路径'),
    title: z.string().optional().describe('文档标题，不填则自动使用文件名'),
  });

  async _call({ filePath, title }: { filePath: string; title?: string }): Promise<string> {
    try {
      const result = await ingestDocument(filePath);
      if (result.success) {
        return `文档"${title || result.title}"上传成功，已分为 ${result.chunks} 个块并加入索引。当前索引共 ${KBRetriever.getStoreSize()} 个块。`;
      }
      return `上传失败：${result.error}`;
    } catch (e) {
      return `上传失败：${e instanceof Error ? e.message : String(e)}`;
    }
  }
}

export class SummarizeDocTool extends StructuredTool {
  name = 'summarize_doc';
  description = '对知识库中的特定文档生成摘要。先用 search_kb 找到文档 ID，再用此工具生成摘要。';
  schema = z.object({
    docId: z.string().describe('文档 ID（由 search_kb 返回）'),
    maxLength: z.number().optional().default(500).describe('摘要最大字数'),
  });

  async _call({ docId, maxLength }: { docId: string; maxLength?: number }): Promise<string> {
    try {
      // 从检索索引查找该文档的所有块
      const retriever = new KBRetriever();
      const results = await retriever.retrieve(docId, 20);

      const relevant = results.filter(r => r.docId === docId);
      if (relevant.length === 0) {
        return `未找到文档 ${docId}，请确认文档 ID 是否正确。`;
      }

      const fullText = relevant.map(r => r.content).join('\n\n');
      const maxLen = maxLength ?? 500;

      // 简单摘要：取前 N 个字符 + 关键句提取
      if (fullText.length <= maxLen) return fullText;

      const sentences = fullText.split(/[。！？.!?\n]/);
      const summary = sentences
        .filter(s => s.trim().length > 10)
        .slice(0, Math.ceil(maxLen / 50))
        .join('。');

      return summary.length > maxLen ? summary.slice(0, maxLen) + '…' : summary;
    } catch (e) {
      return `摘要生成失败：${e instanceof Error ? e.message : String(e)}`;
    }
  }
}

export function createKBTools() {
  return [new SearchKBTool(), new UploadDocTool(), new SummarizeDocTool()];
}
