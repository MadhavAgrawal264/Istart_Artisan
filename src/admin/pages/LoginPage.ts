/**
 * ARTISAN ADMIN PORTAL — Admin Login Page (/admin/login)
 */

import {
  DEMO_ADMIN_ACCOUNTS,
  authService,
  formatRoleLabel,
  getLockoutRemainingSeconds,
} from "../services/authService.ts";
import { dataService } from "../services/dataService.ts";
import { escapeAdminHtml, showAdminToast } from "../components/Toast.ts";

export interface LoginPageDeps {
  onLoginSuccess: () => void;
  onNavigatePublicHome: () => void;
}

export function renderAdminLoginPage(container: HTMLElement, deps: LoginPageDeps): void {
  let lockoutTimer: number | null = null;

  const seededRowsHtml = DEMO_ADMIN_ACCOUNTS.map(
    (acct) => `
      <div class="p-3 rounded-xl bg-[#FAFAF5] border border-[#1F2A1F]/10 flex flex-wrap items-center justify-between gap-2">
        <div class="min-w-0">
          <div class="text-xs font-bold text-[#1F2A1F]">
            ${escapeAdminHtml(acct.id)} · ${escapeAdminHtml(formatRoleLabel(acct.role))}
          </div>
          <div class="text-[11px] text-[#5D6858]">
            ID: <code class="px-1 py-0.5 rounded bg-white border border-[#1F2A1F]/10">${escapeAdminHtml(acct.loginId)}</code>
            · Pass: <code class="px-1 py-0.5 rounded bg-white border border-[#1F2A1F]/10">${escapeAdminHtml(acct.demoPassword)}</code>
          </div>
        </div>
        <button type="button" data-fill-admin="${escapeAdminHtml(acct.id)}"
          class="px-3 py-1.5 rounded-lg bg-[#E9EFE0] hover:bg-[#dce7cc] text-[#4A5A2B] text-xs font-semibold cursor-pointer">
          Fill Demo
        </button>
      </div>
    `
  ).join("");

  container.innerHTML = `
    <div class="min-h-screen bg-[#FAFAF5] flex items-center justify-center p-4 sm:p-6">
      <div class="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div class="lg:col-span-5 bg-[#1F2A1F] text-[#FAFAF5] rounded-3xl p-6 sm:p-8 flex flex-col justify-between space-y-6 shadow-xl">
          <div class="space-y-4">
            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold tracking-wider uppercase text-[#D6B97A]">
              Restricted Operations
            </div>
            <h1 class="font-serif text-2xl sm:text-3xl font-bold leading-tight">
              ARTISAN<br/>Admin Console
            </h1>
            <p class="text-xs sm:text-sm text-[#FAFAF5]/75 leading-relaxed">
              Manage Rajasthan's direct-from-maker verification network across Artisans, SHGs, CSCs, Gram Panchayats, NGOs, and Handicraft Offices.
            </p>
          </div>
          <div class="space-y-2.5 text-xs text-[#FAFAF5]/75 border-t border-white/10 pt-4">
            <div>• Role-gated verification & audit ledger</div>
            <div>• Session persists up to 2 hours across refresh</div>
            <div>• Automatic 60s lock after 5 failed attempts</div>
          </div>
        </div>

        <div class="lg:col-span-7 bg-white rounded-3xl border border-[#1F2A1F]/10 p-6 sm:p-8 shadow-sm space-y-5">
          <div>
            <h2 class="font-serif text-xl sm:text-2xl font-bold text-[#1F2A1F]">Admin Sign In</h2>
            <p class="text-xs sm:text-sm text-[#5D6858] mt-1">Sign in using your authorized Admin ID (<code class="text-[#4A5A2B] font-semibold">admin264@id</code> or seeded ADM ID).</p>
          </div>

          <div id="admin-login-lock-banner" class="hidden p-3.5 rounded-xl bg-[#FCEBE6] border border-[#EAB8A9] text-xs font-semibold text-[#9B4229]"></div>

          <form id="admin-login-form" class="space-y-4" novalidate>
            <div>
              <label for="admin-login-id" class="block text-xs font-semibold text-[#1F2A1F] mb-1.5">Admin ID</label>
              <input id="admin-login-id" type="text" autocomplete="username" placeholder="e.g. admin264@id"
                class="w-full p-3 rounded-xl border border-[#1F2A1F]/15 bg-[#FAFAF5] text-sm text-[#1F2A1F]" />
            </div>

            <div>
              <label for="admin-login-password" class="block text-xs font-semibold text-[#1F2A1F] mb-1.5">Password</label>
              <div class="relative">
                <input id="admin-login-password" type="password" autocomplete="current-password" placeholder="Enter admin password"
                  class="w-full p-3 pr-20 rounded-xl border border-[#1F2A1F]/15 bg-[#FAFAF5] text-sm text-[#1F2A1F]" />
                <button type="button" id="admin-login-toggle-pass" aria-label="Show password"
                  class="absolute right-2.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-white border border-[#1F2A1F]/12 text-xs font-semibold text-[#5D6858] cursor-pointer">
                  Show
                </button>
              </div>
            </div>

            <div id="admin-login-error" class="hidden p-3 rounded-xl bg-[#FCEBE6] border border-[#EAB8A9] text-xs font-medium text-[#9B4229]"></div>

            <button type="submit" id="admin-login-submit"
              class="w-full min-h-[44px] py-3 rounded-xl bg-[#4A5A2B] hover:bg-[#3a4722] text-white text-sm font-semibold cursor-pointer disabled:opacity-50">
              Sign In to Admin Portal
            </button>
          </form>

          <div class="pt-4 border-t border-[#1F2A1F]/10 space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-[11px] font-bold uppercase tracking-wider text-[#5D6858]">Seeded Admin Accounts</span>
              <span class="px-2 py-0.5 rounded-full bg-[#FBF3E4] border border-[#E7C98F] text-[10px] font-bold text-[#7D5817]">DEMO ONLY</span>
            </div>
            <div class="space-y-2">${seededRowsHtml}</div>
          </div>

          <div class="pt-1 text-center">
            <button type="button" id="admin-back-public-btn" class="text-xs font-medium text-[#5D6858] hover:text-[#1F2A1F] underline cursor-pointer">
              Return to Artisan Public Marketplace
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  const idEl = container.querySelector("#admin-login-id") as HTMLInputElement | null;
  const passEl = container.querySelector("#admin-login-password") as HTMLInputElement | null;
  const toggleBtn = container.querySelector("#admin-login-toggle-pass") as HTMLButtonElement | null;
  const form = container.querySelector("#admin-login-form") as HTMLFormElement | null;
  const submitBtn = container.querySelector("#admin-login-submit") as HTMLButtonElement | null;
  const errBox = container.querySelector("#admin-login-error") as HTMLElement | null;
  const lockBanner = container.querySelector("#admin-login-lock-banner") as HTMLElement | null;

  const refreshLockoutBanner = () => {
    const secs = getLockoutRemainingSeconds();
    if (secs > 0) {
      if (lockBanner) {
        lockBanner.textContent = `Too many failed attempts. Portal locked for ${secs}s.`;
        lockBanner.classList.remove("hidden");
      }
      if (submitBtn) submitBtn.disabled = true;
      return true;
    }
    lockBanner?.classList.add("hidden");
    if (submitBtn) submitBtn.disabled = false;
    if (lockoutTimer !== null) {
      window.clearInterval(lockoutTimer);
      lockoutTimer = null;
    }
    return false;
  };

  if (refreshLockoutBanner()) {
    lockoutTimer = window.setInterval(refreshLockoutBanner, 1000);
  }

  toggleBtn?.addEventListener("click", () => {
    if (!passEl || !toggleBtn) return;
    const isHidden = passEl.type === "password";
    passEl.type = isHidden ? "text" : "password";
    toggleBtn.textContent = isHidden ? "Hide" : "Show";
    toggleBtn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
  });

  container.querySelectorAll<HTMLButtonElement>("[data-fill-admin]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = DEMO_ADMIN_ACCOUNTS.find((a) => a.id === btn.dataset.fillAdmin);
      if (!target) return;
      if (idEl) idEl.value = target.loginId;
      if (passEl) passEl.value = target.demoPassword;
      errBox?.classList.add("hidden");
    });
  });

  container.querySelector("#admin-back-public-btn")?.addEventListener("click", () => {
    deps.onNavigatePublicHome();
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (refreshLockoutBanner()) return;

    const rawId = idEl?.value.trim() || "";
    const rawPass = passEl?.value || "";
    errBox?.classList.add("hidden");

    if (!rawId || !rawPass) {
      if (errBox) {
        errBox.textContent = "Please enter both your Admin ID and password.";
        errBox.classList.remove("hidden");
      }
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Verifying Admin Credentials...";
    }

    const res = await authService.login(rawId, rawPass);

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign In to Admin Portal";
    }

    if (!res.success || !res.admin) {
      if (errBox) {
        errBox.textContent = res.error || "Sign in failed.";
        errBox.classList.remove("hidden");
      }
      if (res.lockedSeconds && lockoutTimer === null) {
        refreshLockoutBanner();
        lockoutTimer = window.setInterval(refreshLockoutBanner, 1000);
      }
      return;
    }

    if (lockoutTimer !== null) {
      window.clearInterval(lockoutTimer);
      lockoutTimer = null;
    }

    await dataService.addAuditLog({
      adminId: res.admin.id,
      adminName: res.admin.fullName,
      adminRole: res.admin.role,
      action: "LOGIN",
      targetType: "auth",
      targetId: res.admin.loginId,
      targetName: `${res.admin.fullName} (${formatRoleLabel(res.admin.role)})`,
    });

    showAdminToast(`Signed in as ${res.admin.fullName}`, "success");
    deps.onLoginSuccess();
  });
}
