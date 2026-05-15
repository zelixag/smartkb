# SmartKB — 企业智能知识库 Agent

> 《AI-Agent工程师养成手册》贯穿全书实战项目  
> 从第一章的手写 ReAct，到最后一章的生产级部署，同一个项目一路演进

## 项目简介

SmartKB 是一个面向企业内部的智能知识库 Agent：员工用自然语言提问，Agent 自动检索公司文档（PDF、DOCX、Wiki）并给出有引用来源的回答。

**最终产品能力：**
- 🔍 自然语言语义检索，引用原始文档
- 💬 多轮对话，记住会话上下文
- 📄 上传新文档，自动索引入库
- 🔐 敏感操作需人工确认（Human-in-the-Loop）
- 🛡️ Prompt Injection 防御 + PII 脱敏
- 🚀 生产级部署（Docker + 队列 + 监控）

## 项目目录

```
smartkb/
├── src/
│   ├── index.ts              # 入口（第十章）
│   ├── server.ts             # Fastify 服务器（第十章）
│   ├── agent/
│   │   ├── loop.ts           # 手写 ReAct（第一章）
│   │   └── graph.ts          # LangGraph 重构（第四章）
│   ├── tools/
│   │   ├── registry.ts       # 工具注册表+权限（第三、八章）
│   │   └── kb-tools.ts       # 知识库工具（第三、五章）
│   ├── memory/
│   │   └── store.ts          # 四种记忆系统（第三章）
│   ├── rag/
│   │   ├── retriever.ts      # 检索器+HyDE（第五章）
│   │   └── ingest.ts         # 文档摄入（第七章）
│   ├── security/
│   │   ├── guardrails.ts     # 安全中间件（第八章）
│   │   └── pii.ts            # PII脱敏（第八章）
│   └── mcp/
│       └── server.ts         # MCP Server（第六章）
├── tests/
│   └── agent.test.ts         # 测试套件（第九章）
├── docker/
│   └── docker-compose.yml    # 容器编排（第十章）
├── Dockerfile                # 镜像构建（第十章）
├── package.json
├── tsconfig.json
└── .env.example
```

## 快速开始

### 1. 克隆并安装依赖

```bash
git clone https://github.com/zelixag/smartkb.git
cd smartkb
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env，填入你的 ANTHROPIC_API_KEY
```

### 3. 启动基础服务

```bash
docker-compose -f docker/docker-compose.yml up qdrant redis -d
```

### 4. 运行第一章版本（手写 ReAct）

```bash
npx ts-node src/agent/loop.ts
```

### 5. 运行完整版本

```bash
npm run dev
# 访问 http://localhost:3000/health
```

## 各章里程碑

| 章节 | 里程碑 | 新增能力 | 关键文件 |
|------|--------|----------|----------|
| 第一章 | 🟢 手写 ReAct | 基础问答循环 | `src/agent/loop.ts` |
| 第二章 | 🟢 Prompt 优化 | 结构化输出，回答更稳定 | （手册章节，无独立代码） |
| 第三章 | 🟢 工具+记忆 | 多工具调用，记住上下文 | `src/tools/registry.ts`, `src/memory/store.ts` |
| 第四章 | 🟢 LangGraph | 持久化，支持中断恢复 | `src/agent/graph.ts` |
| 第五章 | 🟢 RAG 接入 | 能查公司真实文档 | `src/rag/retriever.ts` |
| 第六章 | 🟢 MCP+框架 | 工具可被任何 MCP 客户端调用 | `src/mcp/server.ts` |
| 第七章 | 🟢 数据工程 | PDF/DOCX 上传自动索引 | `src/rag/ingest.ts` |
| 第八章 | 🟢 安全防护 | 通过企业安全审查 | `src/security/guardrails.ts`, `src/security/pii.ts` |
| 第九章 | 🟢 测试评估 | 可量化质量，有回归保护 | `tests/agent.test.ts` |
| 第十章 | 🟢 生产部署 | Docker 一键上线 | `src/server.ts`, `src/index.ts`, `Dockerfile` |

> **阅读提示**：这个项目的代码是随手册章节**渐进演进的**。如果你跳着看，可能会发现早期文件（如 `loop.ts`）和晚期文件（如 `graph.ts`）各自代表同一 Agent 在不同阶段的样子——它们不是 bug，是演进史。

## 技术栈

- **LLM**: Claude (Anthropic SDK)
- **Agent 框架**: LangGraph
- **向量数据库**: Qdrant
- **队列**: BullMQ + Redis
- **API 服务**: Fastify
- **MCP**: @modelcontextprotocol/sdk
- **测试**: Jest
- **部署**: Docker + Docker Compose

## 配套教程

📖 [AI-Agent工程师养成手册](https://github.com/zelixag/smartkb)

---

作者：zelixag | 邮箱：zlx1433@gmail.com
