/**
 * 第八章：PII 识别与脱敏管道
 */

export interface PIIMapping {
  [placeholder: string]: string;
}

const PII_PATTERNS: Array<{ name: string; pattern: RegExp; placeholder: string }> = [
  { name: 'phone',   pattern: /1[3-9]\d{9}/g,                placeholder: '[手机号]' },
  { name: 'id_card', pattern: /\d{17}[\dX]/g,                placeholder: '[身份证]' },
  { name: 'email',   pattern: /[\w.-]+@[\w.-]+\.\w+/g,       placeholder: '[邮箱]' },
  { name: 'bank',    pattern: /[1-9]\d{15,18}/g,             placeholder: '[银行卡]' },
  { name: 'ip',      pattern: /\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/g, placeholder: '[IP地址]' },
];

export class PIIPipeline {
  sanitize(text: string): { sanitized: string; mapping: PIIMapping } {
    const mapping: PIIMapping = {};
    let sanitized = text;
    let counter = 0;

    for (const { pattern, placeholder } of PII_PATTERNS) {
      sanitized = sanitized.replace(pattern, (match) => {
        const key = `${placeholder.slice(0, -1)}_${++counter}]`;
        mapping[key] = match;
        return key;
      });
    }

    return { sanitized, mapping };
  }

  restore(text: string, mapping: PIIMapping): string {
    let restored = text;
    for (const [placeholder, original] of Object.entries(mapping)) {
      // 根据上下文决定是否还原（脱敏结果对用户可见时不还原）
      restored = restored.replace(new RegExp(placeholder.replace(/[[\]]/g, '\\$&'), 'g'), original);
    }
    return restored;
  }
}
