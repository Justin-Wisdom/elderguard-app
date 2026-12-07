/**
 * Privacy boundary for data that leaves the service or is kept as history.
 * Tokens preserve risk semantics while removing common directly identifying values.
 */
export function redactSensitiveText(value: string): string {
  return value
    .replace(/(?<!\d)\d{17}[\dXx](?!\d)/g, "[身份证号]")
    .replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, "[手机号]")
    .replace(/(?<![\d-])(?:\d[ -]?){15,18}\d(?![\d-])/g, "[银行卡号]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[邮箱]");
}

export function toPrivacyDigest(value: string, limit = 80): string {
  const normalized = redactSensitiveText(value).replace(/\s+/g, " ").trim();
  if (normalized.length <= limit) {
    return normalized;
  }
  return `${normalized.slice(0, Math.max(0, limit - 1))}...`;
}

export function maskDeviceAddress(value?: string): string | undefined {
  const normalized = value?.trim();
  if (!normalized) {
    return undefined;
  }

  const hex = normalized.replace(/[^0-9a-f]/gi, "").toUpperCase();
  if (hex.length === 12) {
    return `**:**:**:${hex.slice(6, 8)}:${hex.slice(8, 10)}:${hex.slice(10, 12)}`;
  }
  return `***${normalized.slice(-6)}`;
}
