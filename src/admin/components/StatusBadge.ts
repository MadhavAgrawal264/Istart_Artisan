/**
 * Reusable StatusBadge Component
 */

import type { AdminRole, AuditActionType, EntityStatus } from "../types/index.ts";
import { escapeAdminHtml } from "./Toast.ts";

export function renderStatusBadge(status: EntityStatus): string {
  const styles: Record<EntityStatus, string> = {
    Verified: "bg-[#E9EFE0] text-[#4A5A2B] border-[#CEDBB3]",
    Pending: "bg-[#FBF3E4] text-[#7D5817] border-[#E7C98F]",
    Rejected: "bg-[#FCEBE6] text-[#9B4229] border-[#EAB8A9]",
    Suspended: "bg-[#F1EFEA] text-[#5D6858] border-[#D4D2C9]",
  };
  const cls = styles[status] || styles.Pending;
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cls}">${escapeAdminHtml(status)}</span>`;
}

export function renderRoleBadge(role: AdminRole): string {
  const styles: Record<AdminRole, { label: string; cls: string }> = {
    super_admin: {
      label: "Super Admin",
      cls: "bg-[#1F2A1F] text-[#FAFAF5] border-[#1F2A1F]",
    },
    verification_officer: {
      label: "Verification Officer",
      cls: "bg-[#E9EFE0] text-[#4A5A2B] border-[#CEDBB3]",
    },
    support: {
      label: "Support · Read-Only",
      cls: "bg-[#F4F5EE] text-[#5D6858] border-[#1F2A1F]/15",
    },
  };
  const cfg = styles[role];
  return `<span class="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold border ${cfg.cls}">${escapeAdminHtml(cfg.label)}</span>`;
}

export function renderAuditActionBadge(action: AuditActionType): string {
  const map: Record<AuditActionType, string> = {
    LOGIN: "bg-[#F4F5EE] text-[#4A5A2B] border-[#CEDBB3]",
    LOGOUT: "bg-[#F4F5EE] text-[#5D6858] border-[#1F2A1F]/15",
    APPROVE: "bg-[#E9EFE0] text-[#4A5A2B] border-[#9FAD61]",
    REJECT: "bg-[#FCEBE6] text-[#9B4229] border-[#EAB8A9]",
    SUSPEND: "bg-[#FBF3E4] text-[#7D5817] border-[#E7C98F]",
    REACTIVATE: "bg-[#E9EFE0] text-[#4A5A2B] border-[#CEDBB3]",
    DELETE: "bg-[#1F2A1F] text-[#FAFAF5] border-[#1F2A1F]",
  };
  const cls = map[action] || map.LOGIN;
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${cls}">${escapeAdminHtml(action)}</span>`;
}
