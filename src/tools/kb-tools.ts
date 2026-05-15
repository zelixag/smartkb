/**
 * 知识库相关工具定义
 * 章节：第三章（工具定义）+ 第五章（接入 RAG）
 */
import { StructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { KBRetriever } from '../rag/retriever';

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
        return '知识库中未找到相关内容。';
      }
      return results
        .map((r, i) => `[${i + 1}] 来源：${r.source}\n${r.content}`)
        .join('\n\n---\n\n');
    } catch (e) {
      return `检索失败：${e instanceof Error ? e.message : String(e)}`;
    }
  }
}

export class UploadDocTool extends StructuredTool {
  name = 'upload_doc';
  description = '上传新文档到知识库并自动索引。支持 PDF、DOCX、TXT 格式。';
  schema = z.object({
    filePath: z.string().describe('文件路径'),
    title: z.string().optional().describe('文档标题，不填则自动提取'),
  });

  async _call({ filePath, title }: { filePath: string; title?: string }): Promise<string> {
    // 第七章实现完整逻辑
    return `文档 ${title || filePath} 已加入索引队列，预计 2 分钟后可检索。`;
  }
}

export class SummarizeDocTool extends StructuredTool {
  name = 'summarize_doc';
  description = '对知识库中的特定文档生成摘要。';
  schema = z.object({
    docId: z.string().describe('文档 ID'),
    maxLength: z.number().optional().default(500).describe('摘要最大字数'),
  });

  async _call({ docId, maxLength }: { docId: string; maxLength?: number }): Promise<string> {
    return `文档 ${docId} 的摘要（${maxLength} 字以内）：[摘要内容]`;
  }
}

export function createKBTools() {
  return [new SearchKBTool(), new UploadDocTool(), new SummarizeDocTool()];
}
