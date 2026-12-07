import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { URL } from "node:url";
import type { AuthPrincipal } from "./auth";

export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
  }
}

export interface RouteContext<TBody = unknown> {
  req: IncomingMessage;
  res: ServerResponse;
  params: Record<string, string>;
  query: URLSearchParams;
  body: TBody;
  user?: AuthPrincipal;
}

export type RouteAccess =
  | "public"
  | "authenticated"
  | "admin"
  | "family"
  | "device"
  | "device-or-authenticated";

export interface RouteDefinition {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  path: string;
  description: string;
  access?: RouteAccess;
  handler: (context: RouteContext) => Promise<RouteResult> | RouteResult;
}

export interface RouteResult {
  status?: number;
  data: unknown;
}

export function json(data: unknown, status = 200): RouteResult {
  return { status, data };
}

export function rawSent(status = 204): RouteResult {
  return { status, data: null };
}

export function createHttpApp(options: {
  corsOrigin: string;
  routes: RouteDefinition[];
  authenticate?: (req: IncomingMessage) => AuthPrincipal;
  authenticateDevice?: (req: IncomingMessage) => boolean;
  onMutationCompleted?: () => Promise<void> | void;
}) {
  const server = createServer(async (req, res) => {
    setCorsHeaders(res, options.corsOrigin);

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }

    try {
      const method = (req.method ?? "GET").toUpperCase() as RouteDefinition["method"];
      const requestUrl = new URL(req.url ?? "/", "http://localhost");
      const match = matchRoute(options.routes, method, requestUrl.pathname);

      if (!match) {
        throw new HttpError(404, `Route not found: ${method} ${requestUrl.pathname}`);
      }

      const access = match.route.access ?? "authenticated";
      const deviceAuthenticated =
        ["device", "device-or-authenticated"].includes(access) &&
        options.authenticateDevice?.(req) === true;
      const user = ["public", "device"].includes(access) || deviceAuthenticated
        ? undefined
        : options.authenticate?.(req);
      if (access === "device" && !options.authenticateDevice?.(req)) {
        throw new HttpError(401, "Device token is required");
      }
      if (access === "device-or-authenticated" && !deviceAuthenticated && !user) {
        throw new HttpError(401, "Device token or Authorization bearer token is required");
      }
      if (access !== "public" && access !== "device" && !user) {
        throw new HttpError(401, "Authorization bearer token is required");
      }
      if (access === "admin" && user?.role !== "admin") {
        throw new HttpError(403, "Administrator permission is required");
      }
      if (access === "family" && user?.role !== "family") {
        throw new HttpError(403, "Family permission is required");
      }
      const body = await parseBody(req);
      const result = await match.route.handler({
        req,
        res,
        params: match.params,
        query: requestUrl.searchParams,
        body,
        user
      });

      if (options.onMutationCompleted && ["POST", "PATCH", "PUT", "DELETE"].includes(method)) {
        await options.onMutationCompleted();
      }

      if (res.writableEnded || res.destroyed) {
        return;
      }

      sendJson(res, result.status ?? 200, {
        success: true,
        data: result.data
      });
    } catch (error) {
      if (res.headersSent || res.writableEnded || res.destroyed) {
        console.error("[HTTP] request failed after response was sent", error);
        return;
      }
      const normalized = normalizeError(error);
      sendJson(res, normalized.statusCode, {
        success: false,
        message: normalized.message,
        details: normalized.details
      });
    }
  });

  return server;
}

function setCorsHeaders(res: ServerResponse, origin: string) {
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Elder-Device-Token, X-ElderGuard-Edge-Token");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown) {
  if (res.headersSent || res.writableEnded || res.destroyed) {
    return;
  }
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8"
  });
  res.end(JSON.stringify(payload, null, 2));
}

async function parseBody(req: IncomingMessage): Promise<unknown> {
  if (req.method === "GET" || req.method === "DELETE") {
    return undefined;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.from(chunk));
  }

  if (chunks.length === 0) {
    return undefined;
  }

  const raw = Buffer.concat(chunks).toString("utf-8");
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
}

function matchRoute(routes: RouteDefinition[], method: RouteDefinition["method"], pathname: string) {
  for (const route of routes) {
    if (route.method !== method) {
      continue;
    }

    const params = matchPath(route.path, pathname);
    if (params) {
      return { route, params };
    }
  }

  return null;
}

function matchPath(pattern: string, actualPath: string): Record<string, string> | null {
  const patternSegments = pattern.split("/").filter(Boolean);
  const actualSegments = actualPath.split("/").filter(Boolean);

  if (patternSegments.length !== actualSegments.length) {
    return null;
  }

  const params: Record<string, string> = {};

  for (let index = 0; index < patternSegments.length; index += 1) {
    const expected = patternSegments[index];
    const actual = actualSegments[index];

    if (expected.startsWith(":")) {
      params[expected.slice(1)] = decodeURIComponent(actual);
      continue;
    }

    if (expected !== actual) {
      return null;
    }
  }

  return params;
}

function normalizeError(error: unknown) {
  if (error instanceof HttpError) {
    return error;
  }

  if (error instanceof Error) {
    return new HttpError(500, error.message);
  }

  return new HttpError(500, "Unknown server error");
}
