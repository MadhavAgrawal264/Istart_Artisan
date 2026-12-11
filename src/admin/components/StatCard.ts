/**
 * Reusable KPI StatCard Component
 */

import { escapeAdminHtml } from "./Toast.ts";

export interface StatCardProps {
  id?: string;
  label: string;
  value: number | string;
  caption?: string;
  accent?: "sage" | "terracotta" | "ink";
  routeTarget?: string;
}

export function renderStatCard({
  id = "",
  label,
  value,
  caption = "",
  accent = "sage",
  routeTarget = "",
}: StatCardProps): string {
  const accentBar =
    accent === "terracotta"
      ? "bg-[#C86D51]"
      : accent === "ink"
        ? "bg-[#1F2A1F]"
        : "bg-[#9FAD61]";

  const interactiveCls = routeTarget
    ? "hover:border-[#4A5A2B]/40 hover:-translate-y-0.5 cursor-pointer"
    : "";

  const tag = routeTarget ? "button" : "div";
  const attrs = routeTarget
    ? `type="button" data-admin-nav="${escapeAdminHtml(routeTarget)}"`
    : "";

  return `
    <${tag} ${attrs} ${id ? `id="${escapeAdminHtml(id)}"` : ""} class="text-left w-full bg-white rounded-2xl border border-[#1F2A1F]/10 p-4 sm:p-5 transition-all shadow-xs ${interactiveCls}">
      <div class="flex items-center justify-between gap-2 mb-2.5">
        <span class="text-xs font-medium text-[#5D6858]">${escapeAdminHtml(label)}</span>
        <span class="w-2 h-2 rounded-full ${accentBar}"></span>
      </div>
      <div class="font-serif text-2xl sm:text-3xl font-bold text-[#1F2A1F] leading-none">${escapeAdminHtml(value)}</div>
      ${caption ? `<div class="mt-2 text-[11px] text-[#5D6858]">${escapeAdminHtml(caption)}</div>` : ""}
    </${tag}>
  `;
}
