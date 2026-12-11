/**
 * Reusable Admin ConfirmDialog Component (supports optional required reason/remarks)
 */

import { escapeAdminHtml } from "./Toast.ts";

export interface ConfirmDialogOptions {
  title: string;
  message: string;
  confirmLabel: string;
  tone?: "danger" | "sage" | "warning";
  requireRemarks?: boolean;
  remarksPlaceholder?: string;
  onConfirm: (remarks: string) => void | Promise<void>;
}

export function openAdminConfirmDialog(opts: ConfirmDialogOptions): void {
  if (typeof document === "undefined") return;
  document.getElementById("admin-confirm-dialog")?.remove();

  const overlay = document.createElement("div");
  overlay.id = "admin-confirm-dialog";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.className = "fixed inset-0 z-[85] bg-[#1F2A1F]/45 backdrop-blur-xs flex items-center justify-center p-4";

  const confirmBtnCls =
    opts.tone === "danger"
      ? "bg-[#C86D51] hover:bg-[#b1593e] text-white"
      : opts.tone === "warning"
        ? "bg-[#7D5817] hover:bg-[#664611] text-white"
        : "bg-[#4A5A2B] hover:bg-[#3a4722] text-white";

  overlay.innerHTML = `
    <div class="bg-white w-full max-w-md rounded-2xl border border-[#1F2A1F]/15 shadow-2xl p-6 space-y-4">
      <div class="flex items-start justify-between gap-3">
        <h3 class="font-serif text-lg font-bold text-[#1F2A1F]">${escapeAdminHtml(opts.title)}</h3>
        <button type="button" id="admin-dlg-close" aria-label="Close dialog" class="w-8 h-8 rounded-lg bg-[#F4F5EE] hover:bg-[#E9EFE0] text-[#1F2A1F] text-sm font-bold cursor-pointer">✕</button>
      </div>
      <p class="text-xs sm:text-sm text-[#5D6858] leading-relaxed">${escapeAdminHtml(opts.message)}</p>
      ${
        opts.requireRemarks
          ? `
        <div class="space-y-1.5">
          <label for="admin-dlg-remarks" class="block text-xs font-semibold text-[#1F2A1F]">Remarks / Reason <span class="text-[#C86D51]">*</span></label>
          <textarea id="admin-dlg-remarks" rows="3" placeholder="${escapeAdminHtml(opts.remarksPlaceholder || "Enter clear verification remarks...")}"
            class="w-full p-3 rounded-xl border border-[#1F2A1F]/15 bg-[#FAFAF5] text-sm text-[#1F2A1F]"></textarea>
          <p id="admin-dlg-error" class="hidden text-xs text-[#C86D51] font-medium"></p>
        </div>
      `
          : ""
      }
      <div class="flex items-center justify-end gap-2.5 pt-2">
        <button type="button" id="admin-dlg-cancel" class="px-4 py-2 rounded-xl border border-[#1F2A1F]/15 bg-white hover:bg-[#F4F5EE] text-[#1F2A1F] text-xs font-semibold cursor-pointer">Cancel</button>
        <button type="button" id="admin-dlg-confirm" class="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${confirmBtnCls}">${escapeAdminHtml(opts.confirmLabel)}</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const close = () => {
    document.removeEventListener("keydown", onKeyDown);
    overlay.remove();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") close();
  };
  document.addEventListener("keydown", onKeyDown);

  overlay.querySelector("#admin-dlg-close")?.addEventListener("click", close);
  overlay.querySelector("#admin-dlg-cancel")?.addEventListener("click", close);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) close();
  });

  const confirmBtn = overlay.querySelector("#admin-dlg-confirm") as HTMLButtonElement | null;
  const remarksInput = overlay.querySelector("#admin-dlg-remarks") as HTMLTextAreaElement | null;
  const errEl = overlay.querySelector("#admin-dlg-error") as HTMLElement | null;

  (remarksInput || confirmBtn)?.focus();

  confirmBtn?.addEventListener("click", async () => {
    const remarks = remarksInput ? remarksInput.value.trim() : "";
    if (opts.requireRemarks && !remarks) {
      if (errEl) {
        errEl.textContent = "Please provide a reason before continuing.";
        errEl.classList.remove("hidden");
      }
      remarksInput?.focus();
      return;
    }
    if (confirmBtn) confirmBtn.disabled = true;
    try {
      await opts.onConfirm(remarks);
      close();
    } catch (err: unknown) {
      if (errEl) {
        errEl.textContent = err instanceof Error ? err.message : "Action failed.";
        errEl.classList.remove("hidden");
      }
      if (confirmBtn) confirmBtn.disabled = false;
    }
  });
}
