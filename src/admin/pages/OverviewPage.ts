/**
 * ARTISAN ADMIN PORTAL — Overview Dashboard Page
 */

import type { AdminEntityRecord, AdminUser, EntityType } from "../types/index.ts";
import { dataService } from "../services/dataService.ts";
import { renderStatCard } from "../components/StatCard.ts";
import {
  renderCraftDonutChart,
  renderDistrictBarChart,
  renderRegistrationsLineChart,
  renderStatusSplitCard,
} from "../components/AdminCharts.ts";
import { renderAuditActionBadge, renderStatusBadge } from "../components/StatusBadge.ts";
import { renderSkeletonCards, renderEmptyState } from "../components/Skeleton.ts";
import { escapeAdminHtml } from "../components/Toast.ts";

export interface OverviewPageDeps {
  admin: AdminUser | null;
  onNavigate: (subPath: string) => void;
  onInspectEntity: (entity: AdminEntityRecord) => void;
}

export async function renderOverviewPage(container: HTMLElement, deps: OverviewPageDeps): Promise<void> {
  container.innerHTML = `
    <div class="space-y-6">
      <div>
        <h2 class="font-serif text-2xl font-bold text-[#1F2A1F]">Rajasthan Ecosystem Overview</h2>
        <p class="text-xs sm:text-sm text-[#5D6858]">Live snapshot across Artisans, SHGs, CSCs, Gram Panchayats, NGOs, and Handicraft Offices.</p>
      </div>
      ${renderSkeletonCards(7)}
    </div>
  `;

  try {
    const stats = await dataService.getStats();

    const kpisHtml = [
      renderStatCard({
        id: "admin-kpi-artisans",
        label: "Total Artisans",
        value: stats.countsByType.artisan,
        caption: "Across 6 Rajasthan districts",
        routeTarget: "/admin/entities/artisan",
      }),
      renderStatCard({
        id: "admin-kpi-shgs",
        label: "SHGs",
        value: stats.countsByType.shg,
        caption: "Women & cluster collectives",
        routeTarget: "/admin/entities/shg",
      }),
      renderStatCard({
        id: "admin-kpi-cscs",
        label: "CSCs",
        value: stats.countsByType.csc,
        caption: "Village digital intake hubs",
        routeTarget: "/admin/entities/csc",
      }),
      renderStatCard({
        id: "admin-kpi-gps",
        label: "Gram Panchayats",
        value: stats.countsByType.gram_panchayat,
        caption: "Rural verification nodes",
        routeTarget: "/admin/entities/gram_panchayat",
      }),
      renderStatCard({
        id: "admin-kpi-ngos",
        label: "NGOs",
        value: stats.countsByType.ngo,
        caption: "Craft & training partners",
        routeTarget: "/admin/entities/ngo",
      }),
      renderStatCard({
        id: "admin-kpi-offices",
        label: "Handicraft Offices",
        value: stats.countsByType.handicraft_office,
        caption: "District facilitation cells",
        routeTarget: "/admin/entities/handicraft_office",
      }),
      renderStatCard({
        id: "admin-kpi-pending",
        label: "Pending Verifications",
        value: stats.pendingVerifications,
        caption: "Requires verification review",
        accent: "terracotta",
        routeTarget: "/admin/verification",
      }),
    ].join("");

    const attentionHtml =
      stats.needsAttention.length > 0
        ? stats.needsAttention
            .map(
              (item) => `
          <div class="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAFAF5] border border-[#1F2A1F]/10">
            <div class="min-w-0">
              <div class="text-xs sm:text-sm font-semibold text-[#1F2A1F] truncate">${escapeAdminHtml(item.name)}</div>
              <div class="text-[11px] text-[#5D6858]">${escapeAdminHtml(item.id)} · ${escapeAdminHtml(item.district)} (${escapeAdminHtml(item.type.replace("_", " "))})</div>
            </div>
            <div class="flex items-center gap-2 flex-shrink-0">
              ${renderStatusBadge(item.status)}
              <button type="button" data-overview-inspect="${escapeAdminHtml(item.id)}"
                class="px-2.5 py-1.5 rounded-lg bg-[#E9EFE0] hover:bg-[#dce7cc] text-[#4A5A2B] text-xs font-semibold cursor-pointer">Review</button>
            </div>
          </div>`
            )
            .join("")
        : renderEmptyState({
            title: "All caught up",
            description: "No pending verifications remain in the queue.",
          });

    const activityHtml =
      stats.recentActivity.length > 0
        ? stats.recentActivity
            .map(
              (log) => `
          <div class="flex items-start justify-between gap-3 py-2.5 border-b border-[#1F2A1F]/8 last:border-b-0">
            <div class="min-w-0 space-y-0.5">
              <div class="flex flex-wrap items-center gap-2">
                ${renderAuditActionBadge(log.action)}
                <span class="text-xs font-semibold text-[#1F2A1F] truncate">${escapeAdminHtml(log.targetName)}</span>
              </div>
              <div class="text-[11px] text-[#5D6858]">By ${escapeAdminHtml(log.adminName)} (${escapeAdminHtml(log.adminId)})</div>
            </div>
            <span class="text-[11px] text-[#5D6858] whitespace-nowrap">${escapeAdminHtml(log.timestamp.slice(0, 10))}</span>
          </div>`
            )
            .join("")
        : `<p class="text-xs text-[#5D6858]">No recent admin events recorded yet.</p>`;

    container.innerHTML = `
      <div class="space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 class="font-serif text-2xl font-bold text-[#1F2A1F]">Rajasthan Ecosystem Overview</h2>
            <p class="text-xs sm:text-sm text-[#5D6858]">Live snapshot across Artisans, SHGs, CSCs, Gram Panchayats, NGOs, and Handicraft Offices.</p>
          </div>
          <button type="button" data-admin-nav="/admin/verification"
            class="px-4 py-2.5 rounded-xl bg-[#4A5A2B] hover:bg-[#3a4722] text-white text-xs font-semibold cursor-pointer">
            Open Verification Queue (${stats.pendingVerifications})
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          ${kpisHtml}
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          ${renderRegistrationsLineChart(stats.registrationsOverTime)}
          ${renderDistrictBarChart(stats.artisansByDistrict)}
          ${renderCraftDonutChart(stats.artisansByCraft)}
          ${renderStatusSplitCard(stats.countsByStatus)}
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 p-5 space-y-3 shadow-xs">
            <div class="flex items-center justify-between">
              <h3 class="font-serif text-base font-bold text-[#1F2A1F]">Needs Attention</h3>
              <button type="button" data-admin-nav="/admin/verification" class="text-xs font-semibold text-[#4A5A2B] hover:underline cursor-pointer">View all →</button>
            </div>
            <div class="space-y-2.5">${attentionHtml}</div>
          </div>

          <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 p-5 space-y-3 shadow-xs">
            <div class="flex items-center justify-between">
              <h3 class="font-serif text-base font-bold text-[#1F2A1F]">Recent Activity Feed</h3>
              ${
                deps.admin?.role === "super_admin"
                  ? `<button type="button" data-admin-nav="/admin/audit" class="text-xs font-semibold text-[#4A5A2B] hover:underline cursor-pointer">Audit Log →</button>`
                  : `<span class="text-[11px] text-[#5D6858]">Latest operations</span>`
              }
            </div>
            <div class="divide-y divide-[#1F2A1F]/8">${activityHtml}</div>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll<HTMLButtonElement>("[data-admin-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.adminNav;
        if (target) deps.onNavigate(target);
      });
    });

    container.querySelectorAll<HTMLButtonElement>("[data-overview-inspect]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.overviewInspect;
        if (!id) return;
        const entity = await dataService.getEntityById(id);
        if (entity) deps.onInspectEntity(entity);
      });
    });
  } catch (err: unknown) {
    container.innerHTML = renderEmptyState({
      title: "Unable to load overview metrics",
      description: err instanceof Error ? err.message : "An unexpected error occurred.",
    });
  }
}

export function isEntityType(raw: string): raw is EntityType {
  return ["artisan", "shg", "csc", "gram_panchayat", "ngo", "handicraft_office"].includes(raw);
}
