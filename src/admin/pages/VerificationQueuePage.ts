/**
 * ARTISAN ADMIN PORTAL — Verification Queue Page (/admin/verification)
 */

import { ENTITY_MODULE_CONFIGS } from "../mock/data.ts";
import type { AdminEntityRecord, AdminUser, EntityType } from "../types/index.ts";
import { canApproveOrReject } from "../services/authService.ts";
import { dataService } from "../services/dataService.ts";
import { renderStatusBadge } from "../components/StatusBadge.ts";
import { renderSkeletonTable, renderEmptyState } from "../components/Skeleton.ts";
import { openAdminConfirmDialog } from "../components/ConfirmDialog.ts";
import { escapeAdminHtml, showAdminToast } from "../components/Toast.ts";

export interface VerificationQueueDeps {
  admin: AdminUser | null;
  onInspectEntity: (entity: AdminEntityRecord, refreshQueue: () => Promise<void>) => void;
}

export async function renderVerificationQueuePage(
  container: HTMLElement,
  deps: VerificationQueueDeps
): Promise<void> {
  let typeFilter: EntityType | "all" = "all";
  let pendingRows: AdminEntityRecord[] = [];
  const allowReview = canApproveOrReject(deps.admin);

  async function refreshQueue(): Promise<void> {
    const listHost = container.querySelector("#admin-verification-list-host") as HTMLElement | null;
    if (listHost) listHost.innerHTML = renderSkeletonTable(5);

    try {
      pendingRows = await dataService.getAllPendingEntities(typeFilter);
      if (!listHost) return;

      if (pendingRows.length === 0) {
        listHost.innerHTML = renderEmptyState({
          title: "No pending approvals",
          description: "Every submitted registration for the selected filter has been reviewed.",
          actionLabel: typeFilter !== "all" ? "Show All Pending Types" : "",
          actionAttr: typeFilter !== "all" ? 'data-vq-reset="true"' : "",
        });
        listHost.querySelector("[data-vq-reset]")?.addEventListener("click", () => {
          typeFilter = "all";
          renderShell();
        });
        return;
      }

      listHost.innerHTML = `
        <div class="space-y-3">
          ${pendingRows
            .map((item) => {
              const cfg = ENTITY_MODULE_CONFIGS[item.type];
              return `
              <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs">
                <div class="space-y-1 min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="px-2 py-0.5 rounded-md bg-[#F4F5EE] border border-[#1F2A1F]/10 text-[11px] font-bold text-[#4A5A2B]">${escapeAdminHtml(cfg.singularLabel)}</span>
                    <span class="text-xs font-mono text-[#5D6858]">${escapeAdminHtml(item.id)}</span>
                    ${renderStatusBadge(item.status)}
                  </div>
                  <h3 class="font-serif text-base sm:text-lg font-bold text-[#1F2A1F] truncate">${escapeAdminHtml(item.name)}</h3>
                  <div class="text-xs text-[#5D6858]">
                    ${escapeAdminHtml(item.district)} · ${escapeAdminHtml(item.block)}
                    ${item.craft ? ` · Craft: <strong class="text-[#1F2A1F]">${escapeAdminHtml(item.craft)}</strong>` : ""}
                    · Submitted ${escapeAdminHtml(item.registeredOn)}
                  </div>
                </div>
                <div class="flex flex-wrap items-center gap-2 flex-shrink-0">
                  <button type="button" data-vq-inspect="${escapeAdminHtml(item.id)}"
                    class="px-3.5 py-2 rounded-xl border border-[#1F2A1F]/15 bg-[#FAFAF5] hover:bg-[#E9EFE0] text-xs font-semibold text-[#1F2A1F] cursor-pointer">
                    Inspect Docs
                  </button>
                  ${
                    allowReview
                      ? `
                    <button type="button" data-vq-approve="${escapeAdminHtml(item.id)}"
                      class="px-4 py-2 rounded-xl bg-[#4A5A2B] hover:bg-[#3a4722] text-white text-xs font-semibold cursor-pointer">
                      Quick Approve
                    </button>
                    <button type="button" data-vq-reject="${escapeAdminHtml(item.id)}"
                      class="px-4 py-2 rounded-xl bg-[#FCEBE6] hover:bg-[#f7d8ce] border border-[#EAB8A9] text-[#9B4229] text-xs font-semibold cursor-pointer">
                      Reject
                    </button>`
                      : `<span class="text-xs text-[#5D6858] px-2">Read-only role</span>`
                  }
                </div>
              </div>`;
            })
            .join("")}
        </div>
      `;

      listHost.querySelectorAll<HTMLButtonElement>("[data-vq-inspect]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = pendingRows.find((r) => r.id === btn.dataset.vqInspect);
          if (item) deps.onInspectEntity(item, refreshQueue);
        });
      });

      listHost.querySelectorAll<HTMLButtonElement>("[data-vq-approve]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = pendingRows.find((r) => r.id === btn.dataset.vqApprove);
          if (!item) return;
          openAdminConfirmDialog({
            title: "Approve Pending Registration",
            message: `Verify and approve ${item.name} (${item.id})?`,
            confirmLabel: "Confirm Approve",
            tone: "sage",
            onConfirm: async () => {
              await dataService.updateStatus(item.id, "Verified", "Approved from verification queue", deps.admin);
              showAdminToast(`${item.name} verified.`, "success");
              await refreshQueue();
            },
          });
        });
      });

      listHost.querySelectorAll<HTMLButtonElement>("[data-vq-reject]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = pendingRows.find((r) => r.id === btn.dataset.vqReject);
          if (!item) return;
          openAdminConfirmDialog({
            title: "Reject with Remarks",
            message: `Enter mandatory remarks explaining why ${item.name} (${item.id}) is rejected:`,
            confirmLabel: "Reject Registration",
            tone: "danger",
            requireRemarks: true,
            remarksPlaceholder: "e.g. Verification photo blurry or invalid cluster code",
            onConfirm: async (remarks) => {
              await dataService.updateStatus(item.id, "Rejected", remarks, deps.admin);
              showAdminToast(`${item.name} rejected.`, "warning");
              await refreshQueue();
            },
          });
        });
      });
    } catch (err: unknown) {
      if (listHost) {
        listHost.innerHTML = renderEmptyState({
          title: "Could not load verification queue",
          description: err instanceof Error ? err.message : "Failed to fetch pending records.",
        });
      }
    }
  }

  function renderShell(): void {
    const filterButtons: Array<{ key: EntityType | "all"; label: string }> = [
      { key: "all", label: "All Types" },
      { key: "artisan", label: "Artisans" },
      { key: "shg", label: "SHGs" },
      { key: "csc", label: "CSCs" },
      { key: "gram_panchayat", label: "Gram Panchayats" },
      { key: "ngo", label: "NGOs" },
      { key: "handicraft_office", label: "Handicraft Offices" },
    ];

    container.innerHTML = `
      <div class="space-y-5">
        <div>
          <h2 class="font-serif text-2xl font-bold text-[#1F2A1F]">Verification Queue</h2>
          <p class="text-xs sm:text-sm text-[#5D6858]">Review Pending registrations across all 6 Rajasthan entity types.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          ${filterButtons
            .map(
              (f) => `
            <button type="button" data-vq-filter="${f.key}"
              class="px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                typeFilter === f.key
                  ? "bg-[#1F2A1F] text-[#FAFAF5]"
                  : "bg-white hover:bg-[#E9EFE0] text-[#5D6858] border border-[#1F2A1F]/10"
              }">${f.label}</button>`
            )
            .join("")}
        </div>
        <div id="admin-verification-list-host">${renderSkeletonTable(5)}</div>
      </div>
    `;

    container.querySelectorAll<HTMLButtonElement>("[data-vq-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        typeFilter = (btn.dataset.vqFilter as EntityType | "all") || "all";
        renderShell();
      });
    });

    void refreshQueue();
  }

  renderShell();
}
