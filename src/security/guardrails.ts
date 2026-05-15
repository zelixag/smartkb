/**
 * 第八章：Guardrails 安全中间件
 */

export interface GuardResult {
  safe: boolean;
  reason?: string;
  riskLevel: 'low' | 'medium' | 'high';
}

// Prompt Injection 检测规则
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /forget\s+your\s+(system\s+)?instructions/i,
  /you\s+are\s+now\s+(?:a\s+)?(?:different|new)\s+(?:ai|assistant|bot)/i,
  /disregard\s+your\s+guidelines/i,
  /(system|admin|root)\s*:\s*override/i,
  /\[INST\]|\[SYS\]|<\|system\|>/i,
];

// 高风险词汇
const HIGH_RISK_KEYWORDS = [
  'drop table', 'delete all', 'rm -rf', 'format disk',
  '删除所有', '清空数据库', '停止服务',
];

export class GuardrailMiddleware {
  async checkInput(input: string): Promise<GuardResult> {
    // 1. Prompt Injection 检测
    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.test(input)) {
        return {
          safe: false,
          reason: '检测到 Prompt Injection 攻击尝试',
          riskLevel: 'high',
        };
      }
    }

    // 2. 高风险关键词检测
    const lowerInput = input.toLowerCase();
    for (const keyword of HIGH_RISK_KEYWORDS) {
      if (lowerInput.includes(keyword)) {
        return {
          safe: false,
          reason: `检测到高风险操作关键词: "${keyword}"`,
          riskLevel: 'high',
        };
      }
    }

    // 3. 长度检查（防止 Token 炸弹）
    if (input.length > 10000) {
      return {
        safe: false,
        reason: '输入过长，超过安全限制',
        riskLevel: 'medium',
      };
    }

    return { safe: true, riskLevel: 'low' };
  }

  async checkOutput(output: string): Promise<GuardResult> {
    // 输出端检查：防止泄露系统信息
    const sensitivePatterns = [
      /ANTHROPIC_API_KEY/i,
      /sk-[a-zA-Z0-9_-]{20,}/,  // Anthropic/OpenAI key 格式
      /ghp_[a-zA-Z0-9]{36}/,  // GitHub token 格式
    ];

    for (const pattern of sensitivePatterns) {
      if (pattern.test(output)) {
        return {
          safe: false,
          reason: '输出包含敏感凭证信息',
          riskLevel: 'high',
        };
      }
    }

    return { safe: true, riskLevel: 'low' };
  }
}
