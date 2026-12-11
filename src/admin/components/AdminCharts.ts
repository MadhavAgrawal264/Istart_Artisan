/**
 * Lightweight SVG Charts for Admin Overview Dashboard (Zero External Chart Bloat)
 */

import type { AdminStatsSummary } from "../types/index.ts";
import { escapeAdminHtml } from "./Toast.ts";

export function renderRegistrationsLineChart(data: AdminStatsSummary["registrationsOverTime"]): string {
  const maxVal = Math.max(1, ...data.map((d) => d.count));
  const w = 360;
  const h = 150;
  const padX = 24;
  const padY = 20;
  const stepX = data.length > 1 ? (w - padX * 2) / (data.length - 1) : 0;

  const pts = data.map((d, i) => {
    const x = padX + i * stepX;
    const y = h - padY - (d.count / maxVal) * (h - padY * 2);
    return { ...d, x, y };
  });

  const polyline = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const area = `${padX},${h - padY} ${polyline} ${pts[pts.length - 1]?.x.toFixed(1) || padX},${h - padY}`;

  return `
    <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 p-5 space-y-3 shadow-xs">
      <div class="flex items-center justify-between">
        <h3 class="font-serif text-base font-bold text-[#1F2A1F]">Registrations Over Time</h3>
        <span class="text-[11px] text-[#5D6858]">Last 6 months</span>
      </div>
      <svg viewBox="0 0 ${w} ${h}" class="w-full h-40 overflow-visible" role="img" aria-label="Registrations over time line chart">
        <defs>
          <linearGradient id="adminLineFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#9FAD61" stop-opacity="0.32" />
            <stop offset="100%" stop-color="#9FAD61" stop-opacity="0.02" />
          </linearGradient>
        </defs>
        <line x1="${padX}" y1="${h - padY}" x2="${w - padX}" y2="${h - padY}" stroke="#1F2A1F" stroke-opacity="0.12" />
        <polygon points="${area}" fill="url(#adminLineFill)" />
        <polyline points="${polyline}" fill="none" stroke="#4A5A2B" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        ${pts
          .map(
            (p) => `
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="#FAF8F5" stroke="#4A5A2B" stroke-width="2" />
          <text x="${p.x.toFixed(1)}" y="${(p.y - 9).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="600" fill="#1F2A1F">${p.count}</text>
          <text x="${p.x.toFixed(1)}" y="${h - 4}" text-anchor="middle" font-size="10" fill="#5D6858">${escapeAdminHtml(p.month)}</text>`
          )
          .join("")}
      </svg>
    </div>
  `;
}

export function renderDistrictBarChart(data: AdminStatsSummary["artisansByDistrict"]): string {
  const maxVal = Math.max(1, ...data.map((d) => d.count));
  return `
    <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 p-5 space-y-3 shadow-xs">
      <div class="flex items-center justify-between">
        <h3 class="font-serif text-base font-bold text-[#1F2A1F]">Artisans by District</h3>
        <span class="text-[11px] text-[#5D6858]">Rajasthan Clusters</span>
      </div>
      <div class="space-y-2.5 pt-1">
        ${data
          .map((item) => {
            const pct = Math.round((item.count / maxVal) * 100);
            return `
            <div class="space-y-1">
              <div class="flex items-center justify-between text-xs">
                <span class="font-medium text-[#1F2A1F]">${escapeAdminHtml(item.district)}</span>
                <span class="font-semibold text-[#4A5A2B]">${item.count}</span>
              </div>
              <div class="w-full h-2.5 rounded-full bg-[#F4F5EE] overflow-hidden">
                <div class="h-full rounded-full bg-[#9FAD61]" style="width: ${pct}%"></div>
              </div>
            </div>`;
          })
          .join("")}
      </div>
    </div>
  `;
}

export function renderCraftDonutChart(data: AdminStatsSummary["artisansByCraft"]): string {
  const total = Math.max(1, data.reduce((acc, item) => acc + item.count, 0));
  const palette = ["#4A5A2B", "#9FAD61", "#CEDBB3", "#D6B97A", "#C86D51", "#7D5817", "#6B7566"];
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const segments = data.map((item, idx) => {
    const frac = item.count / total;
    const len = frac * circumference;
    const dashArray = `${len.toFixed(2)} ${(circumference - len).toFixed(2)}`;
    const seg = `
      <circle cx="70" cy="70" r="${radius}" fill="transparent"
        stroke="${palette[idx % palette.length]}" stroke-width="20"
        stroke-dasharray="${dashArray}" stroke-dashoffset="${(-offset).toFixed(2)}" />
    `;
    offset += len;
    return seg;
  });

  return `
    <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 p-5 space-y-3 shadow-xs">
      <div class="flex items-center justify-between">
        <h3 class="font-serif text-base font-bold text-[#1F2A1F]">Artisans by Craft</h3>
        <span class="text-[11px] text-[#5D6858]">${total} total</span>
      </div>
      <div class="flex flex-col sm:flex-row items-center gap-5 pt-1">
        <svg viewBox="0 0 140 140" class="w-32 h-32 -rotate-90 flex-shrink-0" role="img" aria-label="Artisans by craft donut chart">
          ${segments.join("")}
          <circle cx="70" cy="70" r="38" fill="#FFFFFF" />
        </svg>
        <div class="grid grid-cols-1 gap-1.5 text-xs flex-1 w-full">
          ${data
            .map(
              (item, idx) => `
            <div class="flex items-center justify-between gap-2">
              <span class="inline-flex items-center gap-2 text-[#1F2A1F] truncate">
                <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" style="background:${palette[idx % palette.length]}"></span>
                ${escapeAdminHtml(item.craft)}
              </span>
              <span class="font-semibold text-[#5D6858]">${item.count}</span>
            </div>`
            )
            .join("")}
        </div>
      </div>
    </div>
  `;
}

export function renderStatusSplitCard(counts: AdminStatsSummary["countsByStatus"]): string {
  const total = Math.max(1, counts.Verified + counts.Pending + counts.Rejected + counts.Suspended);
  const rows = [
    { label: "Verified", count: counts.Verified, color: "#4A5A2B" },
    { label: "Pending", count: counts.Pending, color: "#D6B97A" },
    { label: "Rejected", count: counts.Rejected, color: "#C86D51" },
    { label: "Suspended", count: counts.Suspended, color: "#8C9388" },
  ];

  return `
    <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 p-5 space-y-4 shadow-xs">
      <div class="flex items-center justify-between">
        <h3 class="font-serif text-base font-bold text-[#1F2A1F]">Ecosystem Status Split</h3>
        <span class="text-[11px] text-[#5D6858]">All ${total} entities</span>
      </div>
      <div class="w-full h-4 rounded-full bg-[#F4F5EE] overflow-hidden flex">
        ${rows
          .map((r) => `<div style="width:${((r.count / total) * 100).toFixed(2)}%;background:${r.color}" title="${r.label}: ${r.count}"></div>`)
          .join("")}
      </div>
      <div class="grid grid-cols-2 gap-3 pt-1">
        ${rows
          .map(
            (r) => `
          <div class="p-3 rounded-xl bg-[#FAFAF5] border border-[#1F2A1F]/8 flex items-center justify-between">
            <span class="inline-flex items-center gap-2 text-xs font-medium text-[#1F2A1F]">
              <span class="w-2.5 h-2.5 rounded-full" style="background:${r.color}"></span>
              ${r.label}
            </span>
            <strong class="text-sm text-[#1F2A1F]">${r.count}</strong>
          </div>`
          )
          .join("")}
      </div>
    </div>
  `;
}
