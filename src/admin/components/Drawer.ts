/**
 * Reusable Side Drawer Component for Entity Profile, Documents, Linked Entities & Timeline
 */

import type { AdminEntityRecord, AdminUser } from "../types/index.ts";
import { ENTITY_MODULE_CONFIGS } from "../mock/data.ts";
import { canApproveOrReject, canDeleteEntity, canSuspendOrReactivate } from "../services/authService.ts";
import { renderStatusBadge } from "./StatusBadge.ts";
import { escapeAdminHtml } from "./Toast.ts";

export interface DrawerHandlers {
  onSelectLinkedEntity: (entityId: string) => void;
  onAction: (action: "approve" | "reject" | "suspend" | "reactivate" | "delete", entity: AdminEntityRecord) => void;
}

export function closeAdminDrawer(): void {
  document.getElementById("admin-entity-drawer")?.remove();
}

export function openAdminEntityDrawer(
  entity: AdminEntityRecord,
  admin: AdminUser | null,
  handlers: DrawerHandlers
): void {
  if (typeof document === "undefined") return;
  closeAdminDrawer();

  const cfg = ENTITY_MODULE_CONFIGS[entity.type];
  const allowReview = canApproveOrReject(admin);
  const allowSuspend = canSuspendOrReactivate(admin);
  const allowDelete = canDeleteEntity(admin);

  const root = document.createElement("div");
  root.id = "admin-entity-drawer";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.className = "fixed inset-0 z-[80] flex justify-end bg-[#1F2A1F]/40 backdrop-blur-xs";

  const specificHtml = cfg.specificFields
    .map((f) => {
      const val = entity[f.key];
      return `
        <div class="p-3 rounded-xl bg-[#FAFAF5] border border-[#1F2A1F]/10">
          <div class="text-[11px] font-medium text-[#5D6858]">${escapeAdminHtml(f.label)}</div>
          <div class="text-sm font-semibold text-[#1F2A1F] mt-0.5">${escapeAdminHtml(val ?? "—")}</div>
        </div>
      `;
    })
    .join("");

  const docsHtml = entity.documents
    .map(
      (doc) => `
      <div class="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAFAF5] border border-[#1F2A1F]/10">
        <div>
          <div class="text-xs font-semibold text-[#1F2A1F]">${escapeAdminHtml(doc.title)}</div>
          <div class="text-[11px] text-[#5D6858]">Ref: ${escapeAdminHtml(doc.documentCode)} · ${escapeAdminHtml(doc.uploadedOn)}</div>
        </div>
        <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold ${
          doc.verified ? "bg-[#E9EFE0] text-[#4A5A2B]" : "bg-[#FBF3E4] text-[#7D5817]"
        }">${doc.verified ? "Verified" : "Pending Check"}</span>
      </div>
    `
    )
    .join("");

  const linkedHtml =
    entity.linkedEntities.length > 0
      ? entity.linkedEntities
          .map(
            (ref) => `
          <button type="button" data-linked-id="${escapeAdminHtml(ref.id)}"
            class="text-left w-full flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white hover:bg-[#E9EFE0]/60 border border-[#1F2A1F]/10 transition-colors cursor-pointer">
            <div class="min-w-0">
              <div class="text-xs font-semibold text-[#1F2A1F] truncate">${escapeAdminHtml(ref.name)}</div>
              <div class="text-[11px] text-[#5D6858]">${escapeAdminHtml(ref.relation)} · ${escapeAdminHtml(ref.id)}</div>
            </div>
            <span class="text-xs font-semibold text-[#4A5A2B] flex-shrink-0">Inspect →</span>
          </button>
        `
          )
          .join("")
      : `<div class="text-xs text-[#5D6858]">No linked ecosystem entities recorded.</div>`;

  const timelineHtml = entity.timeline
    .map(
      (t) => `
      <div class="relative pl-5 pb-3 border-l border-[#1F2A1F]/15 last:pb-0">
        <span class="absolute -left-[5px] top-1 w-2.5 h-2.5 rounded-full bg-[#B5C27A] border border-white"></span>
        <div class="text-xs font-semibold text-[#1F2A1F]">${escapeAdminHtml(t.action)}</div>
        <div class="text-[11px] text-[#5D6858]">By ${escapeAdminHtml(t.actor)} · ${escapeAdminHtml(t.timestamp.slice(0, 16).replace("T", " "))}</div>
        ${t.note ? `<div class="text-xs text-[#1F2A1F]/80 mt-0.5 italic">"${escapeAdminHtml(t.note)}"</div>` : ""}
      </div>
    `
    )
    .join("");

  root.innerHTML = `
    <div class="bg-white w-full max-w-lg h-full shadow-2xl border-l border-[#1F2A1F]/12 flex flex-col">
      <div class="px-6 py-4 border-b border-[#1F2A1F]/10 flex items-center justify-between gap-3 bg-[#FAFAF5]">
        <div class="min-w-0">
          <div class="text-[11px] font-semibold uppercase tracking-wider text-[#4A5A2B]">${escapeAdminHtml(cfg.singularLabel)} · ${escapeAdminHtml(entity.id)}</div>
          <h3 class="font-serif text-xl font-bold text-[#1F2A1F] truncate">${escapeAdminHtml(entity.name)}</h3>
        </div>
        <button type="button" id="admin-drawer-close" aria-label="Close drawer"
          class="w-9 h-9 rounded-xl bg-white border border-[#1F2A1F]/15 hover:bg-[#E9EFE0] text-[#1F2A1F] font-bold cursor-pointer">✕</button>
      </div>

      <div class="flex-1 overflow-y-auto p-6 space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          ${renderStatusBadge(entity.status)}
          <span class="text-xs text-[#5D6858]">Registered on <strong class="text-[#1F2A1F]">${escapeAdminHtml(entity.registeredOn)}</strong></span>
        </div>

        ${
          entity.remarks
            ? `<div class="p-3 rounded-xl bg-[#FBF3E4] border border-[#E7C98F] text-xs text-[#1F2A1F]">
                <strong>Latest Remarks:</strong> ${escapeAdminHtml(entity.remarks)}
              </div>`
            : ""
        }

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="p-3 rounded-xl bg-[#FAFAF5] border border-[#1F2A1F]/10">
            <div class="text-[11px] font-medium text-[#5D6858]">District & Block</div>
            <div class="text-sm font-semibold text-[#1F2A1F] mt-0.5">${escapeAdminHtml(entity.district)} · ${escapeAdminHtml(entity.block)}</div>
          </div>
          <div class="p-3 rounded-xl bg-[#FAFAF5] border border-[#1F2A1F]/10">
            <div class="text-[11px] font-medium text-[#5D6858]">Contact & Email</div>
            <div class="text-xs font-semibold text-[#1F2A1F] mt-0.5">${escapeAdminHtml(entity.contact)}</div>
            <div class="text-[11px] text-[#5D6858] truncate">${escapeAdminHtml(entity.email)}</div>
          </div>
          ${specificHtml}
        </div>

        <div class="space-y-2.5">
          <h4 class="text-xs font-bold uppercase tracking-wider text-[#5D6858]">Verification Documents</h4>
          <div class="space-y-2">${docsHtml}</div>
        </div>

        <div class="space-y-2.5">
          <h4 class="text-xs font-bold uppercase tracking-wider text-[#5D6858]">Linked Ecosystem Entities</h4>
          <div class="space-y-2">${linkedHtml}</div>
        </div>

        <div class="space-y-2.5">
          <h4 class="text-xs font-bold uppercase tracking-wider text-[#5D6858]">Activity Timeline</h4>
          <div class="pt-1">${timelineHtml}</div>
        </div>
      </div>

      <div class="px-6 py-4 border-t border-[#1F2A1F]/10 bg-[#FAFAF5] flex flex-wrap items-center justify-between gap-2">
        <div class="flex flex-wrap gap-2">
          ${
            allowReview && entity.status !== "Verified"
              ? `<button type="button" data-drawer-action="approve" class="px-3.5 py-2 rounded-xl bg-[#4A5A2B] hover:bg-[#3b4822] text-white text-xs font-semibold cursor-pointer">Approve</button>`
              : ""
          }
          ${
            allowReview && entity.status !== "Rejected"
              ? `<button type="button" data-drawer-action="reject" class="px-3.5 py-2 rounded-xl bg-[#FCEBE6] hover:bg-[#f7dcd4] text-[#9B4229] border border-[#EAB8A9] text-xs font-semibold cursor-pointer">Reject</button>`
              : ""
          }
          ${
            allowSuspend && entity.status === "Verified"
              ? `<button type="button" data-drawer-action="suspend" class="px-3.5 py-2 rounded-xl bg-[#FBF3E4] hover:bg-[#f5e6c8] text-[#7D5817] border border-[#E7C98F] text-xs font-semibold cursor-pointer">Suspend</button>`
              : ""
          }
          ${
            allowSuspend && entity.status === "Suspended"
              ? `<button type="button" data-drawer-action="reactivate" class="px-3.5 py-2 rounded-xl bg-[#E9EFE0] hover:bg-[#dce7cc] text-[#4A5A2B] text-xs font-semibold cursor-pointer">Reactivate</button>`
              : ""
          }
        </div>
        ${
          allowDelete
            ? `<button type="button" data-drawer-action="delete" class="px-3.5 py-2 rounded-xl bg-[#C86D51] hover:bg-[#b1593e] text-white text-xs font-semibold cursor-pointer">Delete</button>`
            : `<span class="text-[11px] text-[#5D6858]">${admin?.role === "support" ? "Read-only role" : "Delete: Super Admin only"}</span>`
        }
      </div>
    </div>
  `;

  document.body.appendChild(root);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      document.removeEventListener("keydown", onKeyDown);
      closeAdminDrawer();
    }
  };
  document.addEventListener("keydown", onKeyDown);

  root.querySelector("#admin-drawer-close")?.addEventListener("click", () => {
    document.removeEventListener("keydown", onKeyDown);
    closeAdminDrawer();
  });
  root.addEventListener("click", (e) => {
    if (e.target === root) {
      document.removeEventListener("keydown", onKeyDown);
      closeAdminDrawer();
    }
  });

  root.querySelectorAll<HTMLButtonElement>("[data-linked-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.dataset.linkedId;
      if (targetId) handlers.onSelectLinkedEntity(targetId);
    });
  });

  root.querySelectorAll<HTMLButtonElement>("[data-drawer-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const act = btn.dataset.drawerAction as "approve" | "reject" | "suspend" | "reactivate" | "delete";
      if (act) handlers.onAction(act, entity);
    });
  });
}
