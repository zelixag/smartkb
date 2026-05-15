/**
 * 第四章：LangGraph 版 Agent（取代手写 ReAct）
 * 第六章：接入 MCP，框架重构后的最终形态
 */
import { StateGraph, Annotation, START, END } from '@langchain/langgraph';
import { MemorySaver } from '@langchain/langgraph';
import { ChatAnthropic } from '@langchain/anthropic';
import { createKBTools } from '../tools/kb-tools';
import { GuardrailMiddleware } from '../security/guardrails';

// 图状态定义
const AgentState = Annotation.Root({
  messages: Annotation<Array<{ role: string; content: string }>>({
    reducer: (x, y) => x.concat(y),
  }),
  sessionId: Annotation<string>(),
  pendingApproval: Annotation<boolean>({ default: () => false }),
});

export class SmartKBAgent {
  private graph: ReturnType<typeof this.buildGraph>;
  private checkpointer = new MemorySaver();

  constructor() {
    this.graph = this.buildGraph();
  }

  private buildGraph() {
    const model = new ChatAnthropic({
      model: 'claude-opus-4-6',
      maxTokens: 4096,
    }).bindTools(createKBTools());

    const builder = new StateGraph(AgentState)
      .addNode('agent', async (state) => {
        const response = await model.invoke(state.messages);
        return { messages: [{ role: 'assistant', content: response.content as string }] };
      })
      .addNode('tools', async (state) => {
        // 工具执行节点（简化版）
        return { messages: [] };
      })
      .addEdge(START, 'agent')
      .addConditionalEdges('agent', (state) => {
        const last = state.messages[state.messages.length - 1];
        if (state.pendingApproval) return 'human_review';
        return END;
      })
      .addEdge('tools', 'agent');

    return builder.compile({ checkpointer: this.checkpointer });
  }

  async *stream(message: string, sessionId: string): AsyncGenerator<string> {
    const config = { configurable: { thread_id: sessionId } };
    const input = { messages: [{ role: 'user', content: message }], sessionId };

    for await (const event of this.graph.stream(input, { ...config, streamMode: 'updates' })) {
      for (const [, value] of Object.entries(event)) {
        const v = value as { messages?: Array<{ role: string; content: string }> };
        if (v.messages) {
          for (const msg of v.messages) {
            if (msg.role === 'assistant') {
              yield msg.content;
            }
          }
        }
      }
    }
  }
}
