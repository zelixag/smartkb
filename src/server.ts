/**
 * Fastify 服务器配置
 * 章节：第十章
 */
import Fastify from 'fastify';
import { SmartKBAgent } from './agent/graph';
import { GuardrailMiddleware } from './security/guardrails';
import { PIIPipeline } from './security/pii';

export async function createServer() {
  const fastify = Fastify({ logger: true });
  const guardrails = new GuardrailMiddleware();
  const piiPipeline = new PIIPipeline();
  const agent = new SmartKBAgent();

  // 健康检查
  fastify.get('/health', async () => ({ status: 'ok', version: '0.1.0' }));

  // 主聊天接口（流式）
  fastify.post('/chat/stream', async (request, reply) => {
    const { message, sessionId } = request.body as { message: string; sessionId: string };

    // 安全检查
    const guardResult = await guardrails.checkInput(message);
    if (!guardResult.safe) {
      return reply.code(400).send({ error: guardResult.reason });
    }

    // PII 脱敏
    const { sanitized, mapping } = piiPipeline.sanitize(message);

    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });

    for await (const chunk of agent.stream(sanitized, sessionId)) {
      const restored = piiPipeline.restore(chunk, mapping);
      reply.raw.write(`data: ${JSON.stringify({ content: restored })}\n\n`);
    }
    reply.raw.end();
  });

  return fastify;
}
