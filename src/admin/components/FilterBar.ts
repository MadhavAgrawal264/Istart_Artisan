/**
 * Reusable FilterBar Component (Search, District, Status, Sort, CSV Export)
 */

import { RAJASTHAN_DISTRICTS } from "../mock/data.ts";
import type { EntityStatus } from "../types/index.ts";
import { escapeAdminHtml } from "./Toast.ts";

export interface FilterBarProps {
  search: string;
  district: string;
  status: EntityStatus | "All";
  searchPlaceholder?: string;
  showExport?: boolean;
}

export function renderFilterBar({
  search,
  district,
  status,
  searchPlaceholder = "Search by ID, name, block, or craft...",
  showExport = true,
}: FilterBarProps): string {
  const districtOptions = ["All", ...RAJASTHAN_DISTRICTS]
    .map(
      (d) =>
        `<option value="${escapeAdminHtml(d)}" ${district === d ? "selected" : ""}>${
          d === "All" ? "All Districts" : escapeAdminHtml(d)
        }</option>`
    )
    .join("");

  const statusOptions = (["All", "Verified", "Pending", "Rejected", "Suspended"] as const)
    .map(
      (s) =>
        `<option value="${s}" ${status === s ? "selected" : ""}>${
          s === "All" ? "All Statuses" : s
        }</option>`
    )
    .join("");

  return `
    <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div class="flex flex-col sm:flex-row flex-1 items-stretch sm:items-center gap-2.5">
        <div class="relative flex-1 min-w-0">
          <input id="admin-filter-search" type="search" value="${escapeAdminHtml(search)}"
            placeholder="${escapeAdminHtml(searchPlaceholder)}"
            class="w-full pl-9 pr-3 py-2 rounded-xl border border-[#1F2A1F]/15 bg-[#FAFAF5] text-sm text-[#1F2A1F]" />
          <svg class="w-4 h-4 text-[#5D6858] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
        </div>
        <select id="admin-filter-district" aria-label="Filter by district"
          class="px-3 py-2 rounded-xl border border-[#1F2A1F]/15 bg-[#FAFAF5] text-xs sm:text-sm text-[#1F2A1F]">
          ${districtOptions}
        </select>
        <select id="admin-filter-status" aria-label="Filter by status"
          class="px-3 py-2 rounded-xl border border-[#1F2A1F]/15 bg-[#FAFAF5] text-xs sm:text-sm text-[#1F2A1F]">
          ${statusOptions}
        </select>
      </div>
      <div class="flex items-center gap-2 justify-end">
        <button type="button" id="admin-filter-reset"
          class="px-3 py-2 rounded-xl border border-[#1F2A1F]/12 bg-white hover:bg-[#F4F5EE] text-xs font-semibold text-[#5D6858] cursor-pointer">
          Reset
        </button>
        ${
          showExport
            ? `<button type="button" id="admin-export-csv"
                class="px-3.5 py-2 rounded-xl bg-[#E9EFE0] hover:bg-[#dce7cc] border border-[#CEDBB3] text-xs font-semibold text-[#4A5A2B] cursor-pointer">
                Export CSV
              </button>`
            : ""
        }
      </div>
    </div>
  `;
}
