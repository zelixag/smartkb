/**
 * 第三章：工具注册表 + 权限控制
 * 第八章：加入权限分级
 */
import Anthropic from '@anthropic-ai/sdk';

export enum PermissionLevel {
  READ_ONLY = 'read_only',       // 只读，直接执行
  READ_WRITE = 'read_write',     // 读写，需要确认
  DANGEROUS = 'dangerous',       // 危险操作，强制人工审批
}

export interface ToolResult {
  success: boolean;
  data: string;
  error?: string;
}

export interface Tool {
  definition: Anthropic.Tool;
  permission: PermissionLevel;
  execute: (input: Record<string, unknown>) => Promise<ToolResult>;
}

export class ToolRegistry {
  private tools = new Map<string, Tool>();

  register(tool: Tool): void {
    this.tools.set(tool.definition.name, tool);
    console.log(`[ToolRegistry] 注册工具: ${tool.definition.name} (${tool.permission})`);
  }

  get(name: string): Tool | undefined {
    return this.tools.get(name);
  }

  getAll(): Tool[] {
    return Array.from(this.tools.values());
  }

  // 需要人工审批的工具
  getDangerousTools(): Tool[] {
    return this.getAll().filter(t => t.permission === PermissionLevel.DANGEROUS);
  }

  async execute(name: string, input: Record<string, unknown>): Promise<ToolResult> {
    const tool = this.tools.get(name);
    if (!tool) {
      return { success: false, data: '', error: `工具 ${name} 不存在` };
    }

    // 危险操作需要外部处理（Human-in-the-Loop）
    if (tool.permission === PermissionLevel.DANGEROUS) {
      return {
        success: false,
        data: '',
        error: `工具 ${name} 需要人工审批，请通过审批流程执行`,
      };
    }

    try {
      return await tool.execute(input);
    } catch (e) {
      return {
        success: false,
        data: '',
        error: e instanceof Error ? e.message : String(e),
      };
    }
  }
}
