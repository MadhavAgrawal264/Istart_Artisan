/**
 * ARTISAN ADMIN PORTAL — Shell, Protected Route Dispatcher & View Orchestrator
 * Hidden from public navigation/footers; reachable only via /admin/login and /admin/*.
 */

import { ENTITY_MODULE_CONFIGS } from "./mock/data.ts";
import { navigateTo } from "../router.ts";
import type { AdminEntityRecord, AdminUser, EntityType } from "./types/index.ts";
import { authService, canViewAuditLog } from "./services/authService.ts";
import { dataService } from "./services/dataService.ts";
import { useAdminState } from "./hooks/useAdminState.ts";
import { evaluateAdminProtectedRoute } from "./components/AdminProtectedRoute.ts";
import { renderRoleBadge } from "./components/StatusBadge.ts";
import { openAdminEntityDrawer, closeAdminDrawer } from "./components/Drawer.ts";
import { openAdminConfirmDialog } from "./components/ConfirmDialog.ts";
import { escapeAdminHtml, showAdminToast } from "./components/Toast.ts";
import { renderAdminLoginPage } from "./pages/LoginPage.ts";
import { renderAccessDeniedPage } from "./pages/AccessDeniedPage.ts";
import { isEntityType, renderOverviewPage } from "./pages/OverviewPage.ts";
import { renderEntityManagementPage } from "./pages/EntityManagementPage.ts";
import { renderVerificationQueuePage } from "./pages/VerificationQueuePage.ts";
import { renderAuditLogPage } from "./pages/AuditLogPage.ts";

export interface AdminRouterBridge {
  navigateApp: (appPath: string, replace?: boolean) => void;
}

const adminStore = useAdminState();
let bridgeRef: AdminRouterBridge | null = null;

function ensureAdminShellHost(): HTMLElement {
  let host = document.getElementById("admin-portal-shell");
  if (!host) {
    host = document.createElement("div");
    host.id = "admin-portal-shell";
    host.className = "hidden min-h-screen bg-[#FAFAF5] text-[#1F2A1F] font-sans";
    document.body.appendChild(host);
  }
  return host;
}

export function hideAdminPortalShell(): void {
  const host = document.getElementById("admin-portal-shell");
  if (host) host.classList.add("hidden");
  document.getElementById("artisan-voice-root")?.classList.remove("hidden");
}

function showAdminPortalShell(): HTMLElement {
  document.getElementById("public-site-shell")?.classList.add("hidden");
  document.getElementById("artisan-dashboard-shell")?.classList.add("hidden");
  document.getElementById("artisan-voice-root")?.classList.add("hidden");
  const host = ensureAdminShellHost();
  host.classList.remove("hidden");
  return host;
}

function getNormalizedAdminSubpath(fullPath: string): string {
  const cleaned = fullPath.replace(/^\/admin\/?/, "");
  return cleaned || "overview";
}

