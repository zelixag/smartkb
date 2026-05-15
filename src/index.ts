/**
 * SmartKB — 企业智能知识库 Agent
 * 入口文件
 *
 * 章节对应：第十章完成后的最终形态
 */
import 'dotenv/config';
import { createServer } from './server';

async function main() {
  const server = await createServer();
  const port = parseInt(process.env.PORT || '3000');
  await server.listen({ port, host: '0.0.0.0' });
  console.log(`🚀 SmartKB 启动成功，端口：${port}`);
}

main().catch((err) => {
  console.error('启动失败:', err);
  process.exit(1);
});
