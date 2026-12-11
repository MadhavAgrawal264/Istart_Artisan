/**
 * ARTISAN ADMIN PORTAL — Data Service (MOCK IMPLEMENTATION)
 * Simulates 300–500ms async latency with role enforcement on every sensitive call.
 *
 * TODO (Cloud Firestore Plug-in Point):
 * Swap internal store reads/writes with Cloud Firestore queries (`collection()`,
 * `where()`, `orderBy()`, `doc()`, `updateDoc()`, `deleteDoc()`, `addDoc()`),
 * keeping the exact public method signatures intact so pages/components do not change.
 */

import {
  INITIAL_AUDIT_LOGS,
  RAJASTHAN_CRAFTS,
  RAJASTHAN_DISTRICTS,
  createInitialMockEntities,
} from "../mock/data.ts";
import type {
  AdminEntityRecord,
  AdminStatsSummary,
  AdminUser,
  AuditActionType,
  AuditLogEntry,
  EntityFilterParams,
  EntityStatus,
  EntityType,
} from "../types/index.ts";
import {
  canApproveOrReject,
  canDeleteEntity,
  canSuspendOrReactivate,
  canViewAuditLog,
} from "./authService.ts";

const STORE_KEY = "artisan_admin_mock_data_v1";

interface StoreSnapshot {
  entities: AdminEntityRecord[];
  auditLogs: AuditLogEntry[];
}

function delay(minMs = 300, maxMs = 450): Promise<void> {
  const ms = minMs + Math.floor(Math.random() * (maxMs - minMs));
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function loadStore(): StoreSnapshot {
  try {
    const raw = window.sessionStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoreSnapshot;
      if (Array.isArray(parsed?.entities) && Array.isArray(parsed?.auditLogs)) {
        return parsed;
      }
    }
  } catch {
    // fallback to fresh seed
  }
  const initial: StoreSnapshot = {
    entities: createInitialMockEntities(),
    auditLogs: [...INITIAL_AUDIT_LOGS],
  };
  saveStore(initial);
  return initial;
}

