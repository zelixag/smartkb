/**
 * 第三章：四种记忆系统实现
 */

// 1. 工作记忆（对话历史）
export class WorkingMemory {
  private history: Array<{ role: string; content: string }> = [];
  private maxTokens: number;

  constructor(maxTokens = 8000) {
    this.maxTokens = maxTokens;
  }

  add(role: string, content: string): void {
    this.history.push({ role, content });
    this.compress();
  }

  get(): Array<{ role: string; content: string }> {
    return this.history;
  }

  private compress(): void {
    // 简单截断策略：保留最近的消息
    // 生产环境可用 MapReduce 压缩
    const totalChars = this.history.reduce((acc, m) => acc + m.content.length, 0);
    const estimatedTokens = totalChars / 4;
    while (estimatedTokens > this.maxTokens && this.history.length > 2) {
      this.history.splice(1, 1); // 保留 system，删除最早的对话
    }
  }
}

// 2. 情节记忆（会话摘要，跨会话持久化）
export class EpisodicMemory {
  private sessions = new Map<string, string>();

  async save(sessionId: string, summary: string): Promise<void> {
    this.sessions.set(sessionId, summary);
    // TODO: 第七章接入 PostgreSQL 持久化
  }

  async load(sessionId: string): Promise<string | null> {
    return this.sessions.get(sessionId) ?? null;
  }
}

// 3. 实体记忆（用户偏好、实体信息）
export class EntityMemory {
  private entities = new Map<string, Record<string, unknown>>();

  update(entityId: string, attributes: Record<string, unknown>): void {
    const existing = this.entities.get(entityId) ?? {};
    this.entities.set(entityId, { ...existing, ...attributes });
  }

  get(entityId: string): Record<string, unknown> | null {
    return this.entities.get(entityId) ?? null;
  }
}
