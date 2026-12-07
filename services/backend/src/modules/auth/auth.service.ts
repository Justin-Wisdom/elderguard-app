import { HttpError } from "../../common/http";
import { memoryStore } from "../../common/memory-store";
import type { AppUser, AuthSession } from "../../common/types";
import {
  createRefreshToken,
  hashPassword,
  hashRefreshToken,
  signAccessToken,
  verifyAccessToken,
  verifyPassword,
  type AuthPrincipal
} from "../../common/auth";

export class AuthService {
  constructor(
    private readonly jwtSecret: string,
    private readonly accessTokenTtlSeconds: number,
    private readonly refreshTokenTtlDays: number
  ) {}

  login(input: { username?: string; password?: string }) {
    const username = input.username?.trim();
    const password = input.password?.trim();

    if (!username || !password) {
      throw new HttpError(400, "username and password are required");
    }

    const state = memoryStore.snapshot();
    const user = state.users.find((item) => item.username === username && verifyPassword(password, item.passwordHash));

    if (!user || !user.active) {
      throw new HttpError(401, "Invalid username or password");
    }

    const { session, refreshToken } = this.createSession(user);
    state.sessions.unshift(session);
    memoryStore.pushAudit("auth.login", `User ${user.username} logged in.`);

    return {
      user: this.serializeUser(user),
      accessToken: signAccessToken(user, this.jwtSecret, this.accessTokenTtlSeconds),
      refreshToken,
      expiresAt: session.expiresAt,
      refreshExpiresAt: session.refreshExpiresAt
    };
  }

  refresh(input: { refreshToken?: string }) {
    if (!input.refreshToken) {
      throw new HttpError(400, "refreshToken is required");
    }

    const state = memoryStore.snapshot();
    const tokenHash = hashRefreshToken(input.refreshToken);
    const existing = state.sessions.find(
      (session) => session.refreshTokenHash === tokenHash && !session.revokedAt && Date.parse(session.refreshExpiresAt) > Date.now()
    );
    if (!existing) {
      throw new HttpError(401, "Refresh token is invalid or expired");
    }

    const user = state.users.find((item) => item.id === existing.userId);
    if (!user) {
      throw new HttpError(404, "User for refresh token not found");
    }

    const { session: nextSession, refreshToken } = this.createSession(user);
    existing.revokedAt = new Date().toISOString();
    state.sessions.unshift(nextSession);
    memoryStore.pushAudit("auth.refresh", `User ${user.username} refreshed token.`);

    return {
      accessToken: signAccessToken(user, this.jwtSecret, this.accessTokenTtlSeconds),
      refreshToken,
      expiresAt: nextSession.expiresAt,
      refreshExpiresAt: nextSession.refreshExpiresAt
    };
  }

  logout(principal: AuthPrincipal) {
    this.revokeUserSessions(principal.id);
    memoryStore.pushAudit("auth.logout", `User ${principal.username} logged out.`);
  }

  authenticateBearer(header?: string): AuthPrincipal {
    const token = header?.replace(/^Bearer\s+/i, "").trim();
    if (!token) throw new HttpError(401, "Authorization bearer token is required");
    const principal = verifyAccessToken(token, this.jwtSecret);
    const user = memoryStore.snapshot().users.find((item) => item.id === principal.id);
    if (!user || !user.active) throw new HttpError(401, "User account is inactive");
    return { id: user.id, username: user.username, role: user.role, elderIds: user.elderIds };
  }

  getAdminProfile(principal?: AuthPrincipal) {
    const state = memoryStore.snapshot();
    const admin = state.users.find((item) => item.id === principal?.id && item.role === "admin");
    if (!admin) {
      throw new HttpError(404, "Admin user not found");
    }

    const managedElders = state.elders.filter((item) => admin.elderIds.includes(item.id));
    const managedDevices = state.devices.filter((item) => item.elderId && admin.elderIds.includes(item.elderId));
    const openAlerts = state.alerts.filter(
      (item) => admin.elderIds.includes(item.elderId) && item.status === "open"
    );
    const latestSession = state.sessions.find((item) => item.userId === admin.id) ?? null;

    return {
      id: admin.id,
      username: admin.username,
      displayName: admin.displayName,
      role: admin.role,
      pilotScope: "居家老人多模态风险试点",
      managedElderCount: managedElders.length,
      managedDeviceCount: managedDevices.length,
      openAlertCount: openAlerts.length,
      activeRuleCount: state.rules.length,
      recentLoginAt: latestSession?.expiresAt
        ? new Date(new Date(latestSession.expiresAt).getTime() - 2 * 60 * 60 * 1000).toISOString()
        : null,
      managedElders: managedElders.map((item) => ({
        id: item.id,
        name: item.name,
        livingType: item.livingType
      })),
      recentAudits: state.auditEntries.slice(0, 8)
    };
  }

