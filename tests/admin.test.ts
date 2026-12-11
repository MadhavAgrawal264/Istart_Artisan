import { describe, it, expect, beforeEach, vi } from "vitest";
import { createInitialMockEntities } from "../src/admin/mock/data.ts";
import { authService, DEMO_ADMIN_ACCOUNTS } from "../src/admin/services/authService.ts";
import { dataService } from "../src/admin/services/dataService.ts";
import { evaluateAdminProtectedRoute } from "../src/admin/components/AdminProtectedRoute.ts";

function installMemoryStorage() {
  const createStore = () => {
    const map = new Map<string, string>();
    return {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => { map.set(k, String(v)); },
      removeItem: (k: string) => { map.delete(k); },
      clear: () => { map.clear(); },
    };
  };
  const ls = createStore();
  const ss = createStore();
  vi.stubGlobal("window", { localStorage: ls, sessionStorage: ss });
}

describe("Admin Portal — Mock Dataset, AuthService, RBAC & DataService", () => {
  beforeEach(() => {
    installMemoryStorage();
  });

  it("seeds exact Rajasthan entity counts with cross-linked relationships", () => {
    const entities = createInitialMockEntities();
    const count = (t: string) => entities.filter((e) => e.type === t).length;
    expect(count("artisan")).toBe(40);
    expect(count("shg")).toBe(12);
    expect(count("csc")).toBe(10);
    expect(count("gram_panchayat")).toBe(15);
    expect(count("ngo")).toBe(8);
    expect(count("handicraft_office")).toBe(6);

    const sampleArtisan = entities.find((e) => e.type === "artisan");
    expect(sampleArtisan?.linkedEntities.length).toBeGreaterThanOrEqual(4);
  });

  it("authenticates admin264@id + seeded demo admins, persists 2h session, and locks after 5 failures", async () => {
    expect(evaluateAdminProtectedRoute().redirectTo).toBe("/admin/login");

    // 5 bad attempts -> 60s lock
    for (let i = 0; i < 4; i++) {
      const fail = await authService.login("admin264@id", "wrong-pass");
      expect(fail.success).toBe(false);
    }
    const fifth = await authService.login("admin264@id", "wrong-pass");
    expect(fifth.success).toBe(false);
    expect(fifth.lockedSeconds).toBe(60);

    // Even valid creds rejected while locked
    const blocked = await authService.login("admin264@id", DEMO_ADMIN_ACCOUNTS[0].demoPassword);
    expect(blocked.success).toBe(false);

    // Fresh storage -> login with admin264@id succeeds
    installMemoryStorage();
    const ok = await authService.login("admin264@id", DEMO_ADMIN_ACCOUNTS[0].demoPassword);
    expect(ok.success).toBe(true);
    expect(ok.admin?.id).toBe("ADM-001");
    expect(ok.admin?.role).toBe("super_admin");
    expect(authService.getCurrentAdmin()?.id).toBe("ADM-001");
    expect(evaluateAdminProtectedRoute(["super_admin"]).allowed).toBe(true);

    // Expired session clears automatically
    const raw = JSON.parse(window.localStorage.getItem("artisan_admin_session_v1") || "{}");
    raw.expiresAt = Date.now() - 1000;
    window.localStorage.setItem("artisan_admin_session_v1", JSON.stringify(raw));
    expect(authService.getCurrentAdmin()).toBeNull();
  });

  it("enforces role permissions inside dataService (Support read-only, Officer review-only, Super Admin delete + audit)", async () => {
    const superAdmin = DEMO_ADMIN_ACCOUNTS[0];
    const officer = DEMO_ADMIN_ACCOUNTS[1];
    const support = DEMO_ADMIN_ACCOUNTS[2];

    expect(evaluateAdminProtectedRoute(["super_admin"]).allowed).toBe(false);
    await authService.login("ADM-003", support.demoPassword);
    const guardSupportAudit = evaluateAdminProtectedRoute(["super_admin"]);
    expect(guardSupportAudit.allowed).toBe(false);
    expect(guardSupportAudit.denied).toBe(true);

    // Support is strictly read-only at service layer
    await expect(dataService.updateStatus("ART-001", "Verified", "ok", support)).rejects.toThrow();
    await expect(dataService.deleteEntity("ART-001", support)).rejects.toThrow();
    await expect(dataService.getAuditLogs({}, support)).rejects.toThrow();

    // Verification Officer cannot reject without remarks, cannot delete, CAN approve
    await expect(dataService.updateStatus("ART-001", "Rejected", "", officer)).rejects.toThrow();
    await expect(dataService.deleteEntity("ART-002", officer)).rejects.toThrow();
    const approved = await dataService.updateStatus("ART-001", "Verified", "Verified papers", officer);
    expect(approved.status).toBe("Verified");

    // Super Admin can suspend, delete, and inspect audit logs
    const suspended = await dataService.updateStatus("SHG-002", "Suspended", "Audit hold", superAdmin);
    expect(suspended.status).toBe("Suspended");
    await dataService.deleteEntity("NGO-008", superAdmin);
    const deletedCheck = await dataService.getEntityById("NGO-008");
    expect(deletedCheck).toBeNull();

    const logs = await dataService.getAuditLogs({}, superAdmin);
    expect(logs.some((l) => l.action === "DELETE" && l.targetId === "NGO-008")).toBe(true);
    expect(logs.some((l) => l.action === "APPROVE" && l.targetId === "ART-001")).toBe(true);
  });
});
