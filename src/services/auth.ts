/**
 * ARTISAN MARKETPLACE: AUTHENTICATION SERVICE
 * File: src/services/auth.ts
 *
 * Uses Supabase Auth when configured via VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY,
 * otherwise calls Express /api/auth/* endpoints (via Vite proxy or VITE_API_BASE_URL),
 * with isolated static browser fallback and isolated Demo Account sandbox mode.
 */

import { getSupabaseClient } from "./supabase.ts";
import { resolveApiUrl, isJsonResponse, hasExpressApiBackend } from "../router.ts";

export type AccountType = "artisan" | "buyer" | "organization";

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  accountType: AccountType;
  organizationName?: string;
  isDemo?: boolean;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  mobileNumber: string;
  password: string;
  accountType: AccountType;
  organizationName?: string;
}

export interface AuthResult {
  success: boolean;
  user: AuthUser | null;
  error: string | null;
  requiresEmailConfirmation?: boolean;
  authMode?: "supabase" | "express" | "browser_local";
}

export interface BackendConnectivityStatus {
  mode: "supabase" | "express" | "browser_local";
  backendReachable: boolean;
  details: string;
}

const TOKEN_STORAGE_KEY = "artisan_auth_token_v1";
const LOCAL_ACCOUNTS_KEY = "artisan_local_accounts_v1";
const LOCAL_SESSION_KEY = "artisan_local_session_v1";
const DEMO_SESSION_KEY = "artisan_demo_session_v1";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const INDIAN_MOBILE_REGEX = /^(?:\+91)?[6-9]\d{9}$/;

export function isValidIndianMobile(mobile: string): boolean {
  const cleaned = String(mobile || "").trim().replace(/[\s-]/g, "");
  return INDIAN_MOBILE_REGEX.test(cleaned);
}

export function getDemoCredentials(): { email: string; password: string } {
  try {
    const metaEnv = (import.meta as any)?.env || {};
    const envEmail = String(metaEnv.VITE_DEMO_EMAIL || "").trim();
    const envPassword = String(metaEnv.VITE_DEMO_PASSWORD || "").trim();
    if (envEmail && envPassword) {
      return { email: envEmail, password: envPassword };
    }
  } catch {
    // Ignore env read errors
  }
  return {
    email: "meera.demo@artisan.example",
    password: "DemoCraft@2026",
  };
}

export function isSupabaseAuthEnabled(): boolean {
  return isSupabaseConfigured();
}

interface LocalStoredAccount {
  id: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  accountType: AccountType;
  organizationName?: string;
  salt: string;
  passwordDigest: string;
  languagePreference?: string;
  notifyEnquiries?: boolean;
  notifyTips?: boolean;
  createdAt: string;
}

function isSupabaseConfigured(): boolean {
  try {
    const metaEnv = (import.meta as any)?.env || {};
    const url = String(metaEnv.VITE_SUPABASE_URL || metaEnv.SUPABASE_URL || "");
    const key = String(metaEnv.VITE_SUPABASE_ANON_KEY || metaEnv.SUPABASE_ANON_KEY || "");
    return Boolean(url && key && !url.includes("xyzcompany") && !key.includes("placeholder"));
  } catch {
    return false;
  }
}

export function getDashboardRouteForRole(accountType: AccountType | string | undefined): string {
  if (accountType === "artisan" || accountType === "organization") {
    return "/artisan/dashboard";
  }
  return "/explore";
}

function mapSupabaseUser(user: any): AuthUser {
  const meta = user?.user_metadata || {};
  const rawType = meta.account_type;
  const accountType: AccountType =
    rawType === "artisan" || rawType === "organization" ? rawType : "buyer";

  return {
    id: user.id,
    fullName: String(meta.full_name || user.email || "Artisan User"),
    email: String(user.email || ""),
    mobileNumber: String(meta.mobile_number || ""),
    accountType,
    organizationName: meta.organization_name ? String(meta.organization_name) : undefined,
  };
}

function sanitizeLocalAccount(acc: LocalStoredAccount): AuthUser {
  return {
    id: acc.id,
    fullName: acc.fullName,
    email: acc.email,
    mobileNumber: acc.mobileNumber,
    accountType: acc.accountType,
    organizationName: acc.organizationName,
  };
}

