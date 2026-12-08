
"use client";

import { supabase } from "@/lib/supabase/client";

import {
  reportReasons,
  reportsKey,
  reviewKey,
  verificationKey,
  reviewCategories,
  parseReports,
  parseReview,
  parseChecklist,
  reviewSummary,
  type ReportReason,
  type ReviewKind,
  type ReviewDraft,
  type Scores,
} from "@/lib/trustPlan";

// ============================================
// 1. BACKEND VERİ MODELLERİ
// ============================================

export type ReportTargetKind =
  | "room"
  | "user"
  | "general";

export type ReportStatus =
  | "pending"
  | "reviewing"
  | "resolved"
  | "dismissed"
  | "withdrawn";

export type ModerationStatus =
  | "reviewing"
  | "resolved"
  | "dismissed";

export type VerificationStatus =
  | "unverified"
  | "pending"
  | "verified"
  | "rejected"
  | "revoked";

export type VerificationDecision =
  | "verified"
  | "rejected"
  | "revoked";

export type ReviewStatus =
  | "draft"
  | "pending"
  | "published"
  | "rejected"
  | "withdrawn";

export type ReportTarget =
  | {
      kind: "room";
      roomId: string;
    }
  | {
      kind: "user";
      userId: string;
    }
  | {
      kind: "general";
      label: string;
    };

export type CloudReportDraft = {
  target: ReportTarget;
  reason: ReportReason;
  details: string;
};

export type CloudSafetyReport = {
  id: string;
  reporterId: string;
  targetKind: ReportTargetKind;
  targetRoomId: string | null;
  targetUserId: string | null;
  targetLabel: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  resolution: string;
  assignedModeratorId: string | null;
  revision: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
};

export type CloudReportHistory = {
  id: string;
  reportId: string;
  revision: number;
  snapshot: CloudSafetyReport;
  changedBy: string | null;
  createdAt: string;
};

