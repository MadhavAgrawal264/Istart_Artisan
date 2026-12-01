/**
 * ARTISAN MARKETPLACE: SHG COLLECTIVE POOLING, SAGA REALLOCATION & UPI SPLIT
 * File: src/services/shg.ts
 *
 * Implements Kalakar Mahila SHG's 40-unit pooled order capacity bars,
 * dropout reallocation saga simulation, exact-paise UPI splits, and
 * live Ed25519 provenance /verify/:id page rendering.
 */

import { formatPaiseInr, splitAmountPaise } from "./pricing.ts";
import { getTierBadgeHTML } from "./tiers.ts";
import { t, formatNumber, formatDate, getLocalizedProductField } from "../i18n/index.ts";
import {
  DEMO_PROVENANCE_PUBLIC_KEY_HEX,
  getProvenanceEnvelope,
  ProvenanceRecord,
  renderQrToSvgString,
  verifyProvenanceRecord,
} from "./provenance.ts";

export interface ShgMemberAllocation {
  id: string;
  name: string;
  role: string;
  assignedUnits: number;
  maxCapacity: number;
  dropped: boolean;
}

export interface ShgCollectiveState {
  orderId: string;
  shgName: string;
  totalUnits: number;
  totalAmountPaise: number;
  unitLabel: string;
  demoUpiPayeeVpa: string;
  members: ShgMemberAllocation[];
  sagaLog: string[];
  dropoutSimulated: boolean;
}