async function computeSaltedDigest(password: string, salt: string): Promise<string> {
  const input = `${salt}:${password}`;
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const bytes = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

function generateRandomSalt(): string {
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
}

function loadLocalAccounts(): LocalStoredAccount[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOCAL_ACCOUNTS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: LocalStoredAccount[]): void {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

export async function checkBackendConnectivity(): Promise<BackendConnectivityStatus> {
  if (isSupabaseConfigured()) {
    return {
      mode: "supabase",
      backendReachable: true,
      details: "Connected via Supabase Auth.",
    };
  }
  if (hasExpressApiBackend()) {
    try {
      const res = await fetch(resolveApiUrl("/api/status"));
      if (res.ok && isJsonResponse(res)) {
        const data = await res.json();
        if (data?.status === "ok") {
          return {
            mode: "express",
            backendReachable: true,
            details: `Connected to Express API (${data.activeProductsCount ?? 0} crafts loaded).`,
          };
        }
      }
    } catch {
      // Static mode fallback below
    }
  }
  return {
    mode: "browser_local",
    backendReachable: false,
    details: "Running in static standalone mode with local browser persistence.",
  };
}

export class AuthService {
  public getMode(): "supabase" | "express" | "browser_local" {
    if (isSupabaseConfigured()) return "supabase";
    if (this.getStoredToken()) return "express";
    if (this.getLocalSessionUser()) return "browser_local";
    return "express";
  }

  public async getCurrentUser(): Promise<AuthUser | null> {
    if (isSupabaseConfigured()) {
      try {
        const supabase = await getSupabaseClient();
        if (!supabase) return null;
        const { data, error } = await supabase.auth.getSession();
        if (error || !data?.session?.user) return null;
        const mapped = mapSupabaseUser(data.session.user);
        const demoCreds = getDemoCredentials();
        if (
          data.session.user.user_metadata?.is_demo === true ||
          mapped.email.toLowerCase() === demoCreds.email.toLowerCase()
        ) {
          mapped.isDemo = true;
        }
        return mapped;
      } catch {
        return null;
      }
    }

    const demoUser = this.getDemoSessionUser();
    if (demoUser) {
      return demoUser;
    }

    const token = this.getStoredToken();
    if (token && hasExpressApiBackend()) {
      try {
        const res = await fetch(resolveApiUrl("/api/auth/me"), {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok && isJsonResponse(res)) {
          const data = await res.json();
          if (data?.user) return data.user;
        }
        if (res.status === 401) {
          this.clearStoredToken();
        }
      } catch {
        // Keep checking local session below
      }
    }

    return this.getLocalSessionUser();
  }

  public async register(payload: RegisterPayload): Promise<AuthResult> {
    const fullName = String(payload.fullName || "").trim();
    const normalizedEmail = String(payload.email || "").trim().toLowerCase();
    const mobileNumber = String(payload.mobileNumber || "").trim();
    const mobileDigits = mobileNumber.replace(/\D/g, "");
    const password = String(payload.password || "");
    if (payload.accountType === "buyer") {
      return {
        success: false,
        user: null,
        error: "Buyers no longer need an account. Browse and contact artisans directly.",
      };
    }
    const accountType: AccountType =
      payload.accountType === "organization" ? "organization" : "artisan";

    if (fullName.length < 2) {
      return { success: false, user: null, error: "Please enter your full name (at least 2 characters)." };
    }
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return {
        success: false,
        user: null,
        error: "Please enter a valid email address (for example: name@example.com).",
      };
    }
    if (normalizedEmail === getDemoCredentials().email.toLowerCase()) {
      return {
        success: false,
        user: null,
        error: "This email is reserved for the Demo Account. Please use your own email address.",
      };
    }
    if (!isValidIndianMobile(mobileNumber)) {
      return {
        success: false,
        user: null,
        error: "Please enter a valid 10-digit Indian mobile number (with optional +91 prefix).",
      };
    }
    if (password.length < 8) {
      return { success: false, user: null, error: "Password must be at least 8 characters." };
    }

    this.clearDemoSession();

    if (isSupabaseConfigured()) {
      try {
        const supabase = await getSupabaseClient();
        if (!supabase) return { success: false, user: null, error: "Supabase client unavailable." };
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: {
              full_name: fullName,
              mobile_number: mobileNumber,
              account_type: accountType,
              organization_name: payload.organizationName?.trim() || null,
            },
          },
        });

        if (error) {
          return { success: false, user: null, error: error.message };
        }

        if (data?.user) {
          try {
            await supabase.from("profiles").upsert({
              id: data.user.id,
              full_name: fullName,
              email: normalizedEmail,
              mobile_number: mobileNumber,
              account_type: accountType,
              organization_name: payload.organizationName?.trim() || null,
            });
          } catch {
            // Non-fatal if profiles table migration has not been applied yet
          }

          return {
            success: true,
            user: mapSupabaseUser(data.user),
            error: null,
            requiresEmailConfirmation: !data.session,
            authMode: "supabase",
          };
        }

        return { success: false, user: null, error: "Registration could not be completed." };
      } catch (err: any) {
        return { success: false, user: null, error: err?.message || "Registration failed." };
      }
    }

    if (hasExpressApiBackend()) {
      try {
        const res = await fetch(resolveApiUrl("/api/auth/register"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName,
            email: normalizedEmail,
            mobileNumber,
            password,
            accountType,
            organizationName: payload.organizationName,
          }),
        });
        if (isJsonResponse(res)) {
          const data = await res.json();
          if (!res.ok || !data.success) {
            return { success: false, user: null, error: data.error || "Could not create account." };
          }
          if (data.token) {
            this.setStoredToken(data.token);
          }
          this.clearLocalSession();
          return { success: true, user: data.user, error: null, authMode: "express" };
        }
      } catch {
        // Static hosting or offline backend -> fall back seamlessly to local account store below
      }
    }

    return this.registerLocally({
      fullName,
      email: normalizedEmail,
      mobileNumber,
      password,
      accountType,
      organizationName: payload.organizationName,
    });
  }

  public async login(email: string, password: string): Promise<AuthResult> {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return {
        success: false,
        user: null,
        error: "Please enter a valid email address (for example: name@example.com).",
      };
    }
    if (!password) {
      return { success: false, user: null, error: "Please enter your password." };
    }

    const demoCreds = getDemoCredentials();
    const isDemoAttempt =
      normalizedEmail === demoCreds.email.toLowerCase() &&
      password === demoCreds.password;

    if (isSupabaseConfigured()) {
      try {
        const supabase = await getSupabaseClient();
        if (!supabase) return { success: false, user: null, error: "Supabase client unavailable." };
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (error) {
          return { success: false, user: null, error: error.message };
        }
        if (data?.user) {
          const mapped = mapSupabaseUser(data.user);
          if (data.user.user_metadata?.is_demo === true || isDemoAttempt) {
            mapped.isDemo = true;
          }
          return { success: true, user: mapped, error: null, authMode: "supabase" };
        }
        return { success: false, user: null, error: "Invalid login credentials." };
      } catch (err: any) {
        return { success: false, user: null, error: err?.message || "Login failed." };
      }
    }

    // Isolated sandbox demo login when Supabase is not configured (never mixes with real accounts)
    if (isDemoAttempt) {
      this.clearStoredToken();
      this.clearLocalSession();
      const demoUser: AuthUser = {
        id: "demo-artisan-meera-devi",
        fullName: "Meera Devi",
        email: demoCreds.email,
        mobileNumber: "+91 90000 00001",
        accountType: "artisan",
        isDemo: true,
      };
      this.setDemoSessionUser(demoUser);
      return { success: true, user: demoUser, error: null, authMode: "browser_local" };
    }

    this.clearDemoSession();

    if (hasExpressApiBackend()) {
      try {
        const res = await fetch(resolveApiUrl("/api/auth/login"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: normalizedEmail, password }),
        });
        if (isJsonResponse(res)) {
          const data = await res.json();
          if (res.ok && data.success) {
            if (data.token) {
              this.setStoredToken(data.token);
            }
            this.clearLocalSession();
            return { success: true, user: data.user, error: null, authMode: "express" };
          }
          const hasLocal = loadLocalAccounts().some((a) => a.email === normalizedEmail);
          if (!hasLocal || res.status !== 401) {
            return { success: false, user: null, error: data.error || "Invalid email or password." };
          }
        }
      } catch {
        // Static hosting or offline backend -> fall back seamlessly to local account store below
      }
    }

    return this.loginLocally(normalizedEmail, password);
  }

  public async updateAccount(updates: {
    fullName?: string;
    mobileNumber?: string;
    email?: string;
    languagePreference?: string;
    notifyEnquiries?: boolean;
    notifyTips?: boolean;
  }): Promise<AuthResult> {
    if (this.getDemoSessionUser()) {
      return {
        success: false,
        user: null,
        error: "Demo Mode: Account credentials cannot be changed in sample mode.",
      };
    }

    if (isSupabaseConfigured()) {
      try {
        const supabase = await getSupabaseClient();
        if (!supabase) return { success: false, user: null, error: "Supabase client unavailable." };
        const { data, error } = await supabase.auth.updateUser({
          data: {
            ...(updates.fullName !== undefined ? { full_name: updates.fullName } : {}),
            ...(updates.mobileNumber !== undefined ? { mobile_number: updates.mobileNumber } : {}),
          },
        });
        if (error) return { success: false, user: null, error: error.message };
        return { success: true, user: data?.user ? mapSupabaseUser(data.user) : null, error: null };
      } catch (err: any) {
        return { success: false, user: null, error: err?.message || "Could not update account." };
      }
    }

    const token = this.getStoredToken();
    if (token && hasExpressApiBackend()) {
      try {
        const res = await fetch(resolveApiUrl("/api/auth/account"), {
          method: "PUT",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(updates),
        });
        if (isJsonResponse(res)) {
          const data = await res.json();
          if (!res.ok || !data.success) {
            return { success: false, user: null, error: data.error || "Could not update account." };
          }
          return { success: true, user: data.user, error: null };
        }
      } catch {
        // Fall through to local account update if local session exists
      }
    }

    const localUser = this.getLocalSessionUser();
    if (!localUser) {
      return { success: false, user: null, error: "Sign in again to update account settings." };
    }
    const accounts = loadLocalAccounts();
    const idx = accounts.findIndex((a) => a.id === localUser.id);
    if (idx < 0) {
      return { success: false, user: null, error: "Account not found." };
    }
    const acc = accounts[idx];
    if (updates.fullName && updates.fullName.trim().length >= 2) acc.fullName = updates.fullName.trim();
    if (updates.mobileNumber && updates.mobileNumber.trim().length >= 8) acc.mobileNumber = updates.mobileNumber.trim();
    if (updates.email && EMAIL_REGEX.test(updates.email.trim().toLowerCase())) {
      acc.email = updates.email.trim().toLowerCase();
    }
    if (updates.languagePreference !== undefined) acc.languagePreference = updates.languagePreference;
    if (updates.notifyEnquiries !== undefined) acc.notifyEnquiries = updates.notifyEnquiries;
    if (updates.notifyTips !== undefined) acc.notifyTips = updates.notifyTips;
    accounts[idx] = acc;
    saveLocalAccounts(accounts);
    const updatedUser = sanitizeLocalAccount(acc);
    this.setLocalSessionUser(updatedUser);
    return { success: true, user: updatedUser, error: null, authMode: "browser_local" };
  }

  public async changePassword(
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; error: string | null }> {
    if (!newPassword || newPassword.length < 8) {
      return { success: false, error: "New password must be at least 8 characters." };
    }

    if (this.getDemoSessionUser()) {
      return {
        success: false,
        error: "Demo Mode: Password updates are disabled for the shared sample account.",
      };
    }

    if (isSupabaseConfigured()) {
      try {
        const supabase = await getSupabaseClient();
        if (!supabase) return { success: false, error: "Supabase client unavailable." };
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        return error ? { success: false, error: error.message } : { success: true, error: null };
      } catch (err: any) {
        return { success: false, error: err?.message || "Could not update password." };
      }
    }

    const token = this.getStoredToken();
    if (token && hasExpressApiBackend()) {
      try {
        const res = await fetch(resolveApiUrl("/api/auth/change-password"), {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ currentPassword, newPassword }),
        });
        if (isJsonResponse(res)) {
          const data = await res.json();
          if (!res.ok || !data.success) {
            return { success: false, error: data.error || "Could not change password." };
          }
          return { success: true, error: null };
        }
      } catch {
        // Fall through to local account if applicable
      }
    }

    const localUser = this.getLocalSessionUser();
    if (!localUser) {
      return { success: false, error: "Sign in again to change your password." };
    }
    const accounts = loadLocalAccounts();
    const idx = accounts.findIndex((a) => a.id === localUser.id);
    if (idx < 0) {
      return { success: false, error: "Account not found." };
    }
    const candidateDigest = await computeSaltedDigest(currentPassword, accounts[idx].salt);
    if (candidateDigest !== accounts[idx].passwordDigest) {
      return { success: false, error: "Current password is incorrect." };
    }
    const nextSalt = generateRandomSalt();
    accounts[idx].salt = nextSalt;
    accounts[idx].passwordDigest = await computeSaltedDigest(newPassword, nextSalt);
    saveLocalAccounts(accounts);
    return { success: true, error: null };
  }

  public async logout(): Promise<void> {
    if (isSupabaseConfigured()) {
      try {
        const supabase = await getSupabaseClient();
        if (supabase) await supabase.auth.signOut();
      } catch {
        // Ignore signout errors
      }
    } else {
      const token = this.getStoredToken();
      if (token && hasExpressApiBackend()) {
        try {
          await fetch(resolveApiUrl("/api/auth/logout"), {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          });
        } catch {
          // Ignore network errors on logout
        }
      }
    }
    this.clearStoredToken();
    this.clearLocalSession();
    this.clearDemoSession();
  }

  public getAccessToken(): string | null {
    if (this.getDemoSessionUser()) return null;
    return this.getStoredToken();
  }

  public isDemoSession(): boolean {
    return Boolean(this.getDemoSessionUser());
  }

  private async registerLocally(payload: RegisterPayload): Promise<AuthResult> {
    const accounts = loadLocalAccounts();
    const normalizedEmail = payload.email.trim().toLowerCase();
    if (accounts.some((a) => a.email === normalizedEmail)) {
      return {
        success: false,
        user: null,
        error: "An account with this email already exists on this browser. Please Sign In instead.",
      };
    }

    const salt = generateRandomSalt();
    const passwordDigest = await computeSaltedDigest(payload.password, salt);
    const idSlug = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}`;
    const newAccount: LocalStoredAccount = {
      id: `local-user-${idSlug}`,
      fullName: payload.fullName.trim(),
      email: normalizedEmail,
      mobileNumber: payload.mobileNumber.trim(),
      accountType: payload.accountType,
      organizationName: payload.organizationName?.trim() || undefined,
      salt,
      passwordDigest,
      createdAt: new Date().toISOString(),
    };

    accounts.push(newAccount);
    saveLocalAccounts(accounts);
    this.clearStoredToken();
    this.clearDemoSession();
    const user = sanitizeLocalAccount(newAccount);
    this.setLocalSessionUser(user);
    return { success: true, user, error: null, authMode: "browser_local" };
  }

  private async loginLocally(normalizedEmail: string, password: string): Promise<AuthResult> {
    const accounts = loadLocalAccounts();
    const account = accounts.find((a) => a.email === normalizedEmail);
    if (!account) {
      return {
        success: false,
        user: null,
        error: "No account found with this email. Please create an account first or use the prefilled Demo Account.",
      };
    }

    const candidateDigest = await computeSaltedDigest(password, account.salt);
    if (candidateDigest !== account.passwordDigest) {
      return { success: false, user: null, error: "Invalid email or password." };
    }

    this.clearStoredToken();
    this.clearDemoSession();
    const user = sanitizeLocalAccount(account);
    this.setLocalSessionUser(user);
    return { success: true, user, error: null, authMode: "browser_local" };
  }

  private getStoredToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  private setStoredToken(token: string): void {
    try {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } catch {
      // Ignore storage errors
    }
  }

  private clearStoredToken(): void {
    try {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  private getLocalSessionUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(LOCAL_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.id && parsed.email ? (parsed as AuthUser) : null;
    } catch {
      return null;
    }
  }

  private setLocalSessionUser(user: AuthUser): void {
    try {
      localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
    } catch {
      // Ignore storage errors
    }
  }

  private clearLocalSession(): void {
    try {
      localStorage.removeItem(LOCAL_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  private getDemoSessionUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(DEMO_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && parsed.id && parsed.email ? ({ ...parsed, isDemo: true } as AuthUser) : null;
    } catch {
      return null;
    }
  }

  private setDemoSessionUser(user: AuthUser): void {
    try {
      localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ ...user, isDemo: true }));
    } catch {
      // Ignore storage errors
    }
  }

  private clearDemoSession(): void {
    try {
      localStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

export const authService = new AuthService();
