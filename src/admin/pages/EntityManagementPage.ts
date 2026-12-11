/**
 * ARTISAN ADMIN PORTAL — Config-Driven Entity Management Module
 * One unified module driving all 6 entity types (Artisans, SHGs, CSCs, GPs, NGOs, Handicraft Offices).
 */

import { ENTITY_MODULE_CONFIGS } from "../mock/data.ts";
import type {
  AdminEntityRecord,
  AdminUser,
  EntityStatus,
  EntityType,
} from "../types/index.ts";
import { dataService } from "../services/dataService.ts";
import { renderFilterBar } from "../components/FilterBar.ts";
import { renderDataTable } from "../components/DataTable.ts";
import { renderSkeletonTable, renderEmptyState } from "../components/Skeleton.ts";
import { openAdminConfirmDialog } from "../components/ConfirmDialog.ts";
import { escapeAdminHtml, showAdminToast } from "../components/Toast.ts";

export interface EntityPageDeps {
  admin: AdminUser | null;
  initialType: EntityType;
  onChangeType: (type: EntityType) => void;
  onInspectEntity: (entity: AdminEntityRecord, refreshList: () => Promise<void>) => void;
}

const ALL_TYPES: EntityType[] = [
  "artisan",
  "shg",
  "csc",
  "gram_panchayat",
  "ngo",
  "handicraft_office",
];

