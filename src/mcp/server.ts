/**
 * 第六章：MCP Server 实现
 * 将知识库工具暴露为标准 MCP 协议
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { KBRetriever } from '../rag/retriever';

const retriever = new KBRetriever();

const server = new Server(
  { name: 'smartkb-mcp', version: '0.1.0' },
  { capabilities: { tools: {} } }
);

// 注册工具列表
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'search_knowledge_base',
      description: '在公司智能知识库中搜索相关文档和信息',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: '搜索查询内容' },
          topK: { type: 'number', description: '返回结果数量，默认5', default: 5 },
        },
        required: ['query'],
      },
    },
  ],
}));

// 处理工具调用
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === 'search_knowledge_base') {
    const { query, topK } = request.params.arguments as { query: string; topK?: number };
    const results = await retriever.retrieve(query, topK ?? 5);

    return {
      content: [
        {
          type: 'text',
          text: results.map((r, i) =>
            `[${i + 1}] ${r.source} (相关度: ${r.score.toFixed(2)})\n${r.content}`
          ).join('\n\n---\n\n'),
        },
      ],
    };
  }
  throw new Error(`未知工具: ${request.params.name}`);
});

// 启动 MCP Server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('SmartKB MCP Server 启动成功');
}

main().catch(console.error);