function saveStore(snapshot: StoreSnapshot): void {
  try {
    window.sessionStorage.setItem(STORE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
}

let store: StoreSnapshot = loadStore();

function commitStore(): void {
  saveStore(store);
}

export const dataService = {
  /**
   * Lists entities of a specific type with search, district, status filters, and sorting.
   */
  async getEntities(type: EntityType, filters: EntityFilterParams = {}): Promise<AdminEntityRecord[]> {
    await delay();
    let list = store.entities.filter((e) => e.type === type);

    const search = String(filters.search || "").trim().toLowerCase();
    if (search) {
      list = list.filter((e) =>
        `${e.id} ${e.name} ${e.district} ${e.block} ${e.craft || ""} ${e.leaderName || ""} ${e.vleName || ""} ${e.sarpanchName || ""} ${e.officerInCharge || ""}`
          .toLowerCase()
          .includes(search)
      );
    }

    if (filters.district && filters.district !== "All") {
      list = list.filter((e) => e.district === filters.district);
    }

    if (filters.status && filters.status !== "All") {
      list = list.filter((e) => e.status === filters.status);
    }

    const sortBy = filters.sortBy || "registeredOn";
    const sortDir = filters.sortDir === "asc" ? 1 : -1;

    list.sort((a, b) => {
      const va = String((a as unknown as Record<string, unknown>)[sortBy] || "").toLowerCase();
      const vb = String((b as unknown as Record<string, unknown>)[sortBy] || "").toLowerCase();
      if (va < vb) return -1 * sortDir;
      if (va > vb) return 1 * sortDir;
      return 0;
    });

    return list.map((item) => ({ ...item }));
  },

  /**
   * Lists all Pending registrations across every entity type for Verification Queue.
   */
  async getAllPendingEntities(typeFilter: EntityType | "all" = "all"): Promise<AdminEntityRecord[]> {
    await delay();
    return store.entities
      .filter((e) => e.status === "Pending" && (typeFilter === "all" || e.type === typeFilter))
      .sort((a, b) => (a.registeredOn < b.registeredOn ? 1 : -1))
      .map((item) => ({ ...item }));
  },

  async getEntityById(id: string): Promise<AdminEntityRecord | null> {
    await delay(260, 380);
    const found = store.entities.find((e) => e.id === id);
    return found ? { ...found } : null;
  },

  /**
   * Updates entity verification status with strict service-level RBAC enforcement + audit trail.
   */
  async updateStatus(
    id: string,
    nextStatus: EntityStatus,
    remarks: string,
    actorAdmin: AdminUser | null
  ): Promise<AdminEntityRecord> {
    await delay();

    if (!actorAdmin) {
      throw new Error("Authentication required to modify entity status.");
    }

    if (nextStatus === "Verified" || nextStatus === "Rejected") {
      if (!canApproveOrReject(actorAdmin)) {
        throw new Error(`Role "${actorAdmin.role}" is read-only and cannot ${nextStatus.toLowerCase()} records.`);
      }
      if (nextStatus === "Rejected" && !String(remarks || "").trim()) {
        throw new Error("Rejection reason / remarks are required.");
      }
    }

    if (nextStatus === "Suspended") {
      if (!canSuspendOrReactivate(actorAdmin)) {
        throw new Error(`Role "${actorAdmin.role}" cannot suspend entities.`);
      }
    }

    const idx = store.entities.findIndex((e) => e.id === id);
    if (idx < 0) {
      throw new Error(`Entity "${id}" not found.`);
    }

    const prevStatus = store.entities[idx].status;
    let action: AuditActionType = "APPROVE";
    if (nextStatus === "Rejected") action = "REJECT";
    else if (nextStatus === "Suspended") action = "SUSPEND";
    else if (prevStatus === "Suspended" && nextStatus === "Verified") action = "REACTIVATE";

    const updated: AdminEntityRecord = {
      ...store.entities[idx],
      status: nextStatus,
      remarks: String(remarks || "").trim() || store.entities[idx].remarks,
      timeline: [
        {
          id: `tl-${Date.now()}`,
          timestamp: new Date().toISOString(),
          actor: actorAdmin.id,
          action: `${action} (${prevStatus} → ${nextStatus})`,
          note: String(remarks || "").trim() || undefined,
        },
        ...store.entities[idx].timeline,
      ],
    };

    store.entities[idx] = updated;
    await this.addAuditLog({
      adminId: actorAdmin.id,
      adminName: actorAdmin.fullName,
      adminRole: actorAdmin.role,
      action,
      targetType: updated.type,
      targetId: updated.id,
      targetName: updated.name,
      remarks: String(remarks || "").trim() || undefined,
    });
    commitStore();
    return { ...updated };
  },

  /**
   * Deletes an entity permanently. Super Admin only.
   */
  async deleteEntity(id: string, actorAdmin: AdminUser | null): Promise<void> {
    await delay();
    if (!actorAdmin || !canDeleteEntity(actorAdmin)) {
      throw new Error("Access denied: Only Super Admin can delete records.");
    }

    const target = store.entities.find((e) => e.id === id);
    if (!target) {
      throw new Error(`Entity "${id}" not found.`);
    }

    store.entities = store.entities.filter((e) => e.id !== id);
    await this.addAuditLog({
      adminId: actorAdmin.id,
      adminName: actorAdmin.fullName,
      adminRole: actorAdmin.role,
      action: "DELETE",
      targetType: target.type,
      targetId: target.id,
      targetName: target.name,
      remarks: "Permanently removed by Super Admin",
    });
    commitStore();
  },

  /**
   * Aggregates KPI cards, charts, needs-attention queue, and recent activity feed.
   */
  async getStats(): Promise<AdminStatsSummary> {
    await delay(280, 420);

    const countsByType: Record<EntityType, number> = {
      artisan: 0,
      shg: 0,
      csc: 0,
      gram_panchayat: 0,
      ngo: 0,
      handicraft_office: 0,
    };

    const countsByStatus: Record<EntityStatus, number> = {
      Pending: 0,
      Verified: 0,
      Rejected: 0,
      Suspended: 0,
    };

    const districtMap = new Map<string, number>();
    for (const d of RAJASTHAN_DISTRICTS) districtMap.set(d, 0);

    const craftMap = new Map<string, number>();
    for (const c of RAJASTHAN_CRAFTS) craftMap.set(c, 0);

    const monthMap = new Map<string, number>([
      ["2026-07", 0],
      ["2026-08", 0],
      ["2026-09", 0],
      ["2026-10", 0],
      ["2026-11", 0],
      ["2026-12", 0],
    ]);

    for (const item of store.entities) {
      countsByType[item.type] += 1;
      countsByStatus[item.status] += 1;
      const monthKey = item.registeredOn.slice(0, 7);
      if (monthMap.has(monthKey)) {
        monthMap.set(monthKey, (monthMap.get(monthKey) || 0) + 1);
      }
      if (item.type === "artisan") {
        districtMap.set(item.district, (districtMap.get(item.district) || 0) + 1);
        if (item.craft) {
          craftMap.set(item.craft, (craftMap.get(item.craft) || 0) + 1);
        }
      }
    }

    const monthLabels: Record<string, string> = {
      "2026-07": "Jul",
      "2026-08": "Aug",
      "2026-09": "Sep",
      "2026-10": "Oct",
      "2026-11": "Nov",
      "2026-12": "Dec",
    };

    const registrationsOverTime = Array.from(monthMap.entries()).map(([ym, count]) => ({
      month: monthLabels[ym] || ym,
      count,
    }));

    const artisansByDistrict = Array.from(districtMap.entries()).map(([district, count]) => ({
      district,
      count,
    }));

    const artisansByCraft = Array.from(craftMap.entries()).map(([craft, count]) => ({
      craft,
      count,
    }));

    const needsAttention = store.entities
      .filter((e) => e.status === "Pending")
      .slice(0, 6)
      .map((e) => ({ ...e }));

    const recentActivity = store.auditLogs.slice(0, 8).map((a) => ({ ...a }));

    return {
      countsByType,
      countsByStatus,
      pendingVerifications: countsByStatus.Pending,
      registrationsOverTime,
      artisansByDistrict,
      artisansByCraft,
      needsAttention,
      recentActivity,
    };
  },

  async getAuditLogs(
    filters: { action?: AuditActionType | "All"; adminId?: string; search?: string } = {},
    actorAdmin: AdminUser | null = null
  ): Promise<AuditLogEntry[]> {
    await delay();
    if (actorAdmin && !canViewAuditLog(actorAdmin)) {
      throw new Error("Access denied: Audit Log is restricted to Super Admin.");
    }

    let list = [...store.auditLogs];
    if (filters.action && filters.action !== "All") {
      list = list.filter((l) => l.action === filters.action);
    }
    if (filters.adminId && filters.adminId !== "All") {
      list = list.filter((l) => l.adminId === filters.adminId);
    }
    const q = String(filters.search || "").trim().toLowerCase();
    if (q) {
      list = list.filter((l) =>
        `${l.adminId} ${l.adminName} ${l.action} ${l.targetId} ${l.targetName} ${l.remarks || ""}`
          .toLowerCase()
          .includes(q)
      );
    }
    return list;
  },

  async addAuditLog(entry: Omit<AuditLogEntry, "id" | "timestamp">): Promise<AuditLogEntry> {
    const logItem: AuditLogEntry = {
      ...entry,
      id: `AUD-${Date.now()}-${Math.floor(Math.random() * 90 + 10)}`,
      timestamp: new Date().toISOString(),
    };
    store.auditLogs.unshift(logItem);
    commitStore();
    return { ...logItem };
  },
};