function downloadCsv(type: EntityType, rows: AdminEntityRecord[]): void {
  const headers = ["ID", "Type", "Name", "District", "Block", "Contact", "Email", "Status", "RegisteredOn"];
  const csvRows = [
    headers.join(","),
    ...rows.map((r) =>
      [r.id, r.type, r.name, r.district, r.block, r.contact, r.email, r.status, r.registeredOn]
        .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
        .join(",")
    ),
  ];
  const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `artisan-${type}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function renderEntityManagementPage(
  container: HTMLElement,
  deps: EntityPageDeps
): Promise<void> {
  const uiState = {
    type: deps.initialType,
    search: "",
    district: "All",
    status: "All" as EntityStatus | "All",
    sortBy: "registeredOn" as "registeredOn" | "name" | "district" | "status",
    sortDir: "desc" as "asc" | "desc",
    page: 1,
    pageSize: 10,
    rows: [] as AdminEntityRecord[],
  };

  async function refreshTable(): Promise<void> {
    const tableHost = container.querySelector("#admin-entity-table-host") as HTMLElement | null;
    if (tableHost) tableHost.innerHTML = renderSkeletonTable(6);

    try {
      const cfg = ENTITY_MODULE_CONFIGS[uiState.type];
      uiState.rows = await dataService.getEntities(uiState.type, {
        search: uiState.search,
        district: uiState.district,
        status: uiState.status,
        sortBy: uiState.sortBy,
        sortDir: uiState.sortDir,
      });

      if (!tableHost) return;
      tableHost.innerHTML = renderDataTable({
        columns: cfg.columns,
        rows: uiState.rows,
        page: uiState.page,
        pageSize: uiState.pageSize,
        sortBy: uiState.sortBy,
        sortDir: uiState.sortDir,
        admin: deps.admin,
      });
      bindTableEvents();
    } catch (err: unknown) {
      if (tableHost) {
        tableHost.innerHTML = renderEmptyState({
          title: "Could not load records",
          description: err instanceof Error ? err.message : "Failed to load entities.",
        });
      }
    }
  }

  function handleEntityAction(
    action: "approve" | "reject" | "suspend" | "reactivate" | "delete",
    target: AdminEntityRecord
  ): void {
    if (action === "approve") {
      openAdminConfirmDialog({
        title: "Approve Registration",
        message: `Approve ${target.name} (${target.id}) and mark as Verified?`,
        confirmLabel: "Approve & Verify",
        tone: "sage",
        onConfirm: async () => {
          await dataService.updateStatus(target.id, "Verified", "Verified via entity management", deps.admin);
          showAdminToast(`${target.name} approved.`, "success");
          await refreshTable();
        },
      });
      return;
    }
    if (action === "reject") {
      openAdminConfirmDialog({
        title: "Reject Registration",
        message: `Provide clear rejection remarks for ${target.name} (${target.id}):`,
        confirmLabel: "Reject Record",
        tone: "danger",
        requireRemarks: true,
        remarksPlaceholder: "e.g. Missing cluster endorsement or unclear documents",
        onConfirm: async (remarks) => {
          await dataService.updateStatus(target.id, "Rejected", remarks, deps.admin);
          showAdminToast(`${target.name} rejected.`, "warning");
          await refreshTable();
        },
      });
      return;
    }
    if (action === "suspend") {
      openAdminConfirmDialog({
        title: "Suspend Entity",
        message: `Temporarily suspend ${target.name} (${target.id})?`,
        confirmLabel: "Suspend",
        tone: "warning",
        requireRemarks: true,
        remarksPlaceholder: "Reason for temporary suspension",
        onConfirm: async (remarks) => {
          await dataService.updateStatus(target.id, "Suspended", remarks, deps.admin);
          showAdminToast(`${target.name} suspended.`, "warning");
          await refreshTable();
        },
      });
      return;
    }
    if (action === "reactivate") {
      openAdminConfirmDialog({
        title: "Reactivate Entity",
        message: `Restore ${target.name} (${target.id}) back to Verified status?`,
        confirmLabel: "Reactivate",
        tone: "sage",
        onConfirm: async () => {
          await dataService.updateStatus(target.id, "Verified", "Reactivated by admin", deps.admin);
          showAdminToast(`${target.name} reactivated.`, "success");
          await refreshTable();
        },
      });
      return;
    }
    if (action === "delete") {
      openAdminConfirmDialog({
        title: "Permanently Delete Record?",
        message: `This will remove ${target.name} (${target.id}) from the directory and log the deletion in the Audit Log.`,
        confirmLabel: "Delete Permanently",
        tone: "danger",
        onConfirm: async () => {
          await dataService.deleteEntity(target.id, deps.admin);
          showAdminToast(`${target.name} deleted.`, "info");
          await refreshTable();
        },
      });
    }
  }

  function bindTableEvents(): void {
    const tableHost = container.querySelector("#admin-entity-table-host");
    if (!tableHost) return;

    tableHost.querySelectorAll<HTMLButtonElement>("[data-sort-col]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const col = btn.dataset.sortCol as "registeredOn" | "name" | "district" | "status";
        if (!col) return;
        if (uiState.sortBy === col) {
          uiState.sortDir = uiState.sortDir === "asc" ? "desc" : "asc";
        } else {
          uiState.sortBy = col;
          uiState.sortDir = "asc";
        }
        void refreshTable();
      });
    });

    tableHost.querySelectorAll<HTMLButtonElement>("[data-page-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const totalPages = Math.max(1, Math.ceil(uiState.rows.length / uiState.pageSize));
        if (btn.dataset.pageNav === "prev" && uiState.page > 1) uiState.page -= 1;
        if (btn.dataset.pageNav === "next" && uiState.page < totalPages) uiState.page += 1;
        void refreshTable();
      });
    });

    tableHost.querySelectorAll<HTMLButtonElement>("[data-row-view]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.rowView;
        if (!id) return;
        const entity = await dataService.getEntityById(id);
        if (entity) deps.onInspectEntity(entity, refreshTable);
      });
    });

    tableHost.querySelectorAll<HTMLButtonElement>("[data-row-action]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.dataset.rowAction as "approve" | "reject" | "suspend" | "reactivate" | "delete";
        const id = btn.dataset.rowId;
        const target = uiState.rows.find((r) => r.id === id);
        if (action && target) handleEntityAction(action, target);
      });
    });

    tableHost.querySelector("[data-admin-reset-filters]")?.addEventListener("click", () => {
      uiState.search = "";
      uiState.district = "All";
      uiState.status = "All";
      uiState.page = 1;
      renderShellAndLoad();
    });
  }

  function renderShellAndLoad(): void {
    const cfg = ENTITY_MODULE_CONFIGS[uiState.type];
    const tabsHtml = ALL_TYPES.map((t) => {
      const c = ENTITY_MODULE_CONFIGS[t];
      const active = t === uiState.type;
      return `
        <button type="button" data-entity-tab="${t}"
          class="px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
            active
              ? "bg-[#1F2A1F] text-[#FAFAF5]"
              : "bg-white hover:bg-[#E9EFE0] text-[#5D6858] border border-[#1F2A1F]/10"
          }">
          ${escapeAdminHtml(c.pluralLabel)}
        </button>
      `;
    }).join("");

    container.innerHTML = `
      <div class="space-y-5">
        <div>
          <h2 class="font-serif text-2xl font-bold text-[#1F2A1F]">${escapeAdminHtml(cfg.pluralLabel)}</h2>
          <p class="text-xs sm:text-sm text-[#5D6858]">${escapeAdminHtml(cfg.subtitle)}</p>
        </div>

        <div class="flex flex-wrap gap-2" role="tablist" aria-label="Entity directories">
          ${tabsHtml}
        </div>

        ${renderFilterBar({
          search: uiState.search,
          district: uiState.district,
          status: uiState.status,
          showExport: true,
        })}

        <div id="admin-entity-table-host">${renderSkeletonTable(6)}</div>
      </div>
    `;

    container.querySelectorAll<HTMLButtonElement>("[data-entity-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextType = btn.dataset.entityTab as EntityType;
        if (!nextType || nextType === uiState.type) return;
        uiState.type = nextType;
        uiState.page = 1;
        deps.onChangeType(nextType);
        renderShellAndLoad();
      });
    });

    const searchInput = container.querySelector("#admin-filter-search") as HTMLInputElement | null;
    const distSelect = container.querySelector("#admin-filter-district") as HTMLSelectElement | null;
    const statusSelect = container.querySelector("#admin-filter-status") as HTMLSelectElement | null;

    let searchTimer: number | null = null;
    searchInput?.addEventListener("input", () => {
      uiState.search = searchInput.value;
      uiState.page = 1;
      if (searchTimer !== null) window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(() => void refreshTable(), 180);
    });

    distSelect?.addEventListener("change", () => {
      uiState.district = distSelect.value;
      uiState.page = 1;
      void refreshTable();
    });

    statusSelect?.addEventListener("change", () => {
      uiState.status = statusSelect.value as EntityStatus | "All";
      uiState.page = 1;
      void refreshTable();
    });

    container.querySelector("#admin-filter-reset")?.addEventListener("click", () => {
      uiState.search = "";
      uiState.district = "All";
      uiState.status = "All";
      uiState.page = 1;
      renderShellAndLoad();
    });

    container.querySelector("#admin-export-csv")?.addEventListener("click", () => {
      downloadCsv(uiState.type, uiState.rows);
      showAdminToast(`Exported ${uiState.rows.length} ${cfg.pluralLabel} to CSV.`, "success");
    });

    void refreshTable();
  }

  renderShellAndLoad();
}
