/**
 * Reusable Admin HTML Escaping & Toast Notification Component
 */

export function escapeAdminHtml(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type AdminToastTone = "success" | "warning" | "error" | "info";

export function showAdminToast(message: string, tone: AdminToastTone = "info", durationMs = 3600): void {
  if (typeof document === "undefined") return;
  let host = document.getElementById("admin-toast-host");
  if (!host) {
    host = document.createElement("div");
    host.id = "admin-toast-host";
    host.className = "fixed bottom-5 right-5 z-[90] flex flex-col gap-2 max-w-sm pointer-events-none";
    document.body.appendChild(host);
  }

  const toneClasses: Record<AdminToastTone, string> = {
    success: "bg-[#E9EFE0] border-[#9FAD61] text-[#1F2A1F]",
    warning: "bg-[#FBF3E4] border-[#D6B97A] text-[#1F2A1F]",
    error: "bg-[#FCEBE6] border-[#C86D51] text-[#1F2A1F]",
    info: "bg-white border-[#1F2A1F]/15 text-[#1F2A1F]",
  };

  const toast = document.createElement("div");
  toast.setAttribute("role", "status");
  toast.className = `pointer-events-auto px-4 py-3 rounded-xl border shadow-lg text-xs sm:text-sm font-medium transition-all ${toneClasses[tone]}`;
  toast.textContent = message;
  host.appendChild(toast);

  window.setTimeout(() => {
    toast.style.opacity = "0";
    window.setTimeout(() => toast.remove(), 220);
  }, durationMs);
}
