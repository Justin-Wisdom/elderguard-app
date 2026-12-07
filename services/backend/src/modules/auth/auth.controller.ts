import { json, type RouteDefinition } from "../../common/http";
import { AuthService } from "./auth.service";

export function createAuthRoutes(authService: AuthService): RouteDefinition[] {
  return [
    {
      method: "POST",
      path: "/auth/login",
      access: "public",
      description: "Login for admin/family user",
      handler: ({ body }) => json(authService.login((body ?? {}) as Record<string, string>))
    },
    {
      method: "POST",
      path: "/auth/refresh",
      access: "public",
      description: "Refresh auth tokens",
      handler: ({ body }) => json(authService.refresh((body ?? {}) as Record<string, string>))
    },
    {
      method: "GET",
      path: "/auth/admin-profile",
      access: "admin",
      description: "Get demo admin profile for dashboard",
      handler: ({ user }) => json({ item: authService.getAdminProfile(user) })
    },
    {
      method: "GET",
      path: "/admin/family-users",
      access: "admin",
      description: "List family accounts and their elder authorizations",
      handler: () => json({ items: authService.listFamilyUsers() })
    },
    {
      method: "POST",
      path: "/admin/family-users",
      access: "admin",
      description: "Create a family account",
      handler: ({ user, body }) => json({ item: authService.createFamilyUser(user!, (body ?? {}) as Record<string, unknown>) }, 201)
    },
    {
      method: "PATCH",
      path: "/admin/family-users/:id",
      access: "admin",
      description: "Update family account authorization or status",
      handler: ({ user, params, body }) => json({ item: authService.updateFamilyUser(user!, params.id, (body ?? {}) as Record<string, unknown>) })
    },
    {
      method: "POST",
      path: "/admin/family-users/:id/reset-password",
      access: "admin",
      description: "Reset family account password and revoke existing sessions",
      handler: ({ user, params, body }) => json({ item: authService.resetFamilyPassword(user!, params.id, (body ?? {}) as Record<string, unknown>) })
    },
    {
      method: "POST",
      path: "/auth/logout",
      access: "authenticated",
      description: "Revoke active refresh sessions for the current user",
      handler: ({ user }) => {
        authService.logout(user!);
        return json({ ok: true });
      }
    }
  ];
}
