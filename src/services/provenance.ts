/**
 * ARTISAN MARKETPLACE: ED25519 PROVENANCE SEAL & SCANNABLE QR GENERATOR
 * File: src/services/provenance.ts
 *
 * Signs and verifies craft provenance records with Ed25519 (@noble/ed25519)
 * and renders genuine scannable QR codes via the bundled `qrcode` npm package.
 * Only the public key lives in source code; the demo private key lives strictly
 * inside public/data/demo-craftsman.json and is labelled for demo use only.
 */

import * as ed from "@noble/ed25519";
import QRCode from "qrcode";
import { buildFullPath } from "../router.ts";

/** Demo Ed25519 Public Key matching the demo signing key in public/data/demo-craftsman.json */
export const DEMO_PROVENANCE_PUBLIC_KEY_HEX =
  "466845bd0da7a489a6f046e3b2e16c911418a7911c940ec1076a54b62378da42";

export interface ProvenanceRecord {
  productId: string;
  artisanId: string;
  craft: string;
  materials: string[];
  tier: string;
  madeAt: string;
  district: string;
}

export interface SignedProvenanceEnvelope {
  record: ProvenanceRecord;
  signatureHex: string;
  publicKeyHex: string;
  verificationPath: string;
}

const DEMO_PROVENANCE_STORE_KEY = "artisan_demo_provenance_records_v1";

let activeDemoPrivateKeyHex: string | null = null;

export function setDemoSigningPrivateKeyHex(hexKey: string | null | undefined): void {
  activeDemoPrivateKeyHex = hexKey && hexKey.trim().length === 64 ? hexKey.trim() : null;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  if (clean.length % 2 !== 0 || !/^[0-9a-f]*$/.test(clean)) {
    throw new Error("Invalid hex string");
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Deterministic canonical byte serialization of a provenance record so signing
 * and verification match cleanly regardless of key insertion order.
 */
export function canonicalizeProvenanceRecord(record: ProvenanceRecord): string {
  const normalized = {
    artisanId: String(record.artisanId || ""),
    craft: String(record.craft || ""),
    district: String(record.district || ""),
    madeAt: String(record.madeAt || ""),
    materials: (record.materials || []).map((m) => String(m).trim()).filter(Boolean),
    productId: String(record.productId || ""),
    tier: String(record.tier || "T1"),
  };
  return JSON.stringify(normalized);
}

export function buildVerificationUrl(productId: string, signatureHex?: string): string {
  const pathPart = buildFullPath(`/verify/${encodeURIComponent(productId)}`);
  const query = signatureHex ? `?sig=${encodeURIComponent(signatureHex)}` : "";
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}${pathPart}${query}`;
  }
  return `https://madhavagrawal264.github.io${pathPart}${query}`;
}

export async function signProvenanceRecord(
  record: ProvenanceRecord,
  privateKeyHex?: string
): Promise<SignedProvenanceEnvelope> {
  const keyHex = privateKeyHex || activeDemoPrivateKeyHex;
  if (!keyHex) {
    throw new Error("No demo signing key loaded.");
  }
  const privBytes = hexToBytes(keyHex);
  const pubBytes = await ed.getPublicKeyAsync(privBytes);
  const msgBytes = new TextEncoder().encode(canonicalizeProvenanceRecord(record));
  const sigBytes = await ed.signAsync(msgBytes, privBytes);
  const signatureHex = bytesToHex(sigBytes);
  return {
    record,
    signatureHex,
    publicKeyHex: bytesToHex(pubBytes),
    verificationPath: buildVerificationUrl(record.productId, signatureHex),
  };
}

export async function verifyProvenanceRecord(
  record: ProvenanceRecord,
  signatureHex: string,
  publicKeyHex: string = DEMO_PROVENANCE_PUBLIC_KEY_HEX
): Promise<boolean> {
  try {
    if (!signatureHex || signatureHex.length !== 128) return false;
    const msgBytes = new TextEncoder().encode(canonicalizeProvenanceRecord(record));
    const sigBytes = hexToBytes(signatureHex);
    const pubBytes = hexToBytes(publicKeyHex);
    return await ed.verifyAsync(sigBytes, msgBytes, pubBytes);
  } catch {
    return false;
  }
}

export function saveProvenanceEnvelope(envelope: SignedProvenanceEnvelope): void {
  try {
    const existing = loadAllProvenanceEnvelopes();
    existing[envelope.record.productId] = envelope;
    localStorage.setItem(DEMO_PROVENANCE_STORE_KEY, JSON.stringify(existing));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAllProvenanceEnvelopes(): Record<string, SignedProvenanceEnvelope> {
  try {
    const parsed = JSON.parse(localStorage.getItem(DEMO_PROVENANCE_STORE_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function getProvenanceEnvelope(productId: string): SignedProvenanceEnvelope | null {
  const map = loadAllProvenanceEnvelopes();
  return map[productId] || null;
}

export async function renderQrToDataUrl(payloadText: string, width = 220): Promise<string> {
  return QRCode.toDataURL(payloadText, {
    width,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#292929", light: "#FFFFFF" },
  });
}

export async function renderQrToSvgString(payloadText: string, width = 180): Promise<string> {
  return QRCode.toString(payloadText, {
    type: "svg",
    width,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#292929", light: "#FFFFFF" },
  });
}