function openDrawerWithActions(
  entity: AdminEntityRecord,
  admin: AdminUser | null,
  onAfterMutate: () => Promise<void>
): void {
  openAdminEntityDrawer(entity, admin, {
    onSelectLinkedEntity: async (targetId) => {
      const next = await dataService.getEntityById(targetId);
      if (next) {
        openDrawerWithActions(next, admin, onAfterMutate);
      } else {
        showAdminToast(`Entity ${targetId} was not found.`, "warning");
      }
    },
    onAction: (action, target) => {
      if (action === "approve") {
        openAdminConfirmDialog({
          title: "Approve Registration",
          message: `Verify ${target.name} (${target.id})?`,
          confirmLabel: "Approve & Verify",
          tone: "sage",
          onConfirm: async () => {
            const updated = await dataService.updateStatus(target.id, "Verified", "Approved from detail drawer", admin);
            showAdminToast(`${target.name} verified.`, "success");
            openDrawerWithActions(updated, admin, onAfterMutate);
            await onAfterMutate();
          },
        });
      } else if (action === "reject") {
        openAdminConfirmDialog({
          title: "Reject Registration",
          message: `Provide mandatory rejection reason for ${target.name}:`,
          confirmLabel: "Reject",
          tone: "danger",
          requireRemarks: true,
          onConfirm: async (remarks) => {
            const updated = await dataService.updateStatus(target.id, "Rejected", remarks, admin);
            showAdminToast(`${target.name} rejected.`, "warning");
            openDrawerWithActions(updated, admin, onAfterMutate);
            await onAfterMutate();
          },
        });
      } else if (action === "suspend") {
        openAdminConfirmDialog({
          title: "Suspend Entity",
          message: `Enter suspension reason for ${target.name}:`,
          confirmLabel: "Suspend",
          tone: "warning",
          requireRemarks: true,
          onConfirm: async (remarks) => {
            const updated = await dataService.updateStatus(target.id, "Suspended", remarks, admin);
            showAdminToast(`${target.name} suspended.`, "warning");
            openDrawerWithActions(updated, admin, onAfterMutate);
            await onAfterMutate();
          },
        });
      } else if (action === "reactivate") {
        openAdminConfirmDialog({
          title: "Reactivate Entity",
          message: `Restore ${target.name} back to Verified status?`,
          confirmLabel: "Reactivate",
          tone: "sage",
          onConfirm: async () => {
            const updated = await dataService.updateStatus(target.id, "Verified", "Reactivated from detail drawer", admin);
            showAdminToast(`${target.name} reactivated.`, "success");
            openDrawerWithActions(updated, admin, onAfterMutate);
            await onAfterMutate();
          },
        });
      } else if (action === "delete") {
        openAdminConfirmDialog({
          title: "Delete Permanently",
          message: `Permanently delete ${target.name} (${target.id})? This cannot be undone.`,
          confirmLabel: "Delete Permanently",
          tone: "danger",
          onConfirm: async () => {
            await dataService.deleteEntity(target.id, admin);
            closeAdminDrawer();
            showAdminToast(`${target.name} deleted.`, "info");
            await onAfterMutate();
          },
        });
      }
    },
  });
}

