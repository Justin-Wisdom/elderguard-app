import { describe, expect, it } from "vitest";

import { maskDeviceAddress, redactSensitiveText, toPrivacyDigest } from "./privacy";

describe("privacy helpers", () => {
  it("replaces common identifiers without removing scam semantics", () => {
    const result = redactSensitiveText(
      "请给138****0000转账到6222 0202 0202 0202，身份证11010519491231002X，邮箱a@test.com"
    );

    expect(result).toContain("[手机号]");
    expect(result).toContain("[银行卡号]");
    expect(result).toContain("[身份证号]");
    expect(result).toContain("[邮箱]");
    expect(result).toContain("转账");
  });

  it("creates a bounded redacted digest and masks BLE addresses", () => {
    expect(toPrivacyDigest("联系 138****0000 处理退款", 20)).toBe("联系 [手机号] 处理退款");
    expect(maskDeviceAddress("AA:BB:CC:12:34:56")).toBe("**:**:**:12:34:56");
  });
});
