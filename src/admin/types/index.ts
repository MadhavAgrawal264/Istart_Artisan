/**
 * ARTISAN ADMIN PORTAL — Core Domain Types
 * Structured for zero-friction Firebase Auth & Firestore adapter swap later.
 */

export type AdminRole = "super_admin" | "verification_officer" | "support";

export type EntityType =
  | "artisan"
  | "shg"
  | "csc"
  | "gram_panchayat"
  | "ngo"
  | "handicraft_office";

export type EntityStatus = "Pending" | "Verified" | "Rejected" | "Suspended";

export type AuditActionType =
  | "LOGIN"
  | "LOGOUT"
  | "APPROVE"
  | "REJECT"
  | "SUSPEND"
  | "REACTIVATE"
  | "DELETE";

export interface AdminUser {
  id: string; // e.g. ADM-001
  loginId: string; // e.g. admin264@id
  fullName: string;
  role: AdminRole;
  designation: string;
  districtScope: string;
  isDemoOnly: true;
}

export interface AdminSession {
  admin: AdminUser;
  issuedAt: number;
  expiresAt: number;
}

export interface LinkedEntityRef {
  type: EntityType;
  id: string;
  name: string;
  relation: string;
}

export interface EntityDocumentPlaceholder {
  id: string;
  title: string;
  documentCode: string;
  verified: boolean;
  uploadedOn: string;
}

export interface EntityTimelineItem {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  note?: string;
}

export interface AdminEntityRecord {
  id: string;
  type: EntityType;
  name: string;
  district: string;
  block: string;
  contact: string;
  email: string;
  status: EntityStatus;
  registeredOn: string;
  remarks?: string;
  // Type-specific fields
  craft?: string;
  gender?: "Female" | "Male";
  experienceYears?: number;
  artisanCode?: string;
  memberCount?: number;
  leaderName?: string;
  shgFormationYear?: number;
  cscCode?: string;
  vleName?: string;
  monthlyAssistedCount?: number;
  panchayatCode?: string;
  sarpanchName?: string;
  villagesCovered?: number;
  ngoRegNo?: string;
  focusArea?: string;
  activeClusters?: number;
  officeCode?: string;
  officerInCharge?: string;
  jurisdictionDistricts?: string[];
  linkedEntities: LinkedEntityRef[];
  documents: EntityDocumentPlaceholder[];
  timeline: EntityTimelineItem[];
}

export interface EntityFilterParams {
  search?: string;
  district?: string;
  status?: EntityStatus | "All";
  sortBy?: "registeredOn" | "name" | "district" | "status";
  sortDir?: "asc" | "desc";
}

export interface AuditLogEntry {
  id: string;
  adminId: string;
  adminName: string;
  adminRole: AdminRole;
  action: AuditActionType;
  targetType: EntityType | "auth";
  targetId: string;
  targetName: string;
  remarks?: string;
  timestamp: string;
}

export interface AdminStatsSummary {
  countsByType: Record<EntityType, number>;
  countsByStatus: Record<EntityStatus, number>;
  pendingVerifications: number;
  registrationsOverTime: Array<{ month: string; count: number }>;
  artisansByDistrict: Array<{ district: string; count: number }>;
  artisansByCraft: Array<{ craft: string; count: number }>;
  needsAttention: AdminEntityRecord[];
  recentActivity: AuditLogEntry[];
}

export interface EntityColumnConfig {
  key: string;
  label: string;
  sortable?: boolean;
  render?: (row: AdminEntityRecord) => string;
}

export interface EntityModuleConfig {
  type: EntityType;
  singularLabel: string;
  pluralLabel: string;
  subtitle: string;
  idPrefix: string;
  specificFields: Array<{ key: keyof AdminEntityRecord; label: string }>;
  columns: EntityColumnConfig[];
}
