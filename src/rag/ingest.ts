/**
 * 第七章：文档摄入管道
 * 支持 PDF / DOCX / TXT
 */
import fs from 'fs';
import path from 'path';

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
      // 第七章：接入 pdf-parse
      const pdfParse = await import('pdf-parse');
      const buffer = fs.readFileSync(filePath);
      const data = await pdfParse.default(buffer);
      text = data.text;
    } else if (ext === '.docx') {
      // 第七章：接入 mammoth
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ path: filePath });
      text = result.value;
    } else {
      throw new Error(`不支持的文件格式: ${ext}`);
    }

    const chunks = semanticChunk(text);
    // TODO: 接入 Qdrant 存储 chunks

    return { docId, title: path.basename(filePath), chunks: chunks.length, success: true };
  } catch (e) {
    return {
      docId, title: path.basename(filePath), chunks: 0, success: false,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

function semanticChunk(text: string, maxChunkSize = 1000): string[] {
  // 简单语义分块：按段落切分，超过阈值再切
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