function escapeHtml(raw: string): string {
  return String(raw || "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[m] || m));
}

/**
 * Pure deterministic saga reallocation when a peer artisan drops out:
 * distributes dropped units greedily to peers with remaining spare capacity.
 */
export function simulateMemberDropoutSaga(
  state: ShgCollectiveState,
  dropMemberId = "m2"
): ShgCollectiveState {
  const members = state.members.map((m) => ({ ...m }));
  const target = members.find((m) => m.id === dropMemberId && !m.dropped && m.assignedUnits > 0)
    || members.find((m) => !m.dropped && m.id !== "m1" && m.assignedUnits > 0);

  if (!target) {
    return state;
  }

  let remainingToAssign = target.assignedUnits;
  const droppedUnits = target.assignedUnits;
  const droppedName = target.name;
  target.assignedUnits = 0;
  target.dropped = true;

  const peers = members.filter((m) => !m.dropped);
  const movedNames: string[] = [];

  for (const peer of peers) {
    if (remainingToAssign <= 0) break;
    const headroom = Math.max(0, peer.maxCapacity - peer.assignedUnits);
    if (headroom > 0) {
      const take = Math.min(headroom, remainingToAssign);
      peer.assignedUnits += take;
      remainingToAssign -= take;
      movedNames.push(`${peer.name} (+${take})`);
    }
  }

  const sagaLog = [
    t("shgSagaStep1", { name: droppedName, units: droppedUnits, unit: state.unitLabel }),
    t("shgSagaStep2", { units: droppedUnits, unit: state.unitLabel, name: droppedName }),
    t("shgSagaStep3", { reassigned: movedNames.join(", ") }),
    t("shgSagaStep4", { count: peers.length }),
  ];

  return {
    ...state,
    members,
    sagaLog,
    dropoutSimulated: true,
  };
}

export async function renderShgCollectivePanel(
  container: HTMLElement,
  shgState: ShgCollectiveState,
  onSimulateDropout: () => void,
  onResetCollective: () => void
): Promise<void> {
  const activeMembers = shgState.members.filter((m) => !m.dropped && m.assignedUnits > 0);
  const paiseShares = splitAmountPaise(
    shgState.totalAmountPaise,
    activeMembers.map((m) => m.assignedUnits)
  );
  const shareByMemberId = new Map<string, number>();
  activeMembers.forEach((m, idx) => shareByMemberId.set(m.id, paiseShares[idx] || 0));

  const totalAssigned = shgState.members.reduce((sum, m) => sum + m.assignedUnits, 0);
  const upiAmount = (shgState.totalAmountPaise / 100).toFixed(2);
  const upiUri = `upi://pay?pa=${encodeURIComponent(shgState.demoUpiPayeeVpa)}&pn=${encodeURIComponent(
    `DEMO ${shgState.shgName}`
  )}&am=${upiAmount}&cu=INR`;

  let upiQrSvg = "";
  try {
    upiQrSvg = await renderQrToSvgString(upiUri, 128);
  } catch {
    upiQrSvg = "";
  }

  container.innerHTML = `
      <div class="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E4DD] pb-3">
      <div>
        <div class="flex flex-wrap items-center gap-2">
          <h3 class="font-serif text-base sm:text-lg font-bold text-[#292929]">${t("shgPoolingHeading", { name: escapeHtml(shgState.shgName), assigned: formatNumber(totalAssigned), total: formatNumber(shgState.totalUnits), unit: escapeHtml(shgState.unitLabel) })}</h3>
          <span class="px-2.5 py-0.5 rounded-full bg-[#F0EFF5] border border-[#E6E4DD] text-xs font-semibold text-[#292929]">${t("shgProtoBadge")}</span>
        </div>
        <p class="text-xs text-[#5C5C57] mt-0.5">${t("shgSubDesc", { orderId: escapeHtml(shgState.orderId) })}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button type="button" id="btn-shg-simulate-dropout" ${shgState.dropoutSimulated ? "disabled" : ""}
          class="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#556436] hover:bg-[#3F4D22] disabled:opacity-45 text-white text-xs font-semibold cursor-pointer">
          ${t("shgSimulateDropoutBtn")}
        </button>
        ${
          shgState.dropoutSimulated
            ? `<button type="button" id="btn-shg-reset-lots"
                class="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#FAFAF8] border border-[#E6E4DD] hover:bg-[#DCE5C5]/50 text-[#292929] text-xs font-semibold cursor-pointer">
                ${t("shgResetLotsBtn")}
              </button>`
            : ""
        }
      </div>
    </div>

    <!-- Per-member capacity bars -->
    <div class="space-y-2.5">
      ${shgState.members
        .map((m) => {
          const pct = Math.min(100, Math.round((m.assignedUnits / Math.max(1, m.maxCapacity)) * 100));
          const paise = shareByMemberId.get(m.id) || 0;
          return `
            <div class="p-3 rounded-xl border ${m.dropped ? "bg-[#EBC5A9]/35 border-[#EBC5A9]" : "bg-[#FAFAF8] border-[#E6E4DD]"} space-y-1.5">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <strong class="text-[#292929]">${escapeHtml(m.name)}</strong>
                  <span class="text-[#5C5C57]"> · ${escapeHtml(m.role)}</span>
                  ${m.dropped ? `<span class="ml-1.5 px-2 py-0.5 rounded-full bg-[#EBC5A9] text-[#292929] font-bold">${t("shgDroppedBadge")}</span>` : ""}
                </div>
                <div class="font-semibold text-[#292929]">
                  ${t("shgCapLabel", { assigned: formatNumber(m.assignedUnits), max: formatNumber(m.maxCapacity) })} · <span class="text-[#3F4D22]">${formatPaiseInr(paise)}</span>
                </div>
              </div>
              <div class="h-2 rounded-full bg-[#E6E4DD] overflow-hidden">
                <div class="h-full rounded-full ${m.dropped ? "bg-[#EBC5A9]" : "bg-[#B8C77B]"} transition-all" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        })
        .join("")}
    </div>

    ${
      shgState.sagaLog.length > 0
        ? `<div class="p-3.5 rounded-2xl bg-[#DCE5C5]/50 border border-[#B8C77B] space-y-1.5" role="status" aria-live="polite">
            <div class="text-xs font-bold text-[#3F4D22] uppercase">${t("shgSagaHeading")}</div>
            ${shgState.sagaLog.map((line) => `<div class="text-xs text-[#292929]">✓ ${escapeHtml(line)}</div>`).join("")}
          </div>`
        : ""
    }

    <!-- Exact-Paise UPI Split & Demo QR Panel -->
    <div class="p-4 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD] flex flex-col sm:flex-row items-center gap-4">
      <div class="bg-white p-2 rounded-xl border border-[#E6E4DD] shrink-0">${upiQrSvg}</div>
      <div class="flex-1 space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong class="font-serif text-sm text-[#292929]">${t("shgUpiSplitHeading")}</strong>
          <span class="font-mono text-[#3F4D22] font-bold">${t("shgSumLabel", { sum: formatPaiseInr(paiseShares.reduce((a, b) => a + b, 0)) })}</span>
        </div>
        <p class="text-[#5C5C57]">${t("shgSplitDesc", { total: formatPaiseInr(shgState.totalAmountPaise), count: formatNumber(activeMembers.length) })}</p>
        <div class="font-mono text-xs text-[#292929] break-all bg-white p-2 rounded-lg border border-[#E6E4DD]">
          DEMO UPI: ${escapeHtml(shgState.demoUpiPayeeVpa)} · ${upiAmount} INR
        </div>
        <button type="button" disabled
          class="px-4 py-2 rounded-xl bg-[#E6E4DD] text-[#5C5C57] font-semibold text-xs cursor-not-allowed">
          ${t("shgPayDisabledBtn")}
        </button>
      </div>
    </div>
  `;

  document.getElementById("btn-shg-simulate-dropout")?.addEventListener("click", onSimulateDropout);
  document.getElementById("btn-shg-reset-lots")?.addEventListener("click", onResetCollective);
}

/**
 * Renders the public QR provenance verification view (/verify/:id?sig=...).
 */
export async function renderVerifyProvenanceView(params: {
  container: HTMLElement;
  productId: string;
  sigFromUrl: string;
  product: any | null;
  artisan: any | null;
  isDemoMode: boolean;
}): Promise<void> {
  const { container, productId, sigFromUrl, product, artisan, isDemoMode } = params;
  const storedEnv = getProvenanceEnvelope(productId);

  const localizedCraftTitle = product
    ? getLocalizedProductField(product, "title", "titleRegional")
    : t("craftStudioCardFallback");

  const record: ProvenanceRecord | null = storedEnv?.record || (product
    ? {
        productId: String(product.id),
        artisanId: String(product.artisanId || artisan?.id || "artisan-1"),
        craft: localizedCraftTitle,
        materials: Array.isArray(product.materials) ? product.materials : ["Natural Craft Material"],
        tier: String(product.tier || artisan?.tierCode || "T3"),
        madeAt: String(product.madeAt || (product.createdAt ? String(product.createdAt).slice(0, 10) : "2026-11-15")),
        district: String(product.district || [artisan?.districtVillage, product.originState || artisan?.state].filter(Boolean).join(", ") || "India"),
      }
    : null);

  if (!record) {
    container.innerHTML = `
      <div class="text-center py-8 space-y-3">
        <h1 class="font-serif text-2xl font-bold text-[#292929]">${t("verifyNotFoundTitle")}</h1>
        <p class="text-sm text-[#5C5C57]">${t("verifyNotFoundDesc", { id: `<code>${escapeHtml(productId)}</code>` })}</p>
        <a href="/explore" data-route="/explore" class="inline-block px-5 py-2.5 rounded-xl bg-[#B8C77B] text-[#292929] text-sm font-semibold">${t("navExplore")}</a>
      </div>
    `;
    return;
  }

  let tamperEnabled = false;

  const paint = async () => {
    const activeSig = sigFromUrl || storedEnv?.signatureHex || "";
    const activePubKey = storedEnv?.publicKeyHex || DEMO_PROVENANCE_PUBLIC_KEY_HEX;
    const displayCraft = product ? localizedCraftTitle : record.craft;
    const testedRecord: ProvenanceRecord = tamperEnabled
      ? { ...record, materials: [...record.materials, t("verifyTamperedMaterial")] }
      : record;

    const hasSig = Boolean(activeSig);
    const valid = hasSig ? await verifyProvenanceRecord(testedRecord, activeSig, activePubKey) : false;
    const statusBadgeClass = valid
      ? "bg-[#DCE5C5] text-[#3F4D22]"
      : hasSig || tamperEnabled
      ? "bg-[#EBC5A9] text-[#9A3412]"
      : "bg-[#F0EFF5] text-[#292929] border border-[#E6E4DD]";
    const statusBadgeText = valid
      ? t("verifyValidBadge")
      : hasSig || tamperEnabled
      ? t("verifyTamperedBadge")
      : t("verifyNoSigBadge");
    const verifyUrl = `${typeof window !== "undefined" ? window.location.origin : ""}${window.location?.pathname || ""}${activeSig ? `?sig=${encodeURIComponent(activeSig)}` : ""}`;
    let qrSvg = "";
    try {
      qrSvg = await renderQrToSvgString(verifyUrl, 160);
    } catch {
      qrSvg = "";
    }

    container.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E6E4DD] pb-5">
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-3 py-1 rounded-full text-xs font-bold ${statusBadgeClass}">
              ${statusBadgeText}
            </span>
            ${getTierBadgeHTML(record.tier, { showHelpTrigger: true })}
          </div>
          <h1 class="font-serif text-2xl sm:text-3xl font-bold text-[#292929] pt-1">${escapeHtml(displayCraft)}</h1>
          <p class="text-xs sm:text-sm text-[#5C5C57]">
            ${t("verifyCraftedByMeta", {
              name: `<strong class="text-[#292929]">${escapeHtml(artisan?.fullName || t("verifyDefaultMaker"))}</strong>`,
              district: escapeHtml(record.district),
              madeAt: escapeHtml(formatDate(record.madeAt) || record.madeAt),
            })}
          </p>
        </div>
        ${
          isDemoMode || productId.startsWith("demo-")
            ? `<button type="button" id="btn-verify-tamper-toggle"
                class="min-h-[42px] px-4 py-2 rounded-xl border ${
                  tamperEnabled ? "bg-[#EBC5A9] border-[#9A3412] text-[#292929]" : "bg-[#FAFAF8] border-[#E6E4DD] text-[#292929]"
                } text-xs font-bold cursor-pointer shrink-0">
                ${tamperEnabled ? t("verifyResetTamperBtn") : t("verifyTamperBtn")}
              </button>`
            : ""
        }
      </div>

      <div class="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        <div class="md:col-span-4 p-4 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD] text-center space-y-2.5">
          <div class="inline-block bg-white p-2 rounded-xl border border-[#E6E4DD]">${qrSvg}</div>
          <div class="text-xs font-semibold text-[#292929]">${t("verifyQrTitle")}</div>
          <div class="font-mono text-xs text-[#5C5C57] break-all">${escapeHtml(activeSig ? `${activeSig.slice(0, 22)}...${activeSig.slice(-12)}` : t("verifyNoSigParam"))}</div>
        </div>

        <div class="md:col-span-8 space-y-4">
          <div class="p-4 rounded-2xl bg-[#FAFAF8] border border-[#E6E4DD] space-y-1.5">
            <div class="text-xs font-bold uppercase text-[#3F4D22]">${t("verifyMaterialsHeading")}</div>
            <div class="text-sm text-[#292929] font-medium">${escapeHtml(testedRecord.materials.join(" · "))}</div>
          </div>

          <div class="space-y-2">
            <div class="text-xs font-bold uppercase text-[#5C5C57]">${t("verifyTimelineHeading")}</div>
            <ol class="space-y-2 text-xs">
              <li class="p-3 rounded-xl bg-[#FAFAF8] border border-[#E6E4DD]">${t("verifyStep1", { district: escapeHtml(record.district), madeAt: escapeHtml(formatDate(record.madeAt) || record.madeAt) })}</li>
              <li class="p-3 rounded-xl bg-[#FAFAF8] border border-[#E6E4DD]">${t("verifyStep2", { tier: escapeHtml(record.tier) })}</li>
              <li class="p-3 rounded-xl ${valid ? "bg-[#DCE5C5]/50 border-[#B8C77B]" : "bg-[#EBC5A9]/50 border-[#EBC5A9]"}">
                ${valid ? t("verifyStep3Valid") : t("verifyStep3Invalid")}
              </li>
            </ol>
          </div>
        </div>
      </div>
    `;

    document.getElementById("btn-verify-tamper-toggle")?.addEventListener("click", () => {
      tamperEnabled = !tamperEnabled;
      paint();
    });
  };

  await paint();
}
