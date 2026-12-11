/**
 * AdminProtectedRoute Guard
 * Redirects unauthenticated users to /admin/login; blocks unauthorized roles cleanly.
 */

import type { AdminRole, AdminUser } from "../types/index.ts";
import { authService } from "../services/authService.ts";

export interface RouteGuardResult {
  allowed: boolean;
  redirectTo?: string;
  denied?: boolean;
  admin: AdminUser | null;
  reason?: string;
}

export function evaluateAdminProtectedRoute(requiredRoles?: AdminRole[]): RouteGuardResult {
  const admin = authService.getCurrentAdmin();
  if (!admin) {
    return {
      allowed: false,
      redirectTo: "/admin/login",
      admin: null,
      reason: "Session missing or expired. Please sign in with your Admin ID.",
    };
  }

  if (requiredRoles && requiredRoles.length > 0 && !requiredRoles.includes(admin.role)) {
    return {
      allowed: false,
      denied: true,
      admin,
      reason: `This view requires ${requiredRoles.join(" / ")} privileges.`,
    };
  }

  return { allowed: true, admin };
}
