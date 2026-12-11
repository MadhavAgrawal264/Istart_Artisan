/**
 * Reusable DataTable Component (Config-driven columns, sorting, pagination, RBAC row actions)
 */

import type { AdminEntityRecord, AdminUser, EntityColumnConfig } from "../types/index.ts";
import { canApproveOrReject, canDeleteEntity, canSuspendOrReactivate } from "../services/authService.ts";
import { renderStatusBadge } from "./StatusBadge.ts";
import { renderEmptyState } from "./EmptyState.ts";
import { escapeAdminHtml } from "./Toast.ts";

export interface DataTableProps {
  columns: EntityColumnConfig[];
  rows: AdminEntityRecord[];
  page: number;
  pageSize: number;
  sortBy: string;
  sortDir: "asc" | "desc";
  admin: AdminUser | null;
}

export function renderDataTable({
  columns,
  rows,
  page,
  pageSize,
  sortBy,
  sortDir,
  admin,
}: DataTableProps): string {
  if (rows.length === 0) {
    return renderEmptyState({
      title: "No matching records",
      description: "Try clearing the search query or adjusting the district and status filters.",
      actionLabel: "Reset Filters",
      actionAttr: 'data-admin-reset-filters="true"',
    });
  }

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  const pageRows = rows.slice(start, start + pageSize);

  const allowReview = canApproveOrReject(admin);
  const allowSuspend = canSuspendOrReactivate(admin);
  const allowDelete = canDeleteEntity(admin);

  const thHtml = columns
    .map((col) => {
      const arrow =
        col.sortable && sortBy === col.key
          ? sortDir === "asc"
            ? " ↑"
            : " ↓"
          : col.sortable
            ? " ⇅"
            : "";
      return `
        <th class="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-[#5D6858] whitespace-nowrap">
          ${
            col.sortable
              ? `<button type="button" data-sort-col="${escapeAdminHtml(col.key)}" class="hover:text-[#1F2A1F] cursor-pointer">${escapeAdminHtml(col.label)}${arrow}</button>`
              : escapeAdminHtml(col.label)
          }
        </th>
      `;
    })
    .join("");

  const bodyHtml = pageRows
    .map((row) => {
      const cells = columns
        .map((col) => {
          if (col.key === "status") {
            return `<td class="px-4 py-3.5 whitespace-nowrap">${renderStatusBadge(row.status)}</td>`;
          }
          const raw = col.render ? col.render(row) : String((row as unknown as Record<string, unknown>)[col.key] ?? "—");
          if (col.key === "name") {
            return `
              <td class="px-4 py-3.5">
                <button type="button" data-row-view="${escapeAdminHtml(row.id)}" class="text-left font-semibold text-sm text-[#1F2A1F] hover:text-[#4A5A2B] cursor-pointer">
                  ${escapeAdminHtml(raw)}
                </button>
                <div class="text-[11px] text-[#5D6858]">${escapeAdminHtml(row.id)} · ${escapeAdminHtml(row.contact)}</div>
              </td>
            `;
          }
          return `<td class="px-4 py-3.5 text-xs sm:text-sm text-[#1F2A1F]">${escapeAdminHtml(raw)}</td>`;
        })
        .join("");

      const actionBtns: string[] = [
        `<button type="button" data-row-view="${escapeAdminHtml(row.id)}" class="px-2.5 py-1.5 rounded-lg bg-[#F4F5EE] hover:bg-[#E9EFE0] text-[#1F2A1F] text-xs font-semibold cursor-pointer">Details</button>`,
      ];

      if (allowReview && row.status !== "Verified") {
        actionBtns.push(
          `<button type="button" data-row-action="approve" data-row-id="${escapeAdminHtml(row.id)}" class="px-2.5 py-1.5 rounded-lg bg-[#E9EFE0] hover:bg-[#d8e3c7] text-[#4A5A2B] text-xs font-semibold cursor-pointer">Approve</button>`
        );
      }
      if (allowReview && row.status !== "Rejected") {
        actionBtns.push(
          `<button type="button" data-row-action="reject" data-row-id="${escapeAdminHtml(row.id)}" class="px-2.5 py-1.5 rounded-lg bg-[#FCEBE6] hover:bg-[#f7d8ce] text-[#9B4229] text-xs font-semibold cursor-pointer">Reject</button>`
        );
      }
      if (allowSuspend && row.status === "Verified") {
        actionBtns.push(
          `<button type="button" data-row-action="suspend" data-row-id="${escapeAdminHtml(row.id)}" class="px-2.5 py-1.5 rounded-lg bg-[#FBF3E4] hover:bg-[#f5e5c7] text-[#7D5817] text-xs font-semibold cursor-pointer">Suspend</button>`
        );
      }
      if (allowSuspend && row.status === "Suspended") {
        actionBtns.push(
          `<button type="button" data-row-action="reactivate" data-row-id="${escapeAdminHtml(row.id)}" class="px-2.5 py-1.5 rounded-lg bg-[#E9EFE0] hover:bg-[#d8e3c7] text-[#4A5A2B] text-xs font-semibold cursor-pointer">Reactivate</button>`
        );
      }
      if (allowDelete) {
        actionBtns.push(
          `<button type="button" data-row-action="delete" data-row-id="${escapeAdminHtml(row.id)}" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#FCEBE6] border border-[#1F2A1F]/15 text-[#9B4229] text-xs font-semibold cursor-pointer">Delete</button>`
        );
      }

      return `
        <tr class="hover:bg-[#FAFAF5]/90 transition-colors">
          ${cells}
          <td class="px-4 py-3.5 text-right whitespace-nowrap">
            <div class="inline-flex flex-wrap items-center justify-end gap-1.5">
              ${actionBtns.join("")}
            </div>
          </td>
        </tr>
      `;
    })
    .join("");

  return `
    <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 overflow-hidden shadow-xs">
      <div class="overflow-x-auto">
        <table class="w-full border-collapse">
          <thead class="bg-[#F4F5EE] border-b border-[#1F2A1F]/10">
            <tr>
              ${thHtml}
              <th class="px-4 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-[#5D6858]">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-[#1F2A1F]/8">
            ${bodyHtml}
          </tbody>
        </table>
      </div>
      <div class="px-4 py-3 border-t border-[#1F2A1F]/10 bg-[#FAFAF5] flex flex-wrap items-center justify-between gap-3 text-xs text-[#5D6858]">
        <div>Showing <strong class="text-[#1F2A1F]">${start + 1}–${Math.min(start + pageSize, rows.length)}</strong> of <strong class="text-[#1F2A1F]">${rows.length}</strong></div>
        <div class="flex items-center gap-2">
          <button type="button" data-page-nav="prev" ${safePage <= 1 ? "disabled" : ""}
            class="px-3 py-1.5 rounded-lg border border-[#1F2A1F]/15 bg-white text-[#1F2A1F] font-semibold disabled:opacity-40 cursor-pointer">Previous</button>
          <span class="font-medium text-[#1F2A1F]">Page ${safePage} / ${totalPages}</span>
          <button type="button" data-page-nav="next" ${safePage >= totalPages ? "disabled" : ""}
            class="px-3 py-1.5 rounded-lg border border-[#1F2A1F]/15 bg-white text-[#1F2A1F] font-semibold disabled:opacity-40 cursor-pointer">Next</button>
        </div>
      </div>
    </div>
  `;
}
