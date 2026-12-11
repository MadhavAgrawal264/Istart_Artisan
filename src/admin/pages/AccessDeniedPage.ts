/**
 * ARTISAN ADMIN PORTAL — Access Denied Page
 */

import type { AdminUser } from "../types/index.ts";
import { formatRoleLabel } from "../services/authService.ts";
import { escapeAdminHtml } from "../components/Toast.ts";

export function renderAccessDeniedPage(
  container: HTMLElement,
  admin: AdminUser | null,
  reason: string,
  onReturnOverview: () => void
): void {
  container.innerHTML = `
    <div class="bg-white rounded-3xl border border-[#1F2A1F]/12 p-8 sm:p-12 max-w-xl mx-auto my-8 text-center space-y-4 shadow-xs">
      <div class="w-14 h-14 rounded-2xl bg-[#FCEBE6] border border-[#EAB8A9] text-[#9B4229] mx-auto flex items-center justify-center">
        <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
        </svg>
      </div>
      <h2 class="font-serif text-2xl font-bold text-[#1F2A1F]">Access Denied</h2>
      <p class="text-sm text-[#5D6858] leading-relaxed">
        ${escapeAdminHtml(reason || "Your current admin role does not have permission to open this section.")}
      </p>
      ${
        admin
          ? `<div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F4F5EE] border border-[#1F2A1F]/10 text-xs text-[#1F2A1F]">
              Signed in as <strong>${escapeAdminHtml(admin.fullName)}</strong> (${escapeAdminHtml(formatRoleLabel(admin.role))})
            </div>`
          : ""
      }
      <div class="pt-3">
        <button type="button" id="admin-access-denied-back"
          class="px-5 py-2.5 rounded-xl bg-[#4A5A2B] hover:bg-[#3a4722] text-white text-xs sm:text-sm font-semibold cursor-pointer">
          Back to Admin Overview
        </button>
      </div>
    </div>
  `;

  container.querySelector("#admin-access-denied-back")?.addEventListener("click", onReturnOverview);
}