  listFamilyUsers() {
    const state = memoryStore.snapshot();
    return state.users
      .filter((user) => user.role === "family")
      .map((user) => ({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        elderIds: user.elderIds,
        active: user.active,
        activeSessionCount: state.sessions.filter(
          (session) => session.userId === user.id && !session.revokedAt && Date.parse(session.refreshExpiresAt) > Date.now()
        ).length
      }));
  }

  createFamilyUser(operator: AuthPrincipal, input: Record<string, unknown>) {
    const username = this.normalizeUsername(input.username);
    const displayName = String(input.displayName ?? "").trim().slice(0, 60);
    const password = String(input.password ?? "");
    const elderIds = this.validateElderIds(input.elderIds);
    if (!displayName) throw new HttpError(400, "displayName is required");
    this.assertPassword(password);
    if (memoryStore.snapshot().users.some((user) => user.username.toLowerCase() === username.toLowerCase())) {
      throw new HttpError(409, "Username already exists");
    }
    const user: AppUser = {
      id: memoryStore.createId("user-family"),
      username,
      passwordHash: hashPassword(password),
      displayName,
      role: "family",
      elderIds,
      active: true
    };
    memoryStore.snapshot().users.push(user);
    memoryStore.pushAudit("auth.family.create", `${operator.username} created family account ${username}.`);
    return this.listFamilyUsers().find((item) => item.id === user.id)!;
  }

  updateFamilyUser(operator: AuthPrincipal, id: string, input: Record<string, unknown>) {
    const user = this.requireFamilyUser(id);
    let securityChanged = false;
    if (input.displayName !== undefined) {
      const displayName = String(input.displayName).trim().slice(0, 60);
      if (!displayName) throw new HttpError(400, "displayName is required");
      user.displayName = displayName;
    }
    if (input.elderIds !== undefined) {
      user.elderIds = this.validateElderIds(input.elderIds);
      securityChanged = true;
    }
    if (input.active !== undefined) {
      if (typeof input.active !== "boolean") throw new HttpError(400, "active must be boolean");
      if (user.active !== input.active) securityChanged = true;
      user.active = input.active;
    }
    if (securityChanged) this.revokeUserSessions(user.id);
    memoryStore.pushAudit("auth.family.update", `${operator.username} updated family account ${user.username}.`);
    return this.listFamilyUsers().find((item) => item.id === user.id)!;
  }

  resetFamilyPassword(operator: AuthPrincipal, id: string, input: Record<string, unknown>) {
    const user = this.requireFamilyUser(id);
    const password = String(input.password ?? "");
    this.assertPassword(password);
    user.passwordHash = hashPassword(password);
    this.revokeUserSessions(user.id);
    memoryStore.pushAudit("auth.family.password-reset", `${operator.username} reset the password for ${user.username}.`);
    return { id: user.id, username: user.username, passwordReset: true };
  }

  private createSession(user: AppUser): { session: AuthSession; refreshToken: string } {
    const refreshToken = createRefreshToken();
    const now = Date.now();
    const session: AuthSession = {
      id: memoryStore.createId("session"),
      refreshTokenHash: hashRefreshToken(refreshToken),
      userId: user.id,
      expiresAt: new Date(now + this.accessTokenTtlSeconds * 1000).toISOString(),
      refreshExpiresAt: new Date(now + this.refreshTokenTtlDays * 24 * 60 * 60 * 1000).toISOString()
    };
    return { session, refreshToken };
  }

  private serializeUser(user: AppUser) {
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      elderIds: user.elderIds
    };
  }

  private requireFamilyUser(id: string) {
    const user = memoryStore.snapshot().users.find((item) => item.id === id && item.role === "family");
    if (!user) throw new HttpError(404, "Family account not found");
    return user;
  }

  private normalizeUsername(value: unknown) {
    const username = String(value ?? "").trim();
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
      throw new HttpError(400, "username must be 3-32 letters, numbers, dots, underscores, or hyphens");
    }
    return username;
  }

  private assertPassword(password: string) {
    if (password.length < 8 || password.length > 128) {
      throw new HttpError(400, "password must be between 8 and 128 characters");
    }
  }

  private validateElderIds(value: unknown) {
    if (!Array.isArray(value)) throw new HttpError(400, "elderIds must be an array");
    const elderIds = [...new Set(value.map((item) => String(item).trim()).filter(Boolean))];
    if (elderIds.length === 0) throw new HttpError(400, "Assign at least one elder to a family account");
    const knownIds = new Set(memoryStore.snapshot().elders.map((elder) => elder.id));
    if (elderIds.some((elderId) => !knownIds.has(elderId))) throw new HttpError(400, "elderIds includes an unknown elder");
    return elderIds;
  }

  private revokeUserSessions(userId: string) {
    for (const session of memoryStore.snapshot().sessions) {
      if (session.userId === userId && !session.revokedAt) session.revokedAt = new Date().toISOString();
    }
  }
}