export async function renderAdminRoute(
  appPath: string,
  bridge: AdminRouterBridge
): Promise<void> {
  bridgeRef = bridge;
  const shell = showAdminPortalShell();

  if (appPath === "/admin/login") {
    const existing = authService.getCurrentAdmin();
    if (existing) {
      adminStore.setAdmin(existing);
      bridge.navigateApp("/admin", true);
      return;
    }

    renderAdminLoginPage(shell, {
      onLoginSuccess: () => {
        adminStore.refreshAuth();
        bridge.navigateApp("/admin", true);
      },
      onNavigatePublicHome: () => bridge.navigateApp("/"),
    });
    return;
  }

  // Wrap all /admin/* routes in AdminProtectedRoute
  const subPath = getNormalizedAdminSubpath(appPath);
  const requiresSuperAdmin = subPath.startsWith("audit") ? (["super_admin"] as const) : undefined;
  const guard = evaluateAdminProtectedRoute(requiresSuperAdmin ? [...requiresSuperAdmin] : undefined);

  if (!guard.allowed && guard.redirectTo) {
    adminStore.setAdmin(null);
    bridge.navigateApp(guard.redirectTo, true);
    return;
  }

  const admin = guard.admin;
  adminStore.setAdmin(admin);
  const ui = adminStore.getState();

  const navItems: Array<{ path: string; label: string; section?: string; hidden?: boolean }> = [
    { path: "/admin", label: "Overview" },
    { path: "/admin/verification", label: "Verification Queue" },
    { path: "/admin/entities/artisan", label: ENTITY_MODULE_CONFIGS.artisan.pluralLabel, section: "Entity Directories" },
    { path: "/admin/entities/shg", label: "SHGs" },
    { path: "/admin/entities/csc", label: "CSCs" },
    { path: "/admin/entities/gram_panchayat", label: "Gram Panchayats" },
    { path: "/admin/entities/ngo", label: "NGOs" },
    { path: "/admin/entities/handicraft_office", label: "Handicraft Offices" },
    { path: "/admin/audit", label: "Audit Log", section: "Governance", hidden: !canViewAuditLog(admin) },
  ];

  const isNavActive = (itemPath: string): boolean => {
    if (itemPath === "/admin") return subPath === "overview" || subPath === "access-denied";
    return appPath.startsWith(itemPath);
  };

  const sidebarNavHtml = navItems
    .filter((item) => !item.hidden)
    .map((item) => {
      const sectionHeader =
        item.section && !ui.sidebarCollapsed
          ? `<div class="px-3 pt-4 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#5D6858]">${escapeAdminHtml(item.section)}</div>`
          : "";
      const active = isNavActive(item.path);
      return `
        ${sectionHeader}
        <button type="button" data-admin-side-nav="${escapeAdminHtml(item.path)}"
          class="w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
            active
              ? "bg-[#1F2A1F] text-[#FAFAF5] font-semibold"
              : "text-[#5D6858] hover:bg-[#E9EFE0] hover:text-[#1F2A1F]"
          }">
          <span class="w-1.5 h-1.5 rounded-full flex-shrink-0 ${active ? "bg-[#B5C27A]" : "bg-[#1F2A1F]/25"}"></span>
          <span class="${ui.sidebarCollapsed ? "lg:hidden" : "truncate"}">${escapeAdminHtml(item.label)}</span>
        </button>
      `;
    })
    .join("");

  shell.innerHTML = `
    <div class="min-h-screen flex bg-[#FAFAF5]">
      <div id="admin-mobile-backdrop" class="${ui.mobileNavOpen ? "" : "hidden"} fixed inset-0 z-40 bg-[#1F2A1F]/40 backdrop-blur-xs lg:hidden"></div>

      <aside id="admin-sidebar"
        class="fixed lg:sticky top-0 inset-y-0 left-0 z-50 ${ui.sidebarCollapsed ? "lg:w-20" : "lg:w-64"} w-68 h-screen bg-white border-r border-[#1F2A1F]/10 flex flex-col ${
          ui.mobileNavOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } transition-all duration-200 flex-shrink-0">
        <div class="px-4 py-4 border-b border-[#1F2A1F]/10 flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="font-serif font-bold text-lg text-[#1F2A1F] truncate">${ui.sidebarCollapsed ? "A." : "ARTISAN."}</div>
            ${ui.sidebarCollapsed ? "" : `<div class="text-[11px] font-semibold text-[#4A5A2B]">Admin Portal</div>`}
          </div>
          <button type="button" id="admin-btn-collapse-sidebar" aria-label="Toggle sidebar width"
            class="hidden lg:inline-flex w-8 h-8 rounded-lg border border-[#1F2A1F]/12 bg-[#FAFAF5] hover:bg-[#E9EFE0] items-center justify-center text-xs font-bold cursor-pointer">
            ${ui.sidebarCollapsed ? "→" : "←"}
          </button>
        </div>
        <nav class="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Admin Navigation">
          ${sidebarNavHtml}
        </nav>
      </aside>

      <div class="flex-1 min-w-0 flex flex-col">
        <header class="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-[#1F2A1F]/10 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button type="button" id="admin-btn-mobile-menu" aria-label="Open admin menu"
              class="lg:hidden w-10 h-10 rounded-xl border border-[#1F2A1F]/12 bg-[#FAFAF5] flex items-center justify-center text-base cursor-pointer">
              ☰
            </button>
            <div class="min-w-0">
              <div class="text-[11px] font-semibold uppercase tracking-wider text-[#5D6858]">Operations Console</div>
              <div class="text-xs sm:text-sm font-semibold text-[#1F2A1F] truncate">${escapeAdminHtml(admin?.districtScope || "Rajasthan")}</div>
            </div>
          </div>

          <div class="flex items-center gap-2 sm:gap-3">
            <div class="hidden sm:flex flex-col items-end text-right">
              <span class="text-xs font-bold text-[#1F2A1F]">${escapeAdminHtml(admin?.fullName)}</span>
              <span class="text-[11px] text-[#5D6858]">${escapeAdminHtml(admin?.id)} · DEMO ONLY</span>
            </div>
            ${admin ? renderRoleBadge(admin.role) : ""}
            <button type="button" id="admin-btn-logout"
              class="px-3.5 py-2 rounded-xl border border-[#1F2A1F]/15 bg-[#FAFAF5] hover:bg-[#FCEBE6] hover:text-[#9B4229] text-xs font-semibold cursor-pointer">
              Logout
            </button>
          </div>
        </header>

        <main id="admin-page-content" class="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto"></main>
      </div>
    </div>
  `;

  // Chrome event listeners
  shell.querySelectorAll<HTMLButtonElement>("[data-admin-side-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      adminStore.setMobileNavOpen(false);
      const target = btn.dataset.adminSideNav;
      if (target) bridge.navigateApp(target);
    });
  });

  shell.querySelector("#admin-btn-collapse-sidebar")?.addEventListener("click", () => {
    adminStore.toggleSidebar();
    void renderAdminRoute(appPath, bridge);
  });

  shell.querySelector("#admin-btn-mobile-menu")?.addEventListener("click", () => {
    adminStore.setMobileNavOpen(true);
    void renderAdminRoute(appPath, bridge);
  });

  shell.querySelector("#admin-mobile-backdrop")?.addEventListener("click", () => {
    adminStore.setMobileNavOpen(false);
    void renderAdminRoute(appPath, bridge);
  });

  shell.querySelector("#admin-btn-logout")?.addEventListener("click", async () => {
    await authService.logout();
    adminStore.setAdmin(null);
    closeAdminDrawer();
    showAdminToast("Signed out of Admin Portal.", "info");
    bridge.navigateApp("/admin/login", true);
  });

  const contentHost = shell.querySelector("#admin-page-content") as HTMLElement;

  // Render access denied if role check failed
  if (guard.denied) {
    renderAccessDeniedPage(
      contentHost,
      admin,
      guard.reason || "Insufficient role permissions.",
      () => bridge.navigateApp("/admin")
    );
    return;
  }

  // Dispatch page module
  if (subPath === "access-denied") {
    renderAccessDeniedPage(
      contentHost,
      admin,
      "Your current admin role is not permitted to perform that action.",
      () => bridge.navigateApp("/admin")
    );
    return;
  }

  if (subPath === "overview") {
    const reloadOverview = () =>
      renderOverviewPage(contentHost, {
        admin,
        onNavigate: (p) => bridge.navigateApp(p),
        onInspectEntity: (entity) => openDrawerWithActions(entity, admin, reloadOverview),
      });
    await reloadOverview();
    return;
  }

  if (subPath === "verification") {
    await renderVerificationQueuePage(contentHost, {
      admin,
      onInspectEntity: (entity, refreshQueue) => openDrawerWithActions(entity, admin, refreshQueue),
    });
    return;
  }

  if (subPath.startsWith("entities")) {
    const rawType = subPath.replace(/^entities\/?/, "");
    const activeType: EntityType = isEntityType(rawType) ? rawType : "artisan";
    await renderEntityManagementPage(contentHost, {
      admin,
      initialType: activeType,
      onChangeType: (nextType) => {
        navigateTo(`/admin/entities/${nextType}`, true);
        shell.querySelectorAll<HTMLButtonElement>("[data-admin-side-nav]").forEach((navBtn) => {
          const target = navBtn.dataset.adminSideNav || "";
          const active = target === `/admin/entities/${nextType}`;
          navBtn.classList.toggle("bg-[#1F2A1F]", active);
          navBtn.classList.toggle("text-[#FAFAF5]", active);
          navBtn.classList.toggle("font-semibold", active);
          navBtn.classList.toggle("text-[#5D6858]", !active);
        });
      },
      onInspectEntity: (entity, refreshList) => openDrawerWithActions(entity, admin, refreshList),
    });
    return;
  }

  if (subPath.startsWith("audit")) {
    await renderAuditLogPage(contentHost, admin);
    return;
  }

  // Any unrecognized /admin/* route lands cleanly on Overview
  bridge.navigateApp("/admin", true);
}
