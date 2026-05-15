/**
 * 第七章：文档摄入管道
 * 支持 PDF / DOCX / TXT / MD
 * 分块后存入检索索引（内存 / Qdrant）
 */
import fs from 'fs';
import path from 'path';
import { KBRetriever } from './retriever';

export interface IngestResult {
  docId: string;
  title: string;
  chunks: number;
  success: boolean;
  error?: string;
}

export async function ingestDocument(filePath: string): Promise<IngestResult> {
  const ext = path.extname(filePath).toLowerCase();
  const docId = `doc-${Date.now()}`;

  try {
    let text = '';

    if (ext === '.txt' || ext === '.md') {
      text = fs.readFileSync(filePath, 'utf-8');
    } else if (ext === '.pdf') {
      const pdfParse = await import('pdf-parse');
      const buffer = fs.readFileSync(filePath);
      const data = await pdfParse.default(buffer);
      text = data.text;
    } else if (ext === '.docx') {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ path: filePath });
      text = result.value;
    } else {
      throw new Error(`不支持的文件格式: ${ext}`);
    }

    if (!text.trim()) {
      throw new Error('文档内容为空，无法索引');
    }

    const chunks = semanticChunk(text);
    const fileName = path.basename(filePath);

    // 存入检索索引（内存存储；Qdrant 路径见 retriever.ts TODO）
    KBRetriever.addChunks(docId, fileName, chunks);
    console.log(`[Ingest] ${fileName} → ${chunks.length} chunks 已索引 (总数: ${KBRetriever.getStoreSize()})`);

    return { docId, title: fileName, chunks: chunks.length, success: true };
  } catch (e) {
    return {
      docId, title: path.basename(filePath), chunks: 0, success: false,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

function semanticChunk(text: string, maxChunkSize = 1000): string[] {
  const paragraphs = text.split(/\n\n+/);
  const chunks: string[] = [];
  let current = '';

  for (const para of paragraphs) {
    if ((current + para).length > maxChunkSize && current) {
      chunks.push(current.trim());
      current = para;
    } else {
      current += (current ? '\n\n' : '') + para;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}
