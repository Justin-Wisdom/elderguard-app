import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

import { HttpError } from "./http";
import type { AppUser, UserRole } from "./types";

export interface AuthPrincipal {
  id: string;
  username: string;
  role: UserRole;
  elderIds: string[];
}

interface JwtPayload extends AuthPrincipal {
  exp: number;
  iat: number;
  typ: "access";
}

export function hashPassword(password: string, salt = randomBytes(16).toString("hex")) {
  const digest = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${digest}`;
}

export function verifyPassword(password: string, encoded: string) {
  const [scheme, salt, expected] = encoded.split("$");
  if (scheme !== "scrypt" || !salt || !expected) return false;
  const actual = scryptSync(password, salt, 64).toString("hex");
  return timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}

export function createRefreshToken() {
  return randomBytes(48).toString("base64url");
}

export function hashRefreshToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function signAccessToken(user: AppUser, secret: string, ttlSeconds: number) {
  const now = Math.floor(Date.now() / 1000);
  const payload: JwtPayload = {
    id: user.id,
    username: user.username,
    role: user.role,
    elderIds: user.elderIds,
    iat: now,
    exp: now + ttlSeconds,
    typ: "access"
  };
  const header = encodeJson({ alg: "HS256", typ: "JWT" });
  const body = encodeJson(payload);
  const signature = createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${signature}`;
}

export function verifyAccessToken(token: string, secret: string): AuthPrincipal {
  const [header, body, signature] = token.split(".");
  if (!header || !body || !signature) throw new HttpError(401, "Invalid access token");
  const expected = createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    throw new HttpError(401, "Invalid access token signature");
  }
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as JwtPayload;
    if (payload.typ !== "access" || payload.exp <= Math.floor(Date.now() / 1000)) {
      throw new HttpError(401, "Access token is expired");
    }
    return { id: payload.id, username: payload.username, role: payload.role, elderIds: payload.elderIds };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(401, "Invalid access token payload");
  }
}

function encodeJson(value: unknown) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}
