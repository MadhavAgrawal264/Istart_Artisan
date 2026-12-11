/**
 * ARTISAN ADMIN PORTAL — Audit Log Page (/admin/audit) [Super Admin Only]
 */

import type { AdminUser, AuditActionType } from "../types/index.ts";
import { DEMO_ADMIN_ACCOUNTS } from "../services/authService.ts";
import { dataService } from "../services/dataService.ts";
import { renderAuditActionBadge } from "../components/StatusBadge.ts";
import { renderSkeletonTable, renderEmptyState } from "../components/Skeleton.ts";
import { escapeAdminHtml } from "../components/Toast.ts";

export async function renderAuditLogPage(container: HTMLElement, admin: AdminUser | null): Promise<void> {
  let actionFilter: AuditActionType | "All" = "All";
  let adminFilter = "All";
  let search = "";

  async function refreshLogs(): Promise<void> {
    const host = container.querySelector("#admin-audit-table-host") as HTMLElement | null;
    if (host) host.innerHTML = renderSkeletonTable(6);

    try {
      const logs = await dataService.getAuditLogs(
        { action: actionFilter, adminId: adminFilter, search },
        admin
      );
      if (!host) return;

      if (logs.length === 0) {
        host.innerHTML = renderEmptyState({
          title: "No audit events found",
          description: "Adjust your action filter or search term to inspect logged admin operations.",
          actionLabel: "Reset Audit Filters",
          actionAttr: 'data-audit-reset="true"',
        });
        host.querySelector("[data-audit-reset]")?.addEventListener("click", () => {
          actionFilter = "All";
          adminFilter = "All";
          search = "";
          renderShell();
        });
        return;
      }

      host.innerHTML = `
        <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 overflow-hidden shadow-xs">
          <div class="overflow-x-auto">
            <table class="w-full border-collapse">
              <thead class="bg-[#F4F5EE] border-b border-[#1F2A1F]/10">
                <tr>
                  <th class="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#5D6858]">Timestamp</th>
                  <th class="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#5D6858]">Admin</th>
                  <th class="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#5D6858]">Action</th>
                  <th class="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#5D6858]">Target Entity</th>
                  <th class="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#5D6858]">Remarks</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-[#1F2A1F]/8">
                ${logs
                  .map(
                    (log) => `
                  <tr class="hover:bg-[#FAFAF5]">
                    <td class="px-4 py-3 text-xs font-mono text-[#5D6858] whitespace-nowrap">${escapeAdminHtml(log.timestamp.slice(0, 19).replace("T", " "))}</td>
                    <td class="px-4 py-3 text-xs text-[#1F2A1F]">
                      <strong>${escapeAdminHtml(log.adminName)}</strong>
                      <div class="text-[11px] text-[#5D6858]">${escapeAdminHtml(log.adminId)}</div>
                    </td>
                    <td class="px-4 py-3 whitespace-nowrap">${renderAuditActionBadge(log.action)}</td>
                    <td class="px-4 py-3 text-xs text-[#1F2A1F]">
                      <span class="font-semibold">${escapeAdminHtml(log.targetName)}</span>
                      <div class="text-[11px] text-[#5D6858]">${escapeAdminHtml(log.targetType)} · ${escapeAdminHtml(log.targetId)}</div>
                    </td>
                    <td class="px-4 py-3 text-xs text-[#5D6858]">${escapeAdminHtml(log.remarks || "—")}</td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } catch (err: unknown) {
      if (host) {
        host.innerHTML = renderEmptyState({
          title: "Unable to load audit log",
          description: err instanceof Error ? err.message : "Permission error.",
        });
      }
    }
  }

  function renderShell(): void {
    const actions: Array<AuditActionType | "All"> = [
      "All",
      "LOGIN",
      "APPROVE",
      "REJECT",
      "SUSPEND",
      "REACTIVATE",
      "DELETE",
    ];

    container.innerHTML = `
      <div class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-serif text-2xl font-bold text-[#1F2A1F]">Admin Audit Log</h2>
            <p class="text-xs sm:text-sm text-[#5D6858]">Immutable operational record of logins, approvals, rejections, suspensions, and deletions.</p>
          </div>
          <span class="px-3 py-1 rounded-full bg-[#1F2A1F] text-[#FAFAF5] text-xs font-semibold">Super Admin Only</span>
        </div>

        <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 p-4 flex flex-col sm:flex-row gap-2.5">
          <input id="admin-audit-search" type="search" value="${escapeAdminHtml(search)}"
            placeholder="Search by target, admin, or remarks..."
            class="flex-1 p-2.5 rounded-xl border border-[#1F2A1F]/15 bg-[#FAFAF5] text-sm text-[#1F2A1F]" />
          <select id="admin-audit-action" aria-label="Filter by audit action"
            class="p-2.5 rounded-xl border border-[#1F2A1F]/15 bg-[#FAFAF5] text-xs sm:text-sm text-[#1F2A1F]">
            ${actions
              .map((a) => `<option value="${a}" ${actionFilter === a ? "selected" : ""}>${a === "All" ? "All Actions" : a}</option>`)
              .join("")}
          </select>
          <select id="admin-audit-actor" aria-label="Filter by admin ID"
            class="p-2.5 rounded-xl border border-[#1F2A1F]/15 bg-[#FAFAF5] text-xs sm:text-sm text-[#1F2A1F]">
            <option value="All">All Admins</option>
            ${DEMO_ADMIN_ACCOUNTS.map(
              (a) => `<option value="${a.id}" ${adminFilter === a.id ? "selected" : ""}>${a.id} · ${a.fullName}</option>`
            ).join("")}
          </select>
        </div>

        <div id="admin-audit-table-host">${renderSkeletonTable(6)}</div>
      </div>
    `;

    const sInput = container.querySelector("#admin-audit-search") as HTMLInputElement | null;
    const actSel = container.querySelector("#admin-audit-action") as HTMLSelectElement | null;
    const actorSel = container.querySelector("#admin-audit-actor") as HTMLSelectElement | null;

    sInput?.addEventListener("input", () => {
      search = sInput.value;
      void refreshLogs();
    });
    actSel?.addEventListener("change", () => {
      actionFilter = actSel.value as AuditActionType | "All";
      void refreshLogs();
    });
    actorSel?.addEventListener("change", () => {
      adminFilter = actorSel.value;
      void refreshLogs();
    });

    void refreshLogs();
  }

  renderShell();
}
