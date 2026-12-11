/**
 * ARTISAN ADMIN PORTAL — Authentication Service (MOCK IMPLEMENTATION)
 *
 * TODO (Firebase Auth Plug-in Point):
 * Replace validateCredentials() + localStorage session storage with:
 *   - signInWithEmailAndPassword(getAuth(), email, password)
 *   - getIdTokenResult() custom claims lookup for role verification ("super_admin" | "verification_officer" | "support")
 *   - onAuthStateChanged() & signOut(getAuth())
 */

import type { AdminRole, AdminSession, AdminUser } from "../types/index.ts";

export interface SeededDemoAdmin extends AdminUser {
  aliases: string[];
  demoPassword: string;
}

export const DEMO_ADMIN_ACCOUNTS: readonly SeededDemoAdmin[] = Object.freeze([
  {
    id: "ADM-001",
    loginId: "admin264@id",
    aliases: ["admin264@id", "adm-001"],
    demoPassword: "Admin@264",
    fullName: "Aarav Rathore",
    role: "super_admin",
    designation: "Super Admin · State Nodal Lead",
    districtScope: "All Rajasthan Clusters",
    isDemoOnly: true,
  },
  {
    id: "ADM-002",
    loginId: "ADM-002",
    aliases: ["adm-002", "adm-002@admin264@id"],
    demoPassword: "Verify@264",
    fullName: "Priya Chauhan",
    role: "verification_officer",
    designation: "Verification Officer",
    districtScope: "Jaipur, Kota & Jodhpur",
    isDemoOnly: true,
  },
  {
    id: "ADM-003",
    loginId: "ADM-003",
    aliases: ["adm-003", "adm-003@admin264@id"],
    demoPassword: "Support@264",
    fullName: "Devendra Solanki",
    role: "support",
    designation: "Support Desk (Read-Only)",
    districtScope: "Udaipur, Bikaner & Barmer",
    isDemoOnly: true,
  },
]);

const SESSION_KEY = "artisan_admin_session_v1";
const LOCKOUT_KEY = "artisan_admin_lockout_v1";
const SESSION_DURATION_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 60 * 1000; // 60 seconds

interface LockoutRecord {
  failedCount: number;
  lockedUntil: number;
}

function readLockoutState(): LockoutRecord {
  try {
    const raw = window.localStorage.getItem(LOCKOUT_KEY);
    if (!raw) return { failedCount: 0, lockedUntil: 0 };
    const parsed = JSON.parse(raw);
    return {
      failedCount: Number(parsed?.failedCount) || 0,
      lockedUntil: Number(parsed?.lockedUntil) || 0,
    };
  } catch {
    return { failedCount: 0, lockedUntil: 0 };
  }
}

function writeLockoutState(record: LockoutRecord): void {
  try {
    window.localStorage.setItem(LOCKOUT_KEY, JSON.stringify(record));
  } catch {
    // ignore storage failures
  }
}

function clearLockoutState(): void {
  try {
    window.localStorage.removeItem(LOCKOUT_KEY);
  } catch {
    // ignore
  }
}

function simulateNetworkLatency(ms = 320): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getLockoutRemainingSeconds(): number {
  const rec = readLockoutState();
  if (!rec.lockedUntil) return 0;
  const remaining = Math.ceil((rec.lockedUntil - Date.now()) / 1000);
  if (remaining <= 0) {
    clearLockoutState();
    return 0;
  }
  return remaining;
}

export function getFailedAttemptsRemaining(): number {
  const rec = readLockoutState();
  return Math.max(0, MAX_FAILED_ATTEMPTS - rec.failedCount);
}

export function formatRoleLabel(role: AdminRole): string {
  if (role === "super_admin") return "Super Admin";
  if (role === "verification_officer") return "Verification Officer";
  return "Support (Read-Only)";
}

export function canApproveOrReject(admin: AdminUser | null): boolean {
  return admin?.role === "super_admin" || admin?.role === "verification_officer";
}

export function canSuspendOrReactivate(admin: AdminUser | null): boolean {
  return admin?.role === "super_admin" || admin?.role === "verification_officer";
}

export function canDeleteEntity(admin: AdminUser | null): boolean {
  return admin?.role === "super_admin";
}

export function canViewAuditLog(admin: AdminUser | null): boolean {
  return admin?.role === "super_admin";
}

export interface AdminLoginResult {
  success: boolean;
  admin: AdminUser | null;
  error: string | null;
  lockedSeconds?: number;
}

export const authService = {
  /**
   * TODO: Replace body with Firebase Auth `signInWithEmailAndPassword` + custom claims role validation.
   */
  async login(rawAdminId: string, rawPassword: string): Promise<AdminLoginResult> {
    await simulateNetworkLatency(360);

    const remainingLock = getLockoutRemainingSeconds();
    if (remainingLock > 0) {
      return {
        success: false,
        admin: null,
        error: `Too many failed login attempts. Try again in ${remainingLock}s.`,
        lockedSeconds: remainingLock,
      };
    }

    const adminIdNorm = String(rawAdminId || "").trim().toLowerCase();
    const password = String(rawPassword || "");

    if (!adminIdNorm || !password) {
      return {
        success: false,
        admin: null,
        error: "Admin ID and password are required.",
      };
    }

    const matched = DEMO_ADMIN_ACCOUNTS.find(
      (acct) => acct.aliases.includes(adminIdNorm) && acct.demoPassword === password
    );

    if (!matched) {
      const prev = readLockoutState();
      const nextCount = prev.failedCount + 1;
      if (nextCount >= MAX_FAILED_ATTEMPTS) {
        const lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
        writeLockoutState({ failedCount: nextCount, lockedUntil });
        return {
          success: false,
          admin: null,
          error: "Too many failed attempts. Login locked for 60 seconds.",
          lockedSeconds: 60,
        };
      }
      writeLockoutState({ failedCount: nextCount, lockedUntil: 0 });
      return {
        success: false,
        admin: null,
        error: `Invalid Admin ID or password. ${MAX_FAILED_ATTEMPTS - nextCount} attempt(s) left before 60s lock.`,
      };
    }

    clearLockoutState();
    const admin: AdminUser = {
      id: matched.id,
      loginId: matched.loginId,
      fullName: matched.fullName,
      role: matched.role,
      designation: matched.designation,
      districtScope: matched.districtScope,
      isDemoOnly: true,
    };

    const now = Date.now();
    const session: AdminSession = {
      admin,
      issuedAt: now,
      expiresAt: now + SESSION_DURATION_MS,
    };

    try {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // ignore storage issues
    }

    return { success: true, admin, error: null };
  },

  /**
   * TODO: Replace with Firebase Auth `signOut(getAuth())`.
   */
  async logout(): Promise<void> {
    await simulateNetworkLatency(150);
    try {
      window.localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  },

  /**
   * TODO: Replace with Firebase Auth current user + token expiration / claim checks.
   */
  getCurrentAdmin(): AdminUser | null {
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AdminSession;
      if (!parsed?.admin?.id || !parsed.expiresAt) return null;
      if (Date.now() > parsed.expiresAt) {
        window.localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return parsed.admin;
    } catch {
      return null;
    }
  },

  getSessionExpiryTimestamp(): number | null {
    try {
      const raw = window.localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AdminSession;
      return parsed?.expiresAt || null;
    } catch {
      return null;
    }
  },
};
