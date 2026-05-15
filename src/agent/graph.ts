/**
 * 第四章：LangGraph 版 Agent（取代手写 ReAct）
 * 第六章：接入 MCP，框架重构后的最终形态
 */
import { StateGraph, Annotation, START, END } from '@langchain/langgraph';
import { MemorySaver } from '@langchain/langgraph';
import { ToolNode } from '@langchain/langgraph/prebuilt';
import { ChatAnthropic } from '@langchain/anthropic';
import { AIMessage } from '@langchain/core/messages';
import { createKBTools } from '../tools/kb-tools';
import { GuardrailMiddleware } from '../security/guardrails';

// 简化的消息类型（兼容各章代码）
interface SimpleMessage {
  role: string;
  content: string;
}

const AgentState = Annotation.Root({
  messages: Annotation<SimpleMessage[]>({
    reducer: (x, y) => x.concat(y),
    default: () => [],
  }),
  sessionId: Annotation<string>(),
});

export class SmartKBAgent {
  private graph: any;
  private checkpointer = new MemorySaver();
  private guardrails = new GuardrailMiddleware();

  constructor() {
    this.graph = this.buildGraph();
  }

  private buildGraph() {
    const tools = createKBTools();
    const model = new ChatAnthropic({
      model: 'claude-sonnet-4-6',
      maxTokens: 4096,
    }).bindTools(tools);

    const toolNode = new ToolNode(tools);

    const agentNode = async (state: { messages: SimpleMessage[] }): Promise<{ messages: SimpleMessage[] }> => {
      const response = await model.invoke(state.messages as any);
      return { messages: [this.toSimpleMessage(response)] };
    };

    const shouldContinue = (state: { messages: SimpleMessage[] }): string => {
      const last = state.messages[state.messages.length - 1];
      // 检查是否有 tool_calls（LangChain AIMessage 格式）
      if (last && '_tool_calls' in last) {
        const toolCalls = (last as any)._tool_calls;
        if (toolCalls && toolCalls.length > 0) return 'tools';
      }
      return END;
    };

    return new StateGraph(AgentState)
      .addNode('agent', agentNode as any)
      .addNode('tools', toolNode as any)
      .addEdge(START, 'agent')
      .addConditionalEdges('agent', shouldContinue as any, { tools: 'tools', [END]: END })
      .addEdge('tools', 'agent')
      .compile({ checkpointer: this.checkpointer });
  }

  private toSimpleMessage(msg: AIMessage): SimpleMessage {
    const content = typeof msg.content === 'string'
      ? msg.content
      : Array.isArray(msg.content)
        ? msg.content.map((b: any) => b.text || b.type || '').join('')
        : String(msg.content);
    const simple: any = { role: 'assistant', content };
    // 保留 tool_calls 信息供 shouldContinue 判断
    if ((msg as any).tool_calls && (msg as any).tool_calls.length > 0) {
      simple._tool_calls = (msg as any).tool_calls;
    }
    return simple;
  }

  async *stream(message: string, sessionId: string): AsyncGenerator<string> {
    const guardResult = await this.guardrails.checkInput(message);
    if (!guardResult.safe) {
      yield `[安全拦截] ${guardResult.reason}`;
      return;
    }

    const config = { configurable: { thread_id: sessionId } };
    const input = { messages: [{ role: 'user', content: message }], sessionId };

    for await (const event of await this.graph.stream(input, { ...config, streamMode: 'updates' })) {
      for (const [, value] of Object.entries(event)) {
        const v = value as { messages?: SimpleMessage[] };
        if (v.messages) {
          for (const msg of v.messages) {
            if (msg.content && msg.role !== 'user') {
              yield msg.content;
            }
          }
        }
      }
    }
  }
}