export type CloudUserBlock = {
  blockerId: string;
  blockedId: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CloudRoomVerification = {
  roomId: string;
  hostId: string;
  status: VerificationStatus;
  checklist: boolean[];
  hostNote: string;
  moderatorNote: string;
  reviewedBy: string | null;
  revision: number;
  submittedAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PublicRoomVerification = {
  roomId: string;
  verified: boolean;
  verifiedAt: string | null;
};

export type CloudTrustReview = ReviewDraft & {
  id: string;
  reviewerId: string;
  kind: ReviewKind;
  roomId: string | null;
  targetUserId: string | null;
  rentalRequestId: string | null;
  verifiedStay: boolean;
  status: ReviewStatus;
  revision: number;
  createdAt: string;
  updatedAt: string;
};

export type SafetyAuditEntry = {
  id: string;
  entityKind: "block" | "verification";
  entityKey: string;
  snapshot: Record<string, unknown>;
  changedBy: string | null;
  createdAt: string;
};

export type SafetyLegacyArchive = {
  id: string;
  sourceKey: string;
  rawData: string;
  createdAt: string;
};

export type LegacySafetyEntry =
  | {
      kind: "reports";
      key: string;
      rawData: string;
    }
  | {
      kind: "review";
      key: string;
      targetId: number;
      reviewKind: ReviewKind;
      rawData: string;
    }
  | {
      kind: "verification";
      key: string;
      roomId: number;
      rawData: string;
    };

export type SafetyMigrationResult = {
  processed: number;
  archiveIds: string[];
  backupKeys: string[];
};

export type SafetyRoom = {
  id: string;
  title: string;
  city: string;
  hostId: string;
  status: string;
  isDemo: boolean;
};

export type SafetyWorkspace = {
  userId: string;
  isModerator: boolean;
  reports: CloudSafetyReport[];
  blocks: CloudUserBlock[];
  verifications: CloudRoomVerification[];
  reviews: CloudTrustReview[];
  ownedRooms: SafetyRoom[];
};

export type ModerationWorkspace = {
  reports: CloudSafetyReport[];
  verifications: CloudRoomVerification[];
  reviews: CloudTrustReview[];
};

// ============================================
// 2. SUPABASE SATIR MODELLERİ
// ============================================

type ReportRow = {
  id: string;
  reporter_id: string;
  target_kind: ReportTargetKind;
  target_room_id: string | null;
  target_user_id: string | null;
  target_label: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  resolution: string;
  assigned_moderator_id: string | null;
  revision: number | string;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
};

type ReportHistoryRow = {
  id: string;
  report_id: string;
  revision: number | string;
  snapshot: ReportRow;
  changed_by: string | null;
  created_at: string;
};

type BlockRow = {
  blocker_id: string;
  blocked_id: string;
  active: boolean;
  created_at: string;
  updated_at: string;
};

type VerificationRow = {
  room_id: string;
  host_id: string;
  status: VerificationStatus;
  checklist: boolean[];
  host_note: string;
  moderator_note: string;
  reviewed_by: string | null;
  revision: number | string;
  submitted_at: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
};

type ReviewRow = {
  id: string;
  reviewer_id: string;
  kind: ReviewKind;
  room_id: string | null;
  target_user_id: string | null;
  rental_request_id: string | null;
  scores: Scores;
  comment: string;
  period: string;
  verified_stay: boolean;
  status: ReviewStatus;
  revision: number | string;
  created_at: string;
  updated_at: string;
};

type AuditRow = {
  id: string;
  entity_kind: "block" | "verification";
  entity_key: string;
  snapshot: Record<string, unknown>;
  changed_by: string | null;
  created_at: string;
};

type LegacyRow = {
  id: string;
  source_key: string;
  raw_data: string;
  created_at: string;
};

type RoomRow = {
  id: string;
  title: string;
  city: string;
  owner_id: string;
  status: string;
  is_demo: boolean;
};

// ============================================
// 3. SABİTLER
// ============================================

const REPORT_COLUMNS =
  "id,reporter_id,target_kind,target_room_id,target_user_id,target_label,reason,details,status,resolution,assigned_moderator_id,revision,created_at,updated_at,resolved_at";

const HISTORY_COLUMNS =
  "id,report_id,revision,snapshot,changed_by,created_at";

const BLOCK_COLUMNS =
  "blocker_id,blocked_id,active,created_at,updated_at";

const VERIFICATION_COLUMNS =
  "room_id,host_id,status,checklist,host_note,moderator_note,reviewed_by,revision,submitted_at,verified_at,created_at,updated_at";

const REVIEW_COLUMNS =
  "id,reviewer_id,kind,room_id,target_user_id,rental_request_id,scores,comment,period,verified_stay,status,revision,created_at,updated_at";

const AUDIT_COLUMNS =
  "id,entity_kind,entity_key,snapshot,changed_by,created_at";

const LEGACY_COLUMNS =
  "id,source_key,raw_data,created_at";

const ROOM_COLUMNS =
  "id,title,city,owner_id,status,is_demo";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const REVIEW_KEY_PATTERN =
  /^rooma:review-draft:v1:(room|roommate|host):([0-9]+)$/;

const VERIFICATION_KEY_PATTERN =
  /^rooma:verification-preparation:v1:([0-9]+)$/;

const REPORT_STATUSES: ReportStatus[] = [
  "pending",
  "reviewing",
  "resolved",
  "dismissed",
  "withdrawn",
];

const VERIFICATION_STATUSES: VerificationStatus[] = [
  "unverified",
  "pending",
  "verified",
  "rejected",
  "revoked",
];

const REVIEW_STATUSES: ReviewStatus[] = [
  "draft",
  "pending",
  "published",
  "rejected",
  "withdrawn",
];

const DEMO_ROOM_IDS = new Set([
  "b8f0dc11-0000-4000-8000-000000000001",
  "b8f0dc11-0000-4000-8000-000000000002",
  "b8f0dc11-0000-4000-8000-000000000003",
]);

const PAGE_SIZE = 100;

const MAX_ARCHIVE_BYTES = 2_097_152;

export const CLOUD_TRUST_EVENT =
  "rooma:cloud-trust-change";

// ============================================
// 4. OTURUM DOĞRULAMA
// ============================================

async function requireUser(
  expectedUserId?: string
): Promise<string> {
  const { data, error } =
    await supabase.auth.getUser();

  if (error) {
    throw new Error(error.message);
  }

  if (!data.user) {
    throw new Error("Authentication required.");
  }

  if (
    expectedUserId &&
    data.user.id !== expectedUserId
  ) {
    throw new Error(
      "Account changed. Please retry."
    );
  }

  return data.user.id;
}

// ============================================
// 5. TEMEL VERİ DOĞRULAMA
// ============================================

function requireUuid(value: string): string {
  if (
    typeof value !== "string" ||
    !UUID_PATTERN.test(value)
  ) {
    throw new Error("Invalid UUID.");
  }

  return value.toLowerCase();
}

function nullableUuid(
  value: string | null
): string | null {
  return value === null
    ? null
    : requireUuid(value);
}

function requireRevision(
  value: number | string,
  allowZero = false
): number {
  const revision = Number(value);

  if (
    !Number.isSafeInteger(revision) ||
    revision < (allowZero ? 0 : 1)
  ) {
    throw new Error("Invalid revision.");
  }

  return revision;
}

function requireText(
  value: string,
  maximum: number,
  minimum = 0
): string {
  if (typeof value !== "string") {
    throw new Error("Invalid text value.");
  }

  const text = value.trim();

  const length = Array.from(text).length;

  if (
    length < minimum ||
    length > maximum
  ) {
    throw new Error(
      `Text must contain between ${minimum} and ${maximum} characters.`
    );
  }

  return text;
}

function requireReason(
  reason: ReportReason
): ReportReason {
  if (!reportReasons.includes(reason)) {
    throw new Error("Invalid report reason.");
  }

  return reason;
}

function requireReportStatus(
  status: ReportStatus
): ReportStatus {
  if (!REPORT_STATUSES.includes(status)) {
    throw new Error("Unknown report status.");
  }

  return status;
}

function requireVerificationStatus(
  status: VerificationStatus
): VerificationStatus {
  if (!VERIFICATION_STATUSES.includes(status)) {
    throw new Error(
      "Unknown verification status."
    );
  }

  return status;
}

function requireReviewKind(
  kind: ReviewKind
): ReviewKind {
  if (
    kind !== "room" &&
    kind !== "roommate" &&
    kind !== "host"
  ) {
    throw new Error("Invalid review kind.");
  }

  return kind;
}

function requireChecklist(
  checklist: boolean[],
  mustBeComplete = false
): boolean[] {
  if (
    !Array.isArray(checklist) ||
    checklist.length !== 3 ||
    !checklist.every(
      (value) => typeof value === "boolean"
    )
  ) {
    throw new Error(
      "Invalid verification checklist."
    );
  }

  if (
    mustBeComplete &&
    !checklist.every(Boolean)
  ) {
    throw new Error(
      "Complete the verification preparation checklist."
    );
  }

  return [...checklist];
}

function unwrapRpc<T>(
  value: unknown
): T {
  const row = Array.isArray(value)
    ? value.length === 1
      ? value[0]
      : null
    : value;

  if (!row || typeof row !== "object") {
    throw new Error(
      "Database result could not be verified."
    );
  }

  return row as T;
}

// ============================================
// 6. ŞİKAYET TASLAĞI DOĞRULAMA
// ============================================

export function validateReportDraft(
  draft: CloudReportDraft
): CloudReportDraft {
  if (!draft || !draft.target) {
    throw new Error("Invalid report draft.");
  }

  const reason =
    requireReason(draft.reason);

  const details =
    requireText(draft.details, 1000, 1);

  let target: ReportTarget;

  switch (draft.target.kind) {
    case "room":
      target = {
        kind: "room",
        roomId: requireUuid(
          draft.target.roomId
        ),
      };
      break;

    case "user":
      target = {
        kind: "user",
        userId: requireUuid(
          draft.target.userId
        ),
      };
      break;

    case "general":
      target = {
        kind: "general",
        label: requireText(
          draft.target.label,
          160,
          1
        ),
      };
      break;

    default:
      throw new Error(
        "Invalid report target."
      );
  }

  return {
    target,
    reason,
    details,
  };
}

export function isValidReportDraft(
  draft: CloudReportDraft
): boolean {
  try {
    validateReportDraft(draft);
    return true;
  } catch {
    return false;
  }
}

// ============================================
// 7. DEĞERLENDİRME PUANI DOĞRULAMA
// ============================================

// Orijinal trustPlan.ts puanlama
// kategorileri kullanılır.
//
// 0: Değerlendirilmedi.
// 1-5: Geçerli değerlendirme puanı.

export function validateTrustScores(
  scores: Scores,
  kind: ReviewKind,
  requireRatedCategory = false
): Scores {
  const checkedKind =
    requireReviewKind(kind);

  if (
    !scores ||
    typeof scores !== "object" ||
    Array.isArray(scores)
  ) {
    throw new Error("Invalid review scores.");
  }

  const allowed = new Set<string>(
    reviewCategories[checkedKind]
  );

  for (const [key, value] of Object.entries(scores)) {
    if (
      !allowed.has(key) ||
      typeof value !== "number" ||
      !Number.isInteger(value) ||
      value < 0 ||
      value > 5
    ) {
      throw new Error(
        "Invalid review score."
      );
    }
  }

  const result: Scores = {};

  for (const key of reviewCategories[checkedKind]) {
    const value = scores[key];

    if (typeof value === "number") {
      result[key] = value;
    }
  }

  if (
    requireRatedCategory &&
    reviewSummary(
      result,
      checkedKind
    ).count === 0
  ) {
    throw new Error(
      "Rate at least one review category."
    );
  }

  return result;
}

export function validateTrustReview(
  draft: ReviewDraft,
  kind: ReviewKind,
  requireRatedCategory = false
): ReviewDraft {
  return {
    scores: validateTrustScores(
      draft.scores,
      kind,
      requireRatedCategory
    ),

    comment: requireText(
      draft.comment,
      1500
    ),

    period: requireText(
      draft.period,
      80
    ),
  };
}

// ============================================
// 8. SUPABASE MODEL DÖNÜŞÜMLERİ
// ============================================

function fromReportRow(
  row: ReportRow
): CloudSafetyReport {
  if (
    row.target_kind !== "room" &&
    row.target_kind !== "user" &&
    row.target_kind !== "general"
  ) {
    throw new Error(
      "Unknown report target kind."
    );
  }

  return {
    id: requireUuid(row.id),

    reporterId:
      requireUuid(row.reporter_id),

    targetKind:
      row.target_kind,

    targetRoomId:
      nullableUuid(row.target_room_id),

    targetUserId:
      nullableUuid(row.target_user_id),

    targetLabel:
      row.target_label,

    reason:
      requireReason(row.reason),

    details:
      row.details,

    status:
      requireReportStatus(row.status),

    resolution:
      row.resolution,

    assignedModeratorId:
      nullableUuid(
        row.assigned_moderator_id
      ),

    revision:
      requireRevision(row.revision),

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,

    resolvedAt:
      row.resolved_at,
  };
}

function fromReportHistoryRow(
  row: ReportHistoryRow
): CloudReportHistory {
  const snapshot =
    fromReportRow(row.snapshot);

  const revision =
    requireRevision(row.revision);

  if (
    snapshot.id !== row.report_id ||
    snapshot.revision !== revision
  ) {
    throw new Error(
      "Report history could not be verified."
    );
  }

  return {
    id: row.id,
    reportId: row.report_id,
    revision,
    snapshot,
    changedBy: row.changed_by,
    createdAt: row.created_at,
  };
}

function fromBlockRow(
  row: BlockRow
): CloudUserBlock {
  if (typeof row.active !== "boolean") {
    throw new Error("Invalid block status.");
  }

  return {
    blockerId:
      requireUuid(row.blocker_id),

    blockedId:
      requireUuid(row.blocked_id),

    active:
      row.active,

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

function fromVerificationRow(
  row: VerificationRow
): CloudRoomVerification {
  return {
    roomId:
      requireUuid(row.room_id),

    hostId:
      requireUuid(row.host_id),

    status:
      requireVerificationStatus(row.status),

    checklist:
      requireChecklist(row.checklist),

    hostNote:
      row.host_note,

    moderatorNote:
      row.moderator_note,

    reviewedBy:
      nullableUuid(row.reviewed_by),

    revision:
      requireRevision(row.revision),

    submittedAt:
      row.submitted_at,

    verifiedAt:
      row.verified_at,

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

function fromReviewRow(
  row: ReviewRow
): CloudTrustReview {
  const kind =
    requireReviewKind(row.kind);

  if (!REVIEW_STATUSES.includes(row.status)) {
    throw new Error("Unknown review status.");
  }

  return {
    id: requireUuid(row.id),

    reviewerId:
      requireUuid(row.reviewer_id),

    kind,

    roomId:
      nullableUuid(row.room_id),

    targetUserId:
      nullableUuid(row.target_user_id),

    rentalRequestId:
      nullableUuid(row.rental_request_id),

    scores:
      validateTrustScores(
        row.scores,
        kind
      ),

    comment:
      row.comment,

    period:
      row.period,

    verifiedStay:
      row.verified_stay,

    status:
      row.status,

    revision:
      requireRevision(row.revision),

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

function fromAuditRow(
  row: AuditRow
): SafetyAuditEntry {
  return {
    id: row.id,
    entityKind: row.entity_kind,
    entityKey: row.entity_key,
    snapshot: row.snapshot,
    changedBy: row.changed_by,
    createdAt: row.created_at,
  };
}

function fromLegacyRow(
  row: LegacyRow
): SafetyLegacyArchive {
  return {
    id: row.id,
    sourceKey: row.source_key,
    rawData: row.raw_data,
    createdAt: row.created_at,
  };
}

function fromRoomRow(
  row: RoomRow
): SafetyRoom {
  const id = requireUuid(row.id);

  return {
    id,
    title: row.title,
    city: row.city,

    hostId:
      requireUuid(row.owner_id),

    status:
      row.status,

    isDemo:
      Boolean(row.is_demo) ||
      DEMO_ROOM_IDS.has(id),
  };
}

// ============================================
// 9. SAYFALANMIŞ VERİ OKUMA
// ============================================

type PageResult<T> = {
  data: T[] | null;
  error: { message: string } | null;
};

async function readAllPages<T>(
  fetchPage: (
    from: number,
    to: number
  ) => PromiseLike<PageResult<T>>
): Promise<T[]> {
  const rows: T[] = [];

  let offset = 0;

  while (true) {
    const { data, error } =
      await fetchPage(
        offset,
        offset + PAGE_SIZE - 1
      );

    if (error) {
      throw new Error(error.message);
    }

    const page = data ?? [];

    rows.push(...page);

    if (page.length < PAGE_SIZE) {
      return rows;
    }

    offset += PAGE_SIZE;
  }
}

// ============================================
// 10. CLOUD DEĞİŞİKLİK BİLDİRİMİ
// ============================================

export function notifyTrustChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new Event(CLOUD_TRUST_EVENT)
    );
  }
}

export function subscribeCloudTrust(
  callback: () => void
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  window.addEventListener(
    CLOUD_TRUST_EVENT,
    callback
  );

  return () => {
    window.removeEventListener(
      CLOUD_TRUST_EVENT,
      callback
    );
  };
}

// ============================================
// 11. MODERATÖR YETKİ KONTROLÜ
// ============================================

export async function isSafetyModerator(
  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(expectedUserId);

  const { data, error } =
    await supabase.rpc(
      "rooma_is_safety_moderator"
    );

  if (error) {
    throw new Error(error.message);
  }

  await requireUser(userId);

  return data === true;
}

async function requireModerator(
  expectedUserId?: string
): Promise<string> {
  const userId =
    await requireUser(expectedUserId);

  if (!(await isSafetyModerator(userId))) {
    throw new Error(
      "Moderator access required."
    );
  }

  return userId;
}

// ============================================
// 12. GERÇEK İLAN BİLGİLERİ
// ============================================

export async function getSafetyRoom(
  roomId: string
): Promise<SafetyRoom> {
  const { data, error } =
    await supabase
      .from("rooms")
      .select(ROOM_COLUMNS)
      .eq("id", requireUuid(roomId))
      .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error("Listing unavailable.");
  }

  return fromRoomRow(
    data as RoomRow
  );
}

export async function getMySafetyRooms(
  expectedUserId?: string
): Promise<SafetyRoom[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows = await readAllPages<RoomRow>(
    (from, to) =>
      supabase
        .from("rooms")
        .select(ROOM_COLUMNS)
        .eq("owner_id", userId)
        .order("created_at", {
          ascending: false,
        })
        .order("id")
        .range(from, to)
  );

  await requireUser(userId);

  return rows
    .map(fromRoomRow)
    .filter((room) => !room.isDemo);
}

// ============================================
// 13. KULLANICININ ŞİKAYETLERİ
// ============================================

export async function getMySafetyReports(
  expectedUserId?: string
): Promise<CloudSafetyReport[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows = await readAllPages<ReportRow>(
    (from, to) =>
      supabase
        .from("safety_reports")
        .select(REPORT_COLUMNS)
        .eq("reporter_id", userId)
        .order("created_at", {
          ascending: false,
        })
        .order("id")
        .range(from, to)
  );

  await requireUser(userId);

  return rows.map(fromReportRow);
}

// ============================================
// 14. TEK ŞİKAYET KAYDINI GETİR
// ============================================

// Erişim kontrolü Supabase RLS
// tarafından gerçekleştirilir.
//
// Normal kullanıcı yalnızca kendi
// şikayetini okuyabilir.

export async function getSafetyReport(
  reportId: string,
  expectedUserId?: string
): Promise<CloudSafetyReport> {
  const userId =
    await requireUser(expectedUserId);

  const { data, error } =
    await supabase
      .from("safety_reports")
      .select(REPORT_COLUMNS)
      .eq("id", requireUuid(reportId))
      .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error("Report unavailable.");
  }

  const report =
    fromReportRow(data as ReportRow);

  if (
    report.reporterId !== userId &&
    !(await isSafetyModerator(userId))
  ) {
    throw new Error("Report access denied.");
  }

  await requireUser(userId);

  return report;
}

// ============================================
// 15. GERÇEK ŞİKAYET GÖNDER
// ============================================

export async function createCloudSafetyReport(
  draft: CloudReportDraft,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudSafetyReport> {
  if (!confirmed) {
    throw new Error(
      "Report submission requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const checked =
    validateReportDraft(draft);

  if (
    checked.target.kind === "user" &&
    checked.target.userId === userId
  ) {
    throw new Error(
      "You cannot report your own account."
    );
  }

  if (
    checked.target.kind === "room" &&
    DEMO_ROOM_IDS.has(
      checked.target.roomId
    )
  ) {
    throw new Error(
      "Demo listings do not accept real reports."
    );
  }

  const { data, error } =
    await supabase.rpc(
      "rooma_create_safety_report",
      {
        p_target_kind:
          checked.target.kind,

        p_reason:
          checked.reason,

        p_details:
          checked.details,

        p_target_room_id:
          checked.target.kind === "room"
            ? checked.target.roomId
            : null,

        p_target_user_id:
          checked.target.kind === "user"
            ? checked.target.userId
            : null,

        p_target_label:
          checked.target.kind === "general"
            ? checked.target.label
            : "",
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved = fromReportRow(
    unwrapRpc<ReportRow>(data)
  );

  if (
    saved.reporterId !== userId ||
    saved.targetKind !== checked.target.kind ||
    saved.reason !== checked.reason ||
    saved.details !== checked.details ||
    !isActiveSafetyReport(saved)
  ) {
    throw new Error(
      "Report result could not be verified."
    );
  }

  if (
    checked.target.kind === "room" &&
    saved.targetRoomId !== checked.target.roomId
  ) {
    throw new Error("Unexpected report target.");
  }

  if (
    checked.target.kind === "user" &&
    saved.targetUserId !== checked.target.userId
  ) {
    throw new Error("Unexpected report target.");
  }

  if (
    checked.target.kind === "general" &&
    saved.targetLabel !== checked.target.label
  ) {
    throw new Error("Unexpected report subject.");
  }

  await requireUser(userId);

  notifyTrustChange();

  return saved;
}

// ============================================
// 16. AKTİF ŞİKAYET DURUMU
// ============================================

export function isActiveSafetyReport(
  report: CloudSafetyReport
): boolean {
  return (
    report.status === "pending" ||
    report.status === "reviewing"
  );
}

export function canWithdrawSafetyReport(
  report: CloudSafetyReport,
  userId: string
): boolean {
  return (
    report.reporterId === userId &&
    isActiveSafetyReport(report)
  );
}

// ============================================
// 17. ŞİKAYETİ GERİ ÇEK
// ============================================

export async function withdrawCloudSafetyReport(
  reportId: string,
  expectedRevision: number,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudSafetyReport> {
  if (!confirmed) {
    throw new Error(
      "Report withdrawal requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const report =
    await getSafetyReport(reportId, userId);

  const revision =
    requireRevision(expectedRevision);

  if (
    report.revision !== revision ||
    !canWithdrawSafetyReport(
      report,
      userId
    )
  ) {
    throw new Error(
      "Report changed or withdrawal is unavailable."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_withdraw_safety_report",
      {
        p_report_id: report.id,
        p_expected_revision: revision,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved = fromReportRow(
    unwrapRpc<ReportRow>(data)
  );

  if (
    saved.id !== report.id ||
    saved.reporterId !== userId ||
    saved.status !== "withdrawn" ||
    saved.revision !== revision + 1
  ) {
    throw new Error(
      "Report withdrawal could not be verified."
    );
  }

  await requireUser(userId);

  notifyTrustChange();

  return saved;
}

// ============================================
// 18. ŞİKAYET DEĞİŞİKLİK GEÇMİŞİ
// ============================================

export async function getSafetyReportHistory(
  reportId: string,
  expectedUserId?: string
): Promise<CloudReportHistory[]> {
  const userId =
    await requireUser(expectedUserId);

  const report =
    await getSafetyReport(reportId, userId);

  const rows =
    await readAllPages<ReportHistoryRow>(
      (from, to) =>
        supabase
          .from("safety_report_history")
          .select(HISTORY_COLUMNS)
          .eq("report_id", report.id)
          .order("revision", {
            ascending: false,
          })
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows.map(fromReportHistoryRow);
}

// ============================================
// 19. MODERATÖR ŞİKAYET LİSTESİ
// ============================================

export async function getModerationReports(
  expectedUserId?: string,
  activeOnly = true
): Promise<CloudSafetyReport[]> {
  const userId =
    await requireModerator(expectedUserId);

  const rows = await readAllPages<ReportRow>(
    (from, to) => {
      let query = supabase
        .from("safety_reports")
        .select(REPORT_COLUMNS);

      if (activeOnly) {
        query = query.in(
          "status",
          ["pending", "reviewing"]
        );
      }

      return query
        .order("created_at", {
          ascending: true,
        })
        .order("id")
        .range(from, to);
    }
  );

  await requireModerator(userId);

  return rows.map(fromReportRow);
}

// ============================================
// 20. MODERATÖR ŞİKAYET KARARI
// ============================================

export async function moderateSafetyReport(
  reportId: string,
  status: ModerationStatus,
  resolution: string,
  expectedRevision: number,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudSafetyReport> {
  if (!confirmed) {
    throw new Error(
      "Moderation requires confirmation."
    );
  }

  const userId =
    await requireModerator(expectedUserId);

  if (
    status !== "reviewing" &&
    status !== "resolved" &&
    status !== "dismissed"
  ) {
    throw new Error(
      "Invalid moderation status."
    );
  }

  const note = requireText(
    resolution,
    1000,
    status === "reviewing" ? 0 : 1
  );

  const report =
    await getSafetyReport(reportId, userId);

  const revision =
    requireRevision(expectedRevision);

  if (
    report.revision !== revision ||
    !isActiveSafetyReport(report)
  ) {
    throw new Error(
      "Report changed or is already closed."
    );
  }

  if (
    report.reporterId === userId ||
    report.targetUserId === userId
  ) {
    throw new Error(
      "Moderation conflict of interest."
    );
  }

  if (report.targetRoomId) {
    const room =
      await getSafetyRoom(
        report.targetRoomId
      );

    if (room.hostId === userId) {
      throw new Error(
        "Moderation conflict of interest."
      );
    }
  }

  await requireModerator(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_moderate_safety_report",
      {
        p_report_id: report.id,
        p_status: status,
        p_resolution: note,
        p_expected_revision: revision,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved = fromReportRow(
    unwrapRpc<ReportRow>(data)
  );

  if (
    saved.id !== report.id ||
    saved.status !== status ||
    saved.assignedModeratorId !== userId ||
    saved.revision < revision
  ) {
    throw new Error(
      "Moderation result could not be verified."
    );
  }

  await requireModerator(userId);

  notifyTrustChange();

  return saved;
}

// ============================================
// 21. ENGELLENEN KULLANICILAR
// ============================================

export async function getMyBlockedUsers(
  expectedUserId?: string,
  activeOnly = true
): Promise<CloudUserBlock[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows = await readAllPages<BlockRow>(
    (from, to) => {
      let query = supabase
        .from("user_blocks")
        .select(BLOCK_COLUMNS)
        .eq("blocker_id", userId);

      if (activeOnly) {
        query = query.eq("active", true);
      }

      return query
        .order("updated_at", {
          ascending: false,
        })
        .order("blocked_id")
        .range(from, to);
    }
  );

  await requireUser(userId);

  return rows.map(fromBlockRow);
}

// ============================================
// 22. KULLANICI ENGEL DURUMU
// ============================================

export async function getUserBlock(
  targetUserId: string,
  expectedUserId?: string
): Promise<CloudUserBlock | null> {
  const userId =
    await requireUser(expectedUserId);

  const target =
    requireUuid(targetUserId);

  const { data, error } =
    await supabase
      .from("user_blocks")
      .select(BLOCK_COLUMNS)
      .eq("blocker_id", userId)
      .eq("blocked_id", target)
      .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  await requireUser(userId);

  return data
    ? fromBlockRow(data as BlockRow)
    : null;
}

export function isUserBlockedLocally(
  blocks: CloudUserBlock[],
  targetUserId: string
): boolean {
  return blocks.some(
    (block) =>
      block.blockedId === targetUserId &&
      block.active
  );
}

// ============================================
// 23. KULLANICI ENGELLE / ENGELİ KALDIR
// ============================================

export async function setCloudUserBlock(
  targetUserId: string,
  active: boolean,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudUserBlock> {
  if (!confirmed) {
    throw new Error(
      "Block changes require confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const target =
    requireUuid(targetUserId);

  if (target === userId) {
    throw new Error(
      "You cannot block your own account."
    );
  }

  if (typeof active !== "boolean") {
    throw new Error("Invalid block action.");
  }

  const { data, error } =
    await supabase.rpc(
      "rooma_set_user_block",
      {
        p_target_user_id: target,
        p_active: active,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved = fromBlockRow(
    unwrapRpc<BlockRow>(data)
  );

  if (
    saved.blockerId !== userId ||
    saved.blockedId !== target ||
    saved.active !== active
  ) {
    throw new Error(
      "Block result could not be verified."
    );
  }

  await requireUser(userId);

  notifyTrustChange();

  return saved;
}

export function blockCloudUser(
  targetUserId: string,
  confirmed: boolean,
  expectedUserId?: string
) {
  return setCloudUserBlock(
    targetUserId,
    true,
    confirmed,
    expectedUserId
  );
}

export function unblockCloudUser(
  targetUserId: string,
  confirmed: boolean,
  expectedUserId?: string
) {
  return setCloudUserBlock(
    targetUserId,
    false,
    confirmed,
    expectedUserId
  );
}

// ============================================
// 24. İLETİŞİM İZİN KONTROLÜ
// ============================================

// Bu fonksiyon gerçek mesajlaşma ve
// ev arkadaşı keşfi modüllerinde
// kullanılacaktır.
//
// Engelin hangi taraftan kaynaklandığı
// kullanıcıya açıklanmaz.
//
// Sadece istemci kontrolü yeterli değildir.
// Mesaj yazma RPC'lerinde de uygulanmalıdır.

export async function canContactUser(
  targetUserId: string,
  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(expectedUserId);

  const target =
    requireUuid(targetUserId);

  if (userId === target) {
    return false;
  }

  const { data, error } =
    await supabase.rpc(
      "rooma_can_contact_user",
      {
        p_target_user_id: target,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  await requireUser(userId);

  return data === true;
}

// ============================================
// 25. KULLANICININ DOĞRULAMA KAYITLARI
// ============================================

export async function getMyRoomVerifications(
  expectedUserId?: string
): Promise<CloudRoomVerification[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows =
    await readAllPages<VerificationRow>(
      (from, to) =>
        supabase
          .from("room_verifications")
          .select(VERIFICATION_COLUMNS)
          .eq("host_id", userId)
          .order("updated_at", {
            ascending: false,
          })
          .order("room_id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows.map(fromVerificationRow);
}

// ============================================
// 26. İLANA AİT ÖZEL DOĞRULAMA KAYDI
// ============================================

export async function getRoomVerification(
  roomId: string,
  expectedUserId?: string
): Promise<CloudRoomVerification | null> {
  const userId =
    await requireUser(expectedUserId);

  const id =
    requireUuid(roomId);

  const { data, error } =
    await supabase
      .from("room_verifications")
      .select(VERIFICATION_COLUMNS)
      .eq("room_id", id)
      .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    await requireUser(userId);

    return null;
  }

  const verification =
    fromVerificationRow(
      data as VerificationRow
    );

  if (
    verification.hostId !== userId &&
    !(await isSafetyModerator(userId))
  ) {
    throw new Error(
      "Verification access denied."
    );
  }

  await requireUser(userId);

  return verification;
}

// ============================================
// 27. HERKESE AÇIK DOĞRULAMA DURUMU
// ============================================

// Özel moderatör notları veya
// moderatör kimliği döndürülmez.
//
// Bu fonksiyon giriş yapmadan da
// kullanılabilir.

export async function getPublicRoomVerification(
  roomId: string
): Promise<PublicRoomVerification> {
  const id = requireUuid(roomId);

  if (DEMO_ROOM_IDS.has(id)) {
    return {
      roomId: id,
      verified: false,
      verifiedAt: null,
    };
  }

  const { data, error } =
    await supabase.rpc(
      "rooma_get_public_room_verification",
      {
        p_room_id: id,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const verification =
    unwrapRpc<PublicRoomVerification>(
      data
    );

  if (
    verification.roomId !== id ||
    typeof verification.verified !== "boolean"
  ) {
    throw new Error(
      "Verification result could not be verified."
    );
  }

  if (
    verification.verified &&
    (
      !verification.verifiedAt ||
      !Number.isFinite(
        Date.parse(verification.verifiedAt)
      )
    )
  ) {
    throw new Error(
      "Invalid verification timestamp."
    );
  }

  return {
    roomId: id,
    verified: verification.verified,

    verifiedAt:
      verification.verified
        ? verification.verifiedAt
        : null,
  };
}

// ============================================
// 28. DOĞRULAMA BAŞVURUSU YETKİSİ
// ============================================

export function canRequestRoomVerification(
  room: SafetyRoom,
  verification: CloudRoomVerification | null,
  userId: string
): boolean {
  return (
    room.hostId === userId &&
    room.status === "published" &&
    !room.isDemo &&
    (
      verification === null ||
      (
        verification.status !== "pending" &&
        verification.status !== "verified"
      )
    )
  );
}

// ============================================
// 29. GERÇEK İLAN DOĞRULAMA BAŞVURUSU
// ============================================

export async function requestCloudRoomVerification(
  roomId: string,
  checklist: boolean[],
  hostNote: string,
  expectedRevision: number,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudRoomVerification> {
  if (!confirmed) {
    throw new Error(
      "Verification submission requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const checked =
    requireChecklist(checklist, true);

  const note =
    requireText(hostNote, 1000);

  const revision =
    requireRevision(
      expectedRevision,
      true
    );

  const [
    room,
    current,
  ] = await Promise.all([
    getSafetyRoom(roomId),

    getRoomVerification(
      roomId,
      userId
    ),
  ]);

  if (
    !canRequestRoomVerification(
      room,
      current,
      userId
    )
  ) {
    throw new Error(
      "Verification request unavailable."
    );
  }

  if (
    (current?.revision ?? 0) !== revision
  ) {
    throw new Error(
      "Verification changed. Reload required."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_request_room_verification",
      {
        p_room_id: room.id,
        p_checklist: checked,
        p_host_note: note,
        p_expected_revision: revision,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved = fromVerificationRow(
    unwrapRpc<VerificationRow>(data)
  );

  if (
    saved.roomId !== room.id ||
    saved.hostId !== userId ||
    saved.status !== "pending" ||
    saved.revision !== revision + 1 ||
    !saved.checklist.every(Boolean)
  ) {
    throw new Error(
      "Verification request could not be verified."
    );
  }

  await requireUser(userId);

  notifyTrustChange();

  return saved;
}

// ============================================
// 30. MODERATÖR DOĞRULAMA LİSTESİ
// ============================================

export async function getModerationVerifications(
  expectedUserId?: string,
  pendingOnly = true
): Promise<CloudRoomVerification[]> {
  const userId =
    await requireModerator(expectedUserId);

  const rows =
    await readAllPages<VerificationRow>(
      (from, to) => {
        let query = supabase
          .from("room_verifications")
          .select(VERIFICATION_COLUMNS);

        if (pendingOnly) {
          query = query.eq(
            "status",
            "pending"
          );
        }

        return query
          .order("submitted_at", {
            ascending: true,
          })
          .order("room_id")
          .range(from, to);
      }
    );

  await requireModerator(userId);

  return rows.map(fromVerificationRow);
}

// ============================================
// 31. DOĞRULAMA KARARI YETKİSİ
// ============================================

export function canModerateVerification(
  verification: CloudRoomVerification,
  decision: VerificationDecision,
  moderatorId: string,
  isModerator: boolean
): boolean {
  if (
    !isModerator ||
    verification.hostId === moderatorId
  ) {
    return false;
  }

  if (decision === "revoked") {
    return verification.status === "verified";
  }

  return (
    (
      decision === "verified" ||
      decision === "rejected"
    ) &&
    verification.status === "pending"
  );
}

// ============================================
// 32. MODERATÖR DOĞRULAMA KARARI
// ============================================

export async function moderateRoomVerification(
  roomId: string,
  decision: VerificationDecision,
  moderatorNote: string,
  expectedRevision: number,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudRoomVerification> {
  if (!confirmed) {
    throw new Error(
      "Verification decisions require confirmation."
    );
  }

  const userId =
    await requireModerator(expectedUserId);

  const note =
    requireText(
      moderatorNote,
      1000,
      1
    );

  const revision =
    requireRevision(expectedRevision);

  const current =
    await getRoomVerification(
      roomId,
      userId
    );

  if (!current) {
    throw new Error(
      "Verification request unavailable."
    );
  }

  if (
    current.revision !== revision ||
    !canModerateVerification(
      current,
      decision,
      userId,
      true
    )
  ) {
    throw new Error(
      "Invalid verification decision."
    );
  }

  const room =
    await getSafetyRoom(roomId);

  if (room.hostId === userId) {
    throw new Error(
      "Verification conflict of interest."
    );
  }

  if (
    decision === "verified" &&
    (
      room.isDemo ||
      room.status !== "published" ||
      room.hostId !== current.hostId
    )
  ) {
    throw new Error(
      "Listing is no longer eligible for verification."
    );
  }

  await requireModerator(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_moderate_room_verification",
      {
        p_room_id: room.id,
        p_status: decision,
        p_moderator_note: note,
        p_expected_revision: revision,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved = fromVerificationRow(
    unwrapRpc<VerificationRow>(data)
  );

  if (
    saved.roomId !== room.id ||
    saved.status !== decision ||
    saved.reviewedBy !== userId ||
    saved.revision !== revision + 1
  ) {
    throw new Error(
      "Verification decision could not be verified."
    );
  }

  await requireModerator(userId);

  notifyTrustChange();

  return saved;
}

// ============================================
// 33. GÜVENLİK İŞLEM GEÇMİŞİ
// ============================================

export async function getSafetyAuditHistory(
  expectedUserId?: string,
  entityKind?: "block" | "verification",
  entityKey?: string
): Promise<SafetyAuditEntry[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows = await readAllPages<AuditRow>(
    (from, to) => {
      let query = supabase
        .from("safety_audit_history")
        .select(AUDIT_COLUMNS);

      if (entityKind) {
        query = query.eq(
          "entity_kind",
          entityKind
        );
      }

      if (entityKey) {
        query = query.eq(
          "entity_key",
          entityKey
        );
      }

      return query
        .order("created_at", {
          ascending: false,
        })
        .order("id")
        .range(from, to);
    }
  );

  await requireUser(userId);

  return rows.map(fromAuditRow);
}

export function getRoomVerificationHistory(
  roomId: string,
  expectedUserId?: string
) {
  return getSafetyAuditHistory(
    expectedUserId,
    "verification",
    requireUuid(roomId)
  );
}

export async function getUserBlockHistory(
  targetUserId: string,
  expectedUserId?: string
): Promise<SafetyAuditEntry[]> {
  const userId =
    await requireUser(expectedUserId);

  const target =
    requireUuid(targetUserId);

  return getSafetyAuditHistory(
    userId,
    "block",
    `${userId}:${target}`
  );
}

// ============================================
// 34. KULLANICININ DEĞERLENDİRMELERİ
// ============================================

// Şimdilik yalnızca okuma bağlantısı.
//
// Değerlendirme oluşturma ve yayınlama
// RPC'leri ayrı aşamada hazırlanacaktır.

export async function getMyTrustReviews(
  expectedUserId?: string
): Promise<CloudTrustReview[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows = await readAllPages<ReviewRow>(
    (from, to) =>
      supabase
        .from("trust_reviews")
        .select(REVIEW_COLUMNS)
        .eq("reviewer_id", userId)
        .order("updated_at", {
          ascending: false,
        })
        .order("id")
        .range(from, to)
  );

  await requireUser(userId);

  return rows.map(fromReviewRow);
}

export async function getModerationReviews(
  expectedUserId?: string,
  pendingOnly = true
): Promise<CloudTrustReview[]> {
  const userId =
    await requireModerator(expectedUserId);

  const rows = await readAllPages<ReviewRow>(
    (from, to) => {
      let query = supabase
        .from("trust_reviews")
        .select(REVIEW_COLUMNS);

      if (pendingOnly) {
        query = query.eq(
          "status",
          "pending"
        );
      }

      return query
        .order("created_at", {
          ascending: true,
        })
        .order("id")
        .range(from, to);
    }
  );

  await requireModerator(userId);

  return rows.map(fromReviewRow);
}

// ============================================
// 35. DEĞERLENDİRME ÖZETİ
// ============================================

export function getTrustReviewSummary(
  review: CloudTrustReview | ReviewDraft,
  kind: ReviewKind
) {
  return reviewSummary(
    review.scores,
    kind
  );
}

// ============================================
// 36. GÜVENLİK ÇALIŞMA ALANI
// ============================================

export async function getSafetyWorkspace(
  expectedUserId?: string
): Promise<SafetyWorkspace> {
  const userId =
    await requireUser(expectedUserId);

  const [
    moderator,
    reports,
    blocks,
    verifications,
    reviews,
    ownedRooms,
  ] = await Promise.all([
    isSafetyModerator(userId),

    getMySafetyReports(userId),

    getMyBlockedUsers(userId, false),

    getMyRoomVerifications(userId),

    getMyTrustReviews(userId),

    getMySafetyRooms(userId),
  ]);

  await requireUser(userId);

  return {
    userId,
    isModerator: moderator,
    reports,
    blocks,
    verifications,
    reviews,
    ownedRooms,
  };
}

// ============================================
// 37. MODERASYON ÇALIŞMA ALANI
// ============================================

export async function getModerationWorkspace(
  expectedUserId?: string,
  activeOnly = true
): Promise<ModerationWorkspace> {
  const userId =
    await requireModerator(expectedUserId);

  const [
    reports,
    verifications,
    reviews,
  ] = await Promise.all([
    getModerationReports(
      userId,
      activeOnly
    ),

    getModerationVerifications(
      userId,
      activeOnly
    ),

    getModerationReviews(
      userId,
      activeOnly
    ),
  ]);

  await requireModerator(userId);

  return {
    reports,
    verifications,
    reviews,
  };
}

// ============================================
// 38. GÜVENLİK İSTATİSTİKLERİ
// ============================================

export function getSafetyReportCounts(
  reports: CloudSafetyReport[]
) {
  return {
    total: reports.length,

    pending: reports.filter(
      (item) => item.status === "pending"
    ).length,

    reviewing: reports.filter(
      (item) => item.status === "reviewing"
    ).length,

    resolved: reports.filter(
      (item) => item.status === "resolved"
    ).length,

    dismissed: reports.filter(
      (item) => item.status === "dismissed"
    ).length,

    withdrawn: reports.filter(
      (item) => item.status === "withdrawn"
    ).length,

    active: reports.filter(
      isActiveSafetyReport
    ).length,
  };
}

export function getVerificationCounts(
  verifications: CloudRoomVerification[]
) {
  return {
    total: verifications.length,

    unverified: verifications.filter(
      (item) => item.status === "unverified"
    ).length,

    pending: verifications.filter(
      (item) => item.status === "pending"
    ).length,

    verified: verifications.filter(
      (item) => item.status === "verified"
    ).length,

    rejected: verifications.filter(
      (item) => item.status === "rejected"
    ).length,

    revoked: verifications.filter(
      (item) => item.status === "revoked"
    ).length,
  };
}

// ============================================
// 39. ESKİ LOCALSTORAGE KAYITLARINI BUL
// ============================================

// Orijinal trustPlan.ts tarafından
// kullanılan anahtarlar okunur.
//
// Başka ROOMA kayıtlarına dokunulmaz.

export function getLegacySafetyEntries():
  LegacySafetyEntry[] {
  if (typeof window === "undefined") {
    return [];
  }

  const storage = window.localStorage;

  const entries: LegacySafetyEntry[] = [];

  for (
    let index = 0;
    index < storage.length;
    index += 1
  ) {
    const key = storage.key(index);

    if (!key) continue;

    if (key === reportsKey) {
      const rawData =
        storage.getItem(key);

      if (rawData) {
        entries.push({
          kind: "reports",
          key,
          rawData,
        });
      }

      continue;
    }

    const reviewMatch =
      key.match(REVIEW_KEY_PATTERN);

    if (reviewMatch) {
      const kind =
        requireReviewKind(
          reviewMatch[1] as ReviewKind
        );

      const targetId =
        Number(reviewMatch[2]);

      if (
        !Number.isSafeInteger(targetId) ||
        targetId < 0 ||
        reviewKey(kind, targetId) !== key
      ) {
        continue;
      }

      const rawData =
        storage.getItem(key);

      if (rawData) {
        entries.push({
          kind: "review",
          key,
          targetId,
          reviewKind: kind,
          rawData,
        });
      }

      continue;
    }

    const verificationMatch =
      key.match(VERIFICATION_KEY_PATTERN);

    if (verificationMatch) {
      const roomId =
        Number(verificationMatch[1]);

      if (
        !Number.isSafeInteger(roomId) ||
        roomId < 0 ||
        verificationKey(roomId) !== key
      ) {
        continue;
      }

      const rawData =
        storage.getItem(key);

      if (rawData) {
        entries.push({
          kind: "verification",
          key,
          roomId,
          rawData,
        });
      }
    }
  }

  return entries.sort(
    (first, second) =>
      first.key.localeCompare(second.key)
  );
}

// ============================================
// 40. ESKİ YEREL KAYIT ÖNİZLEMESİ
// ============================================

// Orijinal parse fonksiyonları korunur.
//
// Önizleme, gerçek şikayet veya
// doğrulama anlamına gelmez.

export function previewLegacySafety(
  entry: LegacySafetyEntry
) {
  switch (entry.kind) {
    case "reports":
      return {
        kind: "reports" as const,

        reports:
          parseReports(entry.rawData),
      };

    case "review": {
      const draft = parseReview(
        entry.rawData,
        entry.reviewKind
      );

      return {
        kind: "review" as const,

        reviewKind:
          entry.reviewKind,

        draft,

        summary: reviewSummary(
          draft.scores,
          entry.reviewKind
        ),
      };
    }

    case "verification":
      return {
        kind: "verification" as const,

        checklist:
          parseChecklist(entry.rawData),
      };
  }
}

// ============================================
// 41. ESKİ VERİ ARŞİVLERİ
// ============================================

export async function getLegacySafetyArchives(
  expectedUserId?: string
): Promise<SafetyLegacyArchive[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows = await readAllPages<LegacyRow>(
    (from, to) =>
      supabase
        .from("safety_legacy")
        .select(LEGACY_COLUMNS)
        .eq("user_id", userId)
        .order("created_at", {
          ascending: false,
        })
        .order("id")
        .range(from, to)
  );

  await requireUser(userId);

  return rows.map(fromLegacyRow);
}

// ============================================
// 42. ARŞİVLENMEMİŞ YEREL VERİLER
// ============================================

export function findUnarchivedSafetyEntries(
  entries: LegacySafetyEntry[],
  archives: SafetyLegacyArchive[]
): LegacySafetyEntry[] {
  return entries.filter(
    (entry) =>
      !archives.some(
        (archive) =>
          archive.sourceKey === entry.key &&
          archive.rawData === entry.rawData
      )
  );
}

export async function getUnarchivedSafetyEntries(
  expectedUserId?: string
): Promise<LegacySafetyEntry[]> {
  const userId =
    await requireUser(expectedUserId);

  const entries =
    getLegacySafetyEntries();

  const archives =
    await getLegacySafetyArchives(userId);

  await requireUser(userId);

  return findUnarchivedSafetyEntries(
    entries,
    archives
  );
}

// ============================================
// 43. ESKİ YEREL VERİYİ YEDEKLE
// ============================================

function preserveLegacySafety(
  entry: LegacySafetyEntry,
  userId: string
): string {
  if (typeof window === "undefined") {
    throw new Error(
      "Browser storage unavailable."
    );
  }

  const backupKey =
    `rooma:safety-legacy-backup:v1:${userId}:${Date.now()}:${crypto.randomUUID()}`;

  const backup = JSON.stringify({
    version: 1,

    sourceKey:
      entry.key,

    rawData:
      entry.rawData,

    backedUpAt:
      new Date().toISOString(),
  });

  window.localStorage.setItem(
    backupKey,
    backup
  );

  if (
    window.localStorage.getItem(
      backupKey
    ) !== backup
  ) {
    throw new Error(
      "Local safety backup could not be verified."
    );
  }

  return backupKey;
}

// ============================================
// 44. ESKİ GÜVENLİK VERİLERİNİ ARŞİVLE
// ============================================

// Kullanıcı tarafından incelenmiş
// ham kayıtlar kullanılır.
//
// Yerel şikayet taslakları otomatik
// olarak gerçek şikayet yapılmaz.
//
// Yerel değerlendirmeler yayınlanmaz.
//
// Yerel hazırlık listeleri doğrulama
// rozeti oluşturmaz.

export async function migrateLegacySafety(
  selectedKeys: string[],
  confirmed: boolean,
  expectedUserId: string,
  reviewedEntries: LegacySafetyEntry[]
): Promise<SafetyMigrationResult> {
  if (!confirmed) {
    throw new Error(
      "Legacy safety migration requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const keys =
    [...new Set(selectedKeys)];

  if (keys.length === 0) {
    throw new Error(
      "Select at least one legacy safety record."
    );
  }

  const available =
    getLegacySafetyEntries();

  const entries = keys.map((key) => {
    const entry = available.find(
      (item) => item.key === key
    );

    const reviewed = reviewedEntries.find(
      (item) => item.key === key
    );

    if (
      !entry ||
      !reviewed ||
      reviewed.rawData !== entry.rawData
    ) {
      throw new Error(
        "Local safety data changed. Review the selection again."
      );
    }

    return entry;
  });

  // Herhangi bir kayıt oluşturmadan
  // önce veri boyutlarını doğrula.

  for (const entry of entries) {
    const bytes = new TextEncoder()
      .encode(entry.rawData)
      .length;

    if (
      bytes < 1 ||
      bytes > MAX_ARCHIVE_BYTES
    ) {
      throw new Error(
        `Archive size limit exceeded: ${entry.key}`
      );
    }
  }

  const result: SafetyMigrationResult = {
    processed: 0,
    archiveIds: [],
    backupKeys: [],
  };

  for (const entry of entries) {
    await requireUser(userId);

    const raw =
      window.localStorage.getItem(
        entry.key
      );

    if (raw !== entry.rawData) {
      throw new Error(
        "Local safety data changed. Review the selection again."
      );
    }

    const backupKey =
      preserveLegacySafety(
        entry,
        userId
      );

    result.backupKeys.push(backupKey);

    await requireUser(userId);

    const { data, error } =
      await supabase.rpc(
        "rooma_archive_safety_legacy",
        {
          p_source_key: entry.key,
          p_raw_data: entry.rawData,
        }
      );

    if (error) {
      throw new Error(error.message);
    }

    const archive = fromLegacyRow(
      unwrapRpc<LegacyRow>(data)
    );

    if (
      archive.sourceKey !== entry.key ||
      archive.rawData !== entry.rawData
    ) {
      throw new Error(
        "Safety archive could not be verified."
      );
    }

    await requireUser(userId);

    const verification =
      await supabase
        .from("safety_legacy")
        .select(LEGACY_COLUMNS)
        .eq("id", archive.id)
        .eq("user_id", userId)
        .single();

    if (
      verification.error ||
      !verification.data ||
      verification.data.source_key !== entry.key ||
      verification.data.raw_data !== entry.rawData
    ) {
      throw new Error(
        "Safety archive verification failed."
      );
    }

    result.archiveIds.push(
      archive.id
    );

    result.processed += 1;
  }

  await requireUser(userId);

  notifyTrustChange();

  return result;
}

// ============================================
// 45. ESKİ ARŞİVİ DIŞA AKTAR
// ============================================

export function createSafetyArchiveExport(
  archive: SafetyLegacyArchive
): string {
  return JSON.stringify(
    {
      version: 1,

      archiveId:
        archive.id,

      sourceKey:
        archive.sourceKey,

      rawData:
        archive.rawData,

      archivedAt:
        archive.createdAt,
    },
    null,
    2
  );
}

// ============================================
// 46. ŞİKAYET KAYDINI DIŞA AKTAR
// ============================================

// Yalnızca erişim izni bulunan
// kayıtlar arayüzden aktarılmalıdır.

export function createSafetyReportExport(
  report: CloudSafetyReport,
  history: CloudReportHistory[] = []
): string {
  return JSON.stringify(
    {
      version: 1,

      exportedAt:
        new Date().toISOString(),

      report,

      history: history.filter(
        (entry) =>
          entry.reportId === report.id
      ),
    },
    null,
    2
  );
}

// ============================================
// 47. DOĞRULAMA KAYDINI DIŞA AKTAR
// ============================================

export function createVerificationExport(
  verification: CloudRoomVerification,
  history: SafetyAuditEntry[] = []
): string {
  return JSON.stringify(
    {
      version: 1,

      exportedAt:
        new Date().toISOString(),

      verification,

      history: history.filter(
        (entry) =>
          entry.entityKind === "verification" &&
          entry.entityKey === verification.roomId
      ),
    },
    null,
    2
  );
}

// ============================================
// 48. DEĞERLENDİRME DIŞA AKTARMA
// ============================================

export function createTrustReviewExport(
  review: CloudTrustReview
): string {
  return JSON.stringify(
    {
      version: 1,

      exportedAt:
        new Date().toISOString(),

      review,

      summary: reviewSummary(
        review.scores,
        review.kind
      ),
    },
    null,
    2
  );
}

// ============================================
// 49. TARİH FORMATLAMA
// ============================================

export function formatSafetyTimestamp(
  value: string | null,
  locale = "tr"
): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (
    !Number.isFinite(date.getTime())
  ) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    locale,
    {
      dateStyle: "medium",
      timeStyle: "short",
      calendar: "gregory",
    }
  ).format(date);
}
