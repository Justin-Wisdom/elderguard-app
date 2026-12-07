import { beforeEach, describe, expect, it } from "vitest";

import { HttpError } from "../../common/http";
import { AuthService } from "./auth.service";
import { memoryStore } from "../../common/memory-store";
import { hashPassword } from "../../common/auth";

describe("AuthService", () => {
  const auth = new AuthService("unit-test-jwt-secret-that-is-long-enough", 60, 1);
  const testPassword = "unit-test-only-password";

  beforeEach(() => {
    for (const user of memoryStore.snapshot().users) {
      if (user.username === "admin" || user.username === "family") user.passwordHash = hashPassword(testPassword);
    }
  });

  it("uses a signed access JWT and a separately stored refresh token", () => {
    const login = auth.login({ username: "family", password: testPassword });
    expect(login.accessToken.split(".")).toHaveLength(3);
    expect(login.refreshToken).not.toContain(".");
    expect(auth.authenticateBearer(`Bearer ${login.accessToken}`)).toMatchObject({ role: "family", id: "user-family-001" });
  });

  it("rotates refresh tokens and rejects the old token", () => {
    const login = auth.login({ username: "admin", password: testPassword });
    const refreshed = auth.refresh({ refreshToken: login.refreshToken });
    expect(refreshed.refreshToken).not.toBe(login.refreshToken);
    expect(() => auth.refresh({ refreshToken: login.refreshToken })).toThrow(HttpError);
  });

  it("rejects invalid demo credentials", () => {
    expect(() => auth.login({ username: "family", password: testPassword })).toThrow(HttpError);
  });

  it("creates a family account and invalidates its access immediately when disabled", () => {
    const adminLogin = auth.login({ username: "admin", password: testPassword });
    const admin = auth.authenticateBearer(`Bearer ${adminLogin.accessToken}`);
    const created = auth.createFamilyUser(admin, {
      username: "family-test-account",
      displayName: "测试家属",
      password: testPassword,
      elderIds: ["elder-001"]
    });
    const familyLogin = auth.login({ username: "family-test-account", password: testPassword });
    auth.updateFamilyUser(admin, created.id, {
      displayName: "测试家属",
      elderIds: ["elder-001"],
      active: false
    });
    expect(() => auth.authenticateBearer(`Bearer ${familyLogin.accessToken}`)).toThrow(HttpError);
    expect(() => auth.login({ username: "family-test-account", password: testPassword })).toThrow(HttpError);
  });
});
