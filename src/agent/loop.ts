/**
 * 第一章：手写 ReAct 核心循环（无框架版）
 * 这是项目最原始的形态，后续章节会用 LangGraph 重构
 */
import Anthropic from '@anthropic-ai/sdk';
import { Tool, ToolResult } from '../tools/registry';

const client = new Anthropic();

export interface AgentConfig {
  tools: Tool[];
  systemPrompt: string;
  maxIterations?: number;
}

export async function runReActLoop(
  userMessage: string,
  config: AgentConfig
): Promise<string> {
  const { tools, systemPrompt, maxIterations = 10 } = config;
  const messages: Anthropic.MessageParam[] = [
    { role: 'user', content: userMessage }
  ];

  for (let i = 0; i < maxIterations; i++) {
    const response = await client.messages.create({
      model: 'claude-opus-4-6',
      max_tokens: 4096,
      system: systemPrompt,
      tools: tools.map(t => t.definition),
      messages,
    });

    console.log(`[迭代 ${i + 1}] stop_reason: ${response.stop_reason}`);

    // 模型直接回答，循环结束
    if (response.stop_reason === 'end_turn') {
      const textBlock = response.content.find(b => b.type === 'text');
      return textBlock ? textBlock.text : '';
    }

    // 模型需要调用工具
    if (response.stop_reason === 'tool_use') {
      messages.push({ role: 'assistant', content: response.content });

      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const block of response.content) {
        if (block.type !== 'tool_use') continue;

        console.log(`  → 调用工具: ${block.name}`, block.input);
        const tool = tools.find(t => t.definition.name === block.name);
        let result: string;

        if (!tool) {
          result = `错误：工具 ${block.name} 不存在`;
        } else {
          try {
            const toolResult: ToolResult = await tool.execute(block.input as Record<string, unknown>);
            result = toolResult.success ? toolResult.data : `错误：${toolResult.error}`;
          } catch (e) {
            result = `执行出错：${e instanceof Error ? e.message : String(e)}`;
          }
        }
        console.log(`  ← 工具结果: ${result.slice(0, 100)}...`);
        toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: result });
      }
      messages.push({ role: 'user', content: toolResults });
    }
  }

  return '已达到最大迭代次数，未能完成任务。';
}
