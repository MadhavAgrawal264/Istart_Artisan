/**
 * Reusable Skeleton & EmptyState Components
 */

import { escapeAdminHtml } from "./Toast.ts";

export function renderSkeletonCards(count = 4): string {
  return `
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-busy="true" aria-label="Loading metrics">
      ${Array.from({ length: count })
        .map(
          () => `
        <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 p-5 space-y-3 animate-pulse">
          <div class="h-3 w-24 rounded bg-[#F4F5EE]"></div>
          <div class="h-8 w-16 rounded bg-[#E9EFE0]"></div>
          <div class="h-2.5 w-32 rounded bg-[#F4F5EE]"></div>
        </div>`
        )
        .join("")}
    </div>
  `;
}

export function renderSkeletonTable(rows = 6): string {
  return `
    <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 overflow-hidden animate-pulse" aria-busy="true" aria-label="Loading records">
      <div class="h-11 bg-[#F4F5EE] border-b border-[#1F2A1F]/10"></div>
      <div class="divide-y divide-[#1F2A1F]/8">
        ${Array.from({ length: rows })
          .map(
            () => `
          <div class="px-5 py-4 flex items-center justify-between gap-4">
            <div class="h-3.5 w-1/3 rounded bg-[#F4F5EE]"></div>
            <div class="h-3.5 w-1/5 rounded bg-[#F4F5EE]"></div>
            <div class="h-5 w-20 rounded-full bg-[#E9EFE0]"></div>
          </div>`
          )
          .join("")}
      </div>
    </div>
  `;
}

export function renderEmptyState({
  title,
  description,
  actionLabel = "",
  actionAttr = "",
}: {
  title: string;
  description: string;
  actionLabel?: string;
  actionAttr?: string;
}): string {
  return `
    <div class="bg-white rounded-2xl border border-[#1F2A1F]/10 p-8 sm:p-10 text-center space-y-3">
      <div class="w-11 h-11 rounded-2xl bg-[#F4F5EE] border border-[#1F2A1F]/10 mx-auto flex items-center justify-center text-[#4A5A2B]">
        <svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
      </div>
      <h3 class="font-serif text-lg font-bold text-[#1F2A1F]">${escapeAdminHtml(title)}</h3>
      <p class="text-xs sm:text-sm text-[#5D6858] max-w-md mx-auto">${escapeAdminHtml(description)}</p>
      ${
        actionLabel
          ? `<div class="pt-2"><button type="button" ${actionAttr} class="px-4 py-2 rounded-xl bg-[#B5C27A] hover:bg-[#9FAD61] text-[#1F2A1F] text-xs font-semibold cursor-pointer">${escapeAdminHtml(actionLabel)}</button></div>`
          : ""
      }
    </div>
  `;
}
