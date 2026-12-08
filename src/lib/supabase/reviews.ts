
"use client";

import { supabase } from "@/lib/supabase/client";

import {
  reviewCategories,
  reviewSummary,
  blankReview,
  type ReviewKind,
  type ReviewDraft,
  type Scores,
} from "@/lib/trustPlan";

import {
  validateTrustScores,
  isSafetyModerator,
  notifyTrustChange,
  type CloudTrustReview,
  type ReviewStatus,
} from "@/lib/supabase/trust";

// ============================================
// 1. VERİ MODELLERİ
// ============================================

export type RentalReviewKind =
  | "room"
  | "host";

export type ReviewDecision =
  | "published"
  | "rejected";

export type CloudReview = CloudTrustReview & {
  moderatorNote: string;
  reviewedBy: string | null;
  submittedAt: string | null;
  publishedAt: string | null;
};

export type EligibleReviewRental = {
  rentalRequestId: string;
  roomId: string;
  roomTitle: string;
  hostId: string;
  arrivalDate: string;
  departureDate: string;
};

export type PublicTrustReview = {
  id: string;
  kind: RentalReviewKind;
  scores: Scores;
  comment: string;
  publishedAt: string;
};

export type PublicReviewSummary = {
  targetId: string;
  count: number;
  average: number | null;
};

export type CloudReviewHistory = {
  id: string;
  reviewId: string;
  revision: number;
  snapshot: CloudReview;
  changedBy: string | null;
  createdAt: string;
};

export type ReviewWorkspace = {
  userId: string;
  isModerator: boolean;
  reviews: CloudReview[];
  eligibleRentals: EligibleReviewRental[];
};

export type PublicReviewWorkspace = {
  kind: RentalReviewKind;
  targetId: string;
  reviews: PublicTrustReview[];
  summary: PublicReviewSummary;
};

export type ReviewOpportunity = {
  rental: EligibleReviewRental;
  roomReview: CloudReview | null;
  hostReview: CloudReview | null;
};

export type ReviewEditorDraft = {
  reviewId: string;
  revision: number;
  scores: Scores;
  comment: string;
};

// ============================================
// 2. SUPABASE SATIR MODELLERİ
// ============================================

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

  moderator_note: string;
  reviewed_by: string | null;
  submitted_at: string | null;
  published_at: string | null;

  revision: number | string;
  created_at: string;
  updated_at: string;
};

type RentalRow = {
  rental_request_id: string;
  room_id: string;
  room_title: string;
  host_id: string;
  arrival_date: string;
  departure_date: string;
};

type PublicReviewRow = {
  id: string;
  scores: Scores;
  comment: string;
  published_at: string;
};

type HistoryRow = {
  id: string;
  review_id: string;
  revision: number | string;
  snapshot: ReviewRow;
  changed_by: string | null;
  created_at: string;
};

type SummaryRow = {
  roomId?: string;
  hostId?: string;
  count: number | string;
  average: number | string | null;
};

// ============================================
// 3. SABİTLER
// ============================================

const REVIEW_COLUMNS =
  "id,reviewer_id,kind,room_id,target_user_id,rental_request_id,scores,comment,period,verified_stay,status,moderator_note,reviewed_by,submitted_at,published_at,revision,created_at,updated_at";

const HISTORY_COLUMNS =
  "id,review_id,revision,snapshot,changed_by,created_at";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

export const CLOUD_REVIEW_EVENT =
  "rooma:cloud-review-change";

// ============================================
// 4. OTURUM VE YETKİ DOĞRULAMA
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
    throw new Error(
      "Authentication required."
    );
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
// 5. TEMEL VERİ DOĞRULAMA
// ============================================

function requireUuid(
  value: string
): string {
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
  value: number | string
): number {
  const revision = Number(value);

  if (
    !Number.isSafeInteger(revision) ||
    revision < 1
  ) {
    throw new Error("Invalid review revision.");
  }

  return revision;
}

function requireReviewKind(
  value: ReviewKind
): ReviewKind {
  if (
    value !== "room" &&
    value !== "roommate" &&
    value !== "host"
  ) {
    throw new Error("Invalid review kind.");
  }

  return value;
}

function requireRentalReviewKind(
  value: RentalReviewKind
): RentalReviewKind {
  if (
    value !== "room" &&
    value !== "host"
  ) {
    throw new Error(
      "Unsupported rental review kind."
    );
  }

  return value;
}

function requireStatus(
  value: ReviewStatus
): ReviewStatus {
  if (!REVIEW_STATUSES.includes(value)) {
    throw new Error("Unknown review status.");
  }

  return value;
}

function requireText(
  value: string,
  maximum: number,
  minimum = 0
): string {
  if (typeof value !== "string") {
    throw new Error("Invalid text.");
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

function requireTimestamp(
  value: string
): string {
  if (
    typeof value !== "string" ||
    !Number.isFinite(Date.parse(value))
  ) {
    throw new Error(
      "Invalid review timestamp."
    );
  }

  return value;
}

function nullableTimestamp(
  value: string | null
): string | null {
  return value === null
    ? null
    : requireTimestamp(value);
}

function requireDate(
  value: string
): string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    throw new Error("Invalid calendar date.");
  }

  const date = new Date(
    `${value}T00:00:00Z`
  );

  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new Error("Invalid calendar date.");
  }

  return value;
}

function unwrapRpc<T>(
  value: unknown
): T {
  const row = Array.isArray(value)
    ? value.length === 1
      ? value[0]
      : null
    : value;

  if (
    !row ||
    typeof row !== "object"
  ) {
    throw new Error(
      "Database result could not be verified."
    );
  }

  return row as T;
}

// ============================================
// 6. DEĞERLENDİRME TASLAĞI DOĞRULAMA
// ============================================

export function validateReviewEditor(
  draft: ReviewEditorDraft,
  kind: ReviewKind,
  requireRating = false
): ReviewEditorDraft {
  return {
    reviewId:
      requireUuid(draft.reviewId),

    revision:
      requireRevision(draft.revision),

    scores:
      validateTrustScores(
        draft.scores,
        kind,
        requireRating
      ),

    comment:
      requireText(
        draft.comment,
        1500
      ),
  };
}

export function isValidReviewEditor(
  draft: ReviewEditorDraft,
  kind: ReviewKind,
  requireRating = false
): boolean {
  try {
    validateReviewEditor(
      draft,
      kind,
      requireRating
    );

    return true;
  } catch {
    return false;
  }
}

// ============================================
// 7. SUPABASE MODEL DÖNÜŞÜMLERİ
// ============================================

function fromReviewRow(
  row: ReviewRow
): CloudReview {
  const kind =
    requireReviewKind(row.kind);

  const status =
    requireStatus(row.status);

  const publishedAt =
    nullableTimestamp(
      row.published_at ?? null
    );

  if (
    status === "published" &&
    !publishedAt
  ) {
    throw new Error(
      "Published review has no publication date."
    );
  }

  return {
    id:
      requireUuid(row.id),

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
      row.verified_stay === true,

    status,

    moderatorNote:
      row.moderator_note ?? "",

    reviewedBy:
      nullableUuid(
        row.reviewed_by ?? null
      ),

    submittedAt:
      nullableTimestamp(
        row.submitted_at ?? null
      ),

    publishedAt,

    revision:
      requireRevision(row.revision),

    createdAt:
      requireTimestamp(row.created_at),

    updatedAt:
      requireTimestamp(row.updated_at),
  };
}

function fromRentalRow(
  row: RentalRow
): EligibleReviewRental {
  const arrivalDate =
    requireDate(row.arrival_date);

  const departureDate =
    requireDate(row.departure_date);

  if (arrivalDate >= departureDate) {
    throw new Error(
      "Invalid accommodation period."
    );
  }

  return {
    rentalRequestId:
      requireUuid(
        row.rental_request_id
      ),

    roomId:
      requireUuid(row.room_id),

    roomTitle:
      row.room_title,

    hostId:
      requireUuid(row.host_id),

    arrivalDate,
    departureDate,
  };
}

function fromPublicReviewRow(
  row: PublicReviewRow,
  kind: RentalReviewKind
): PublicTrustReview {
  return {
    id:
      requireUuid(row.id),

    kind,

    scores:
      validateTrustScores(
        row.scores,
        kind,
        true
      ),

    comment:
      row.comment,

    publishedAt:
      requireTimestamp(
        row.published_at
      ),
  };
}

function fromHistoryRow(
  row: HistoryRow
): CloudReviewHistory {
  const snapshot =
    fromReviewRow(row.snapshot);

  const revision =
    requireRevision(row.revision);

  if (
    snapshot.id !== row.review_id ||
    snapshot.revision !== revision
  ) {
    throw new Error(
      "Review history could not be verified."
    );
  }

  return {
    id: requireUuid(row.id),

    reviewId:
      requireUuid(row.review_id),

    revision,

    snapshot,

    changedBy:
      nullableUuid(row.changed_by),

    createdAt:
      requireTimestamp(row.created_at),
  };
}

function fromSummaryRow(
  row: SummaryRow,
  targetId: string,
  kind: RentalReviewKind
): PublicReviewSummary {
  const returnedTarget =
    kind === "room"
      ? row.roomId
      : row.hostId;

  if (returnedTarget !== targetId) {
    throw new Error(
      "Unexpected review summary target."
    );
  }

  const count = Number(row.count);

  const average =
    row.average === null
      ? null
      : Number(row.average);

  if (
    !Number.isSafeInteger(count) ||
    count < 0
  ) {
    throw new Error(
      "Invalid review count."
    );
  }

  if (
    average !== null &&
    (
      !Number.isFinite(average) ||
      average < 1 ||
      average > 5
    )
  ) {
    throw new Error(
      "Invalid review average."
    );
  }

  if (
    (count === 0 && average !== null) ||
    (count > 0 && average === null)
  ) {
    throw new Error(
      "Inconsistent review summary."
    );
  }

  return {
    targetId,
    count,
    average,
  };
}

// ============================================
// 8. SAYFALANMIŞ VERİ OKUMA
// ============================================

type PageResult<T> = {
  data: T[] | null;
  error: {
    message: string;
  } | null;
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
// 9. CLOUD DEĞİŞİKLİK BİLDİRİMİ
// ============================================

export function notifyReviewChange(): void {
  notifyTrustChange();

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new Event(CLOUD_REVIEW_EVENT)
    );
  }
}

export function subscribeCloudReviews(
  callback: () => void
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  window.addEventListener(
    CLOUD_REVIEW_EVENT,
    callback
  );

  return () => {
    window.removeEventListener(
      CLOUD_REVIEW_EVENT,
      callback
    );
  };
}

// ============================================
// 10. DEĞERLENDİRMEYE UYGUNLUK KONTROLÜ
// ============================================

export async function canReviewRental(
  rentalRequestId: string,
  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(expectedUserId);

  const { data, error } =
    await supabase.rpc(
      "rooma_can_review_rental",
      {
        p_rental_request_id:
          requireUuid(rentalRequestId),
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  await requireUser(userId);

  return data === true;
}

// ============================================
// 11. DEĞERLENDİRİLEBİLİR KONAKLAMALAR
// ============================================

export async function getEligibleReviewRentals(
  expectedUserId?: string
): Promise<EligibleReviewRental[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows =
    await readAllPages<RentalRow>(
      (from, to) =>
        supabase
          .rpc(
            "rooma_get_review_eligible_rentals"
          )
          .range(from, to)
    );

  await requireUser(userId);

  return rows
    .map(fromRentalRow)
    .filter(
      (rental) =>
        !DEMO_ROOM_IDS.has(
          rental.roomId
        )
    );
}

// ============================================
// 12. KULLANICININ DEĞERLENDİRMELERİ
// ============================================

export async function getMyCloudReviews(
  expectedUserId?: string
): Promise<CloudReview[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows =
    await readAllPages<ReviewRow>(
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

  return rows
    .map(fromReviewRow)
    .filter(
      (review) =>
        review.reviewerId === userId
    );
}

// ============================================
// 13. TEK DEĞERLENDİRME GETİR
// ============================================

export async function getCloudReview(
  reviewId: string,
  expectedUserId?: string
): Promise<CloudReview> {
  const userId =
    await requireUser(expectedUserId);

  const { data, error } =
    await supabase
      .from("trust_reviews")
      .select(REVIEW_COLUMNS)
      .eq(
        "id",
        requireUuid(reviewId)
      )
      .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error(
      "Review unavailable."
    );
  }

  const review =
    fromReviewRow(
      data as ReviewRow
    );

  if (
    review.reviewerId !== userId &&
    !(await isSafetyModerator(userId))
  ) {
    throw new Error(
      "Review access denied."
    );
  }

  await requireUser(userId);

  return review;
}

// ============================================
// 14. KİRALAMA KAYDINA AİT YORUMLAR
// ============================================

export async function getRentalReviews(
  rentalRequestId: string,
  expectedUserId?: string
): Promise<CloudReview[]> {
  const userId =
    await requireUser(expectedUserId);

  const id =
    requireUuid(rentalRequestId);

  const { data, error } =
    await supabase
      .from("trust_reviews")
      .select(REVIEW_COLUMNS)
      .eq("reviewer_id", userId)
      .eq("rental_request_id", id)
      .order("created_at")
      .order("id");

  if (error) {
    throw new Error(error.message);
  }

  await requireUser(userId);

  return (
    (data ?? []) as ReviewRow[]
  ).map(fromReviewRow);
}

// ============================================
// 15. DEĞERLENDİRME İŞLEM YETKİLERİ
// ============================================

export function canEditReview(
  review: CloudReview,
  userId: string
): boolean {
  return (
    review.reviewerId === userId &&
    (
      review.status === "draft" ||
      review.status === "rejected"
    )
  );
}

export function canSubmitReview(
  review: CloudReview,
  userId: string
): boolean {
  return (
    review.reviewerId === userId &&
    review.status === "draft" &&
    (
      review.kind === "room" ||
      review.kind === "host"
    ) &&
    review.rentalRequestId !== null &&
    reviewSummary(
      review.scores,
      review.kind
    ).count > 0
  );
}

export function canWithdrawReview(
  review: CloudReview,
  userId: string
): boolean {
  return (
    review.reviewerId === userId &&
    review.status !== "withdrawn"
  );
}

export function canReopenReview(
  review: CloudReview,
  userId: string
): boolean {
  return (
    review.reviewerId === userId &&
    (
      review.status === "withdrawn" ||
      review.status === "rejected"
    ) &&
    review.rentalRequestId !== null
  );
}

export function canModerateReview(
  review: CloudReview,
  decision: ReviewDecision,
  userId: string,
  moderator: boolean
): boolean {
  if (
    !moderator ||
    review.reviewerId === userId ||
    review.targetUserId === userId
  ) {
    return false;
  }

  if (decision === "published") {
    return review.status === "pending";
  }

  if (decision === "rejected") {
    return (
      review.status === "pending" ||
      review.status === "published"
    );
  }

  return false;
}

// ============================================
// 16. DEĞERLENDİRME TASLAĞI OLUŞTUR
// ============================================

// İlan ve ilan sahibi bilgileri
// SQL tarafından kiralama kaydından alınır.
//
// Aynı konaklama için mevcut değerlendirme
// varsa RPC mevcut kaydı döndürür.

export async function createCloudReview(
  rentalRequestId: string,
  kind: RentalReviewKind,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudReview> {
  if (!confirmed) {
    throw new Error(
      "Review creation requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const rentalId =
    requireUuid(rentalRequestId);

  const checkedKind =
    requireRentalReviewKind(kind);

  if (
    !(await canReviewRental(
      rentalId,
      userId
    ))
  ) {
    throw new Error(
      "Accommodation is not eligible for review."
    );
  }

  const { data, error } =
    await supabase.rpc(
      "rooma_create_trust_review",
      {
        p_rental_request_id:
          rentalId,

        p_kind:
          checkedKind,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const review =
    fromReviewRow(
      unwrapRpc<ReviewRow>(data)
    );

  if (
    review.reviewerId !== userId ||
    review.kind !== checkedKind ||
    review.rentalRequestId !== rentalId
  ) {
    throw new Error(
      "Review creation could not be verified."
    );
  }

  await requireUser(userId);

  notifyReviewChange();

  return review;
}

// ============================================
// 17. ARAYÜZ İÇİN DÜZENLEME TASLAĞI
// ============================================

export function createReviewEditorDraft(
  review: CloudReview
): ReviewEditorDraft {
  return {
    reviewId: review.id,

    revision: review.revision,

    scores: {
      ...review.scores,
    },

    comment: review.comment,
  };
}

export function sameReviewScores(
  first: Scores,
  second: Scores,
  kind: ReviewKind
): boolean {
  return reviewCategories[kind].every(
    (key) =>
      (first[key] ?? 0) ===
      (second[key] ?? 0)
  );
}

export function reviewDraftChanged(
  review: CloudReview,
  draft: ReviewEditorDraft
): boolean {
  return (
    review.id !== draft.reviewId ||
    review.revision !== draft.revision ||

    !sameReviewScores(
      review.scores,
      draft.scores,
      review.kind
    ) ||

    review.comment !== draft.comment
  );
}

// ============================================
// 18. DEĞERLENDİRME TASLAĞINI KAYDET
// ============================================

export async function saveCloudReview(
  draft: ReviewEditorDraft,
  expectedUserId?: string
): Promise<CloudReview> {
  const userId =
    await requireUser(expectedUserId);

  const current =
    await getCloudReview(
      draft.reviewId,
      userId
    );

  if (
    !canEditReview(
      current,
      userId
    )
  ) {
    throw new Error(
      "Review editing is unavailable."
    );
  }

  const checked =
    validateReviewEditor(
      draft,
      current.kind
    );

  if (
    current.revision !== checked.revision
  ) {
    throw new Error(
      "Review changed. Reload required."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_save_trust_review",
      {
        p_review_id:
          current.id,

        p_scores:
          checked.scores,

        p_comment:
          checked.comment,

        p_expected_revision:
          checked.revision,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved =
    fromReviewRow(
      unwrapRpc<ReviewRow>(data)
    );

  if (
    saved.id !== current.id ||
    saved.reviewerId !== userId ||
    saved.status !== "draft" ||

    saved.kind !== current.kind ||

    saved.rentalRequestId !==
      current.rentalRequestId ||

    saved.revision < current.revision ||

    saved.revision > current.revision + 1 ||

    !sameReviewScores(
      saved.scores,
      checked.scores,
      saved.kind
    ) ||

    saved.comment !== checked.comment
  ) {
    throw new Error(
      "Review save result could not be verified."
    );
  }

  await requireUser(userId);

  notifyReviewChange();

  return saved;
}

// ============================================
// 19. DEĞERLENDİRMEYİ MODERASYONA GÖNDER
// ============================================

// Kaydedilmemiş React taslağı gönderilmez.
// Önce taslak kaydedilmelidir.
//
// Gönderim sırasında mevcut revision
// sunucu tarafında yeniden kontrol edilir.

export async function submitCloudReview(
  reviewId: string,
  expectedRevision: number,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudReview> {
  if (!confirmed) {
    throw new Error(
      "Review submission requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const review =
    await getCloudReview(
      reviewId,
      userId
    );

  const revision =
    requireRevision(expectedRevision);

  if (
    review.revision !== revision ||
    !canSubmitReview(
      review,
      userId
    )
  ) {
    throw new Error(
      "Review submission is unavailable."
    );
  }

  const rentalId =
    review.rentalRequestId;

  if (
    !rentalId ||
    !(await canReviewRental(
      rentalId,
      userId
    ))
  ) {
    throw new Error(
      "Accommodation is no longer eligible."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_submit_trust_review",
      {
        p_review_id:
          review.id,

        p_expected_revision:
          revision,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved =
    fromReviewRow(
      unwrapRpc<ReviewRow>(data)
    );

  if (
    saved.id !== review.id ||
    saved.reviewerId !== userId ||
    saved.status !== "pending" ||
    saved.revision !== revision + 1 ||
    !saved.submittedAt ||
    saved.publishedAt !== null
  ) {
    throw new Error(
      "Review submission could not be verified."
    );
  }

  await requireUser(userId);

  notifyReviewChange();

  return saved;
}

// ============================================
// 20. MODERATÖR DEĞERLENDİRME LİSTESİ
// ============================================

export async function getModerationCloudReviews(
  expectedUserId?: string,
  pendingOnly = true
): Promise<CloudReview[]> {
  const userId =
    await requireModerator(expectedUserId);

  const rows =
    await readAllPages<ReviewRow>(
      (from, to) => {
        let query = supabase
          .from("trust_reviews")
          .select(REVIEW_COLUMNS);

        if (pendingOnly) {
          query = query.eq(
            "status",
            "pending"
          );
        } else {
          query = query.in(
            "status",
            [
              "pending",
              "published",
              "rejected",
              "withdrawn",
            ]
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
// 21. MODERATÖR DEĞERLENDİRME KARARI
// ============================================

export async function moderateCloudReview(
  reviewId: string,
  decision: ReviewDecision,
  moderatorNote: string,
  expectedRevision: number,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudReview> {
  if (!confirmed) {
    throw new Error(
      "Review moderation requires confirmation."
    );
  }

  const userId =
    await requireModerator(expectedUserId);

  if (
    decision !== "published" &&
    decision !== "rejected"
  ) {
    throw new Error(
      "Invalid review decision."
    );
  }

  const note =
    requireText(
      moderatorNote,
      1000,
      1
    );

  const revision =
    requireRevision(expectedRevision);

  const review =
    await getCloudReview(
      reviewId,
      userId
    );

  if (
    review.revision !== revision ||
    !canModerateReview(
      review,
      decision,
      userId,
      true
    )
  ) {
    throw new Error(
      "Invalid moderation action."
    );
  }

  if (
    decision === "published" &&
    reviewSummary(
      review.scores,
      review.kind
    ).count === 0
  ) {
    throw new Error(
      "Review has no valid ratings."
    );
  }

  // Kiralama tarafları ve ilan sahipliği
  // SQL fonksiyonunda yeniden denetlenir.

  await requireModerator(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_moderate_trust_review",
      {
        p_review_id:
          review.id,

        p_decision:
          decision,

        p_moderator_note:
          note,

        p_expected_revision:
          revision,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved =
    fromReviewRow(
      unwrapRpc<ReviewRow>(data)
    );

  if (
    saved.id !== review.id ||
    saved.status !== decision ||
    saved.reviewedBy !== userId ||
    saved.moderatorNote !== note ||
    saved.revision !== revision + 1
  ) {
    throw new Error(
      "Moderation result could not be verified."
    );
  }

  if (
    decision === "published" &&
    !saved.publishedAt
  ) {
    throw new Error(
      "Publication timestamp unavailable."
    );
  }

  if (
    decision === "rejected" &&
    saved.publishedAt !== null
  ) {
    throw new Error(
      "Review removal could not be verified."
    );
  }

  await requireModerator(userId);

  notifyReviewChange();

  return saved;
}

// ============================================
// 22. DEĞERLENDİRMEYİ YAYINLA
// ============================================

export function publishCloudReview(
  reviewId: string,
  moderatorNote: string,
  revision: number,
  confirmed: boolean,
  expectedUserId?: string
) {
  return moderateCloudReview(
    reviewId,
    "published",
    moderatorNote,
    revision,
    confirmed,
    expectedUserId
  );
}

// ============================================
// 23. DEĞERLENDİRMEYİ REDDET
// ============================================

export function rejectCloudReview(
  reviewId: string,
  moderatorNote: string,
  revision: number,
  confirmed: boolean,
  expectedUserId?: string
) {
  return moderateCloudReview(
    reviewId,
    "rejected",
    moderatorNote,
    revision,
    confirmed,
    expectedUserId
  );
}

// ============================================
// 24. DEĞERLENDİRMEYİ GERİ ÇEK
// ============================================

// Orijinal veri ve değişiklik geçmişi
// silinmez.
//
// Yayınlanmış yorumun public görünümü
// SQL tarafından kaldırılır.

export async function withdrawCloudReview(
  reviewId: string,
  expectedRevision: number,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudReview> {
  if (!confirmed) {
    throw new Error(
      "Review withdrawal requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const review =
    await getCloudReview(
      reviewId,
      userId
    );

  const revision =
    requireRevision(expectedRevision);

  if (
    review.revision !== revision ||
    review.reviewerId !== userId
  ) {
    throw new Error(
      "Review changed or access denied."
    );
  }

  if (review.status === "withdrawn") {
    return review;
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_withdraw_trust_review",
      {
        p_review_id:
          review.id,

        p_expected_revision:
          revision,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved =
    fromReviewRow(
      unwrapRpc<ReviewRow>(data)
    );

  if (
    saved.id !== review.id ||
    saved.reviewerId !== userId ||
    saved.status !== "withdrawn" ||
    saved.publishedAt !== null ||
    saved.revision !== revision + 1
  ) {
    throw new Error(
      "Review withdrawal could not be verified."
    );
  }

  await requireUser(userId);

  notifyReviewChange();

  return saved;
}

// ============================================
// 25. ESKİ DEĞERLENDİRMEYİ YENİDEN AÇ
// ============================================

export async function reopenCloudReview(
  reviewId: string,
  expectedRevision: number,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudReview> {
  if (!confirmed) {
    throw new Error(
      "Reopening requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const review =
    await getCloudReview(
      reviewId,
      userId
    );

  const revision =
    requireRevision(expectedRevision);

  if (
    review.revision !== revision ||
    !canReopenReview(
      review,
      userId
    )
  ) {
    throw new Error(
      "Review cannot be reopened."
    );
  }

  if (
    !review.rentalRequestId ||
    !(await canReviewRental(
      review.rentalRequestId,
      userId
    ))
  ) {
    throw new Error(
      "Accommodation is no longer eligible."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_reopen_trust_review",
      {
        p_review_id:
          review.id,

        p_expected_revision:
          revision,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved =
    fromReviewRow(
      unwrapRpc<ReviewRow>(data)
    );

  if (
    saved.id !== review.id ||
    saved.reviewerId !== userId ||
    saved.status !== "draft" ||
    saved.revision !== revision + 1 ||

    saved.publishedAt !== null ||

    !sameReviewScores(
      saved.scores,
      review.scores,
      review.kind
    ) ||

    saved.comment !== review.comment
  ) {
    throw new Error(
      "Review reopening could not be verified."
    );
  }

  await requireUser(userId);

  notifyReviewChange();

  return saved;
}

// ============================================
// 26. DEĞERLENDİRME DEĞİŞİKLİK GEÇMİŞİ
// ============================================

export async function getCloudReviewHistory(
  reviewId: string,
  expectedUserId?: string
): Promise<CloudReviewHistory[]> {
  const userId =
    await requireUser(expectedUserId);

  const review =
    await getCloudReview(
      reviewId,
      userId
    );

  const rows =
    await readAllPages<HistoryRow>(
      (from, to) =>
        supabase
          .from("trust_review_history")
          .select(HISTORY_COLUMNS)
          .eq("review_id", review.id)
          .order("revision", {
            ascending: false,
          })
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  if (review.reviewerId !== userId) {
    await requireModerator(userId);
  }

  return rows.map(fromHistoryRow);
}

// ============================================
// 27. HERKESE AÇIK ODA DEĞERLENDİRMELERİ
// ============================================

export async function getPublicRoomReviews(
  roomId: string
): Promise<PublicTrustReview[]> {
  const id =
    requireUuid(roomId);

  if (DEMO_ROOM_IDS.has(id)) {
    return [];
  }

  const rows =
    await readAllPages<PublicReviewRow>(
      (from, to) =>
        supabase
          .rpc(
            "rooma_get_public_room_reviews",
            {
              p_room_id: id,
            }
          )
          .range(from, to)
    );

  return rows.map(
    (row) =>
      fromPublicReviewRow(
        row,
        "room"
      )
  );
}

// ============================================
// 28. HERKESE AÇIK İLAN SAHİBİ YORUMLARI
// ============================================

export async function getPublicHostReviews(
  hostId: string
): Promise<PublicTrustReview[]> {
  const id =
    requireUuid(hostId);

  const rows =
    await readAllPages<PublicReviewRow>(
      (from, to) =>
        supabase
          .rpc(
            "rooma_get_public_host_reviews",
            {
              p_host_id: id,
            }
          )
          .range(from, to)
    );

  return rows.map(
    (row) =>
      fromPublicReviewRow(
        row,
        "host"
      )
  );
}

// ============================================
// 29. HERKESE AÇIK ODA PUAN ORTALAMASI
// ============================================

export async function getRoomReviewSummary(
  roomId: string
): Promise<PublicReviewSummary> {
  const id =
    requireUuid(roomId);

  if (DEMO_ROOM_IDS.has(id)) {
    return {
      targetId: id,
      count: 0,
      average: null,
    };
  }

  const { data, error } =
    await supabase.rpc(
      "rooma_get_room_review_summary",
      {
        p_room_id: id,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  return fromSummaryRow(
    unwrapRpc<SummaryRow>(data),
    id,
    "room"
  );
}

// ============================================
// 30. İLAN SAHİBİ PUAN ORTALAMASI
// ============================================

export async function getHostReviewSummary(
  hostId: string
): Promise<PublicReviewSummary> {
  const id =
    requireUuid(hostId);

  const { data, error } =
    await supabase.rpc(
      "rooma_get_host_review_summary",
      {
        p_host_id: id,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  return fromSummaryRow(
    unwrapRpc<SummaryRow>(data),
    id,
    "host"
  );
}

// ============================================
// 31. HERKESE AÇIK DEĞERLENDİRME ALANI
// ============================================

export async function getPublicReviewWorkspace(
  kind: RentalReviewKind,
  targetId: string
): Promise<PublicReviewWorkspace> {
  const checkedKind =
    requireRentalReviewKind(kind);

  const id =
    requireUuid(targetId);

  const [
    reviews,
    summary,
  ] = await Promise.all(
    checkedKind === "room"
      ? [
          getPublicRoomReviews(id),
          getRoomReviewSummary(id),
        ]
      : [
          getPublicHostReviews(id),
          getHostReviewSummary(id),
        ]
  );

  return {
    kind: checkedKind,
    targetId: id,
    reviews,
    summary,
  };
}

// ============================================
// 32. ORİJİNAL KRİTER BAZLI ORTALAMALAR
// ============================================

export function getReviewCategoryAverages(
  reviews: PublicTrustReview[],
  kind: ReviewKind
) {
  return reviewCategories[kind].map(
    (category) => {
      const values = reviews
        .filter(
          (review) => review.kind === kind
        )
        .map(
          (review) =>
            review.scores[category]
        )
        .filter(
          (value): value is number =>
            typeof value === "number" &&
            Number.isInteger(value) &&
            value >= 1 &&
            value <= 5
        );

      return {
        category,

        count: values.length,

        average:
          values.length > 0
            ? values.reduce(
                (sum, value) =>
                  sum + value,
                0
              ) / values.length
            : null,
      };
    }
  );
}

// ============================================
// 33. YEREL PUAN ÖZETİ
// ============================================

// Her değerlendirme ortalaması eşit
// ağırlıkta değerlendirilir.
//
// Puanlanmamış kriterler dahil edilmez.

export function calculatePublicReviewSummary(
  reviews: PublicTrustReview[],
  kind: ReviewKind
) {
  const averages = reviews
    .filter(
      (review) => review.kind === kind
    )
    .map(
      (review) =>
        reviewSummary(
          review.scores,
          kind
        ).average
    )
    .filter(
      (value): value is number =>
        value !== null
    );

  return {
    count: averages.length,

    average:
      averages.length > 0
        ? Math.round(
            (
              averages.reduce(
                (sum, value) =>
                  sum + value,
                0
              ) / averages.length
            ) * 100
          ) / 100
        : null,
  };
}

// ============================================
// 34. KULLANICININ DEĞERLENDİRME ALANI
// ============================================

export async function getReviewWorkspace(
  expectedUserId?: string
): Promise<ReviewWorkspace> {
  const userId =
    await requireUser(expectedUserId);

  const [
    moderator,
    reviews,
    eligibleRentals,
  ] = await Promise.all([
    isSafetyModerator(userId),

    getMyCloudReviews(userId),

    getEligibleReviewRentals(userId),
  ]);

  await requireUser(userId);

  return {
    userId,

    isModerator:
      moderator,

    reviews,

    eligibleRentals,
  };
}

// ============================================
// 35. DEĞERLENDİRME FIRSATLARI
// ============================================

// Her uygun konaklama için mevcut
// oda ve ilan sahibi yorumlarını eşleştir.

export function getReviewOpportunities(
  workspace: ReviewWorkspace
): ReviewOpportunity[] {
  return workspace.eligibleRentals.map(
    (rental) => {
      const reviews =
        workspace.reviews.filter(
          (review) =>
            review.rentalRequestId ===
            rental.rentalRequestId
        );

      return {
        rental,

        roomReview:
          reviews.find(
            (review) =>
              review.kind === "room"
          ) ?? null,

        hostReview:
          reviews.find(
            (review) =>
              review.kind === "host"
          ) ?? null,
      };
    }
  );
}

// ============================================
// 36. İLANA AİT DEĞERLENDİRME FIRSATLARI
// ============================================

export function getRoomReviewOpportunities(
  workspace: ReviewWorkspace,
  roomId: string
): ReviewOpportunity[] {
  const id =
    requireUuid(roomId);

  return getReviewOpportunities(
    workspace
  ).filter(
    (entry) =>
      entry.rental.roomId === id
  );
}

// ============================================
// 37. İLAN SAHİBİ DEĞERLENDİRME FIRSATLARI
// ============================================

export function getHostReviewOpportunities(
  workspace: ReviewWorkspace,
  hostId: string
): ReviewOpportunity[] {
  const id =
    requireUuid(hostId);

  return getReviewOpportunities(
    workspace
  ).filter(
    (entry) =>
      entry.rental.hostId === id
  );
}

// ============================================
// 38. DEĞERLENDİRME SAYILARI
// ============================================

export function getCloudReviewCounts(
  reviews: CloudReview[]
) {
  return {
    total:
      reviews.length,

    draft:
      reviews.filter(
        (review) =>
          review.status === "draft"
      ).length,

    pending:
      reviews.filter(
        (review) =>
          review.status === "pending"
      ).length,

    published:
      reviews.filter(
        (review) =>
          review.status === "published"
      ).length,

    rejected:
      reviews.filter(
        (review) =>
          review.status === "rejected"
      ).length,

    withdrawn:
      reviews.filter(
        (review) =>
          review.status === "withdrawn"
      ).length,
  };
}

// ============================================
// 39. ORİJİNAL TASLAK MODELİYLE UYUMLULUK
// ============================================

export function toLocalReviewDraft(
  review: CloudReview
): ReviewDraft {
  return {
    ...blankReview(),

    scores: {
      ...review.scores,
    },

    comment:
      review.comment,

    period:
      review.period,
  };
}

// ============================================
// 40. ESKİ YEREL TASLAĞI ÖNİZLE
// ============================================

// Bu fonksiyon yalnızca düzenleme
// taslağı oluşturur.
//
// Veritabanına kayıt göndermez.
//
// Orijinal localStorage verisini
// silmez veya değiştirmez.

export function prepareLegacyReviewDraft(
  review: CloudReview,
  legacy: ReviewDraft,
  legacyKind: ReviewKind,
  confirmed: boolean
): ReviewEditorDraft {
  if (!confirmed) {
    throw new Error(
      "Legacy draft use requires confirmation."
    );
  }

  if (legacyKind !== review.kind) {
    throw new Error(
      "Review kinds do not match."
    );
  }

  if (
    review.status !== "draft" &&
    review.status !== "rejected"
  ) {
    throw new Error(
      "Review cannot be edited."
    );
  }

  return validateReviewEditor(
    {
      reviewId:
        review.id,

      revision:
        review.revision,

      scores: {
        ...legacy.scores,
      },

      comment:
        legacy.comment,
    },
    review.kind
  );
}

// ============================================
// 41. TEK KRİTERE PUAN VER
// ============================================

export function setReviewScore(
  scores: Scores,
  kind: ReviewKind,
  category: keyof Scores,
  value: number
): Scores {
  const allowed =
    new Set<string>(
      reviewCategories[kind]
    );

  if (
    !allowed.has(category) ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > 5
  ) {
    throw new Error(
      "Invalid review category or score."
    );
  }

  return validateTrustScores(
    {
      ...scores,

      [category]: value,
    },
    kind
  );
}

// ============================================
// 42. DEĞERLENDİRMEYİ JSON DIŞA AKTAR
// ============================================

export function createCloudReviewExport(
  review: CloudReview,
  history: CloudReviewHistory[] = []
): string {
  return JSON.stringify(
    {
      version: 1,

      exportedAt:
        new Date().toISOString(),

      review,

      summary:
        reviewSummary(
          review.scores,
          review.kind
        ),

      history:
        history.filter(
          (entry) =>
            entry.reviewId === review.id
        ),
    },
    null,
    2
  );
}

// ============================================
// 43. GÜVENLİ HESAP BAZLI DIŞA AKTARMA
// ============================================

export async function exportMyCloudReview(
  reviewId: string,
  expectedUserId?: string
): Promise<string> {
  const userId =
    await requireUser(expectedUserId);

  const review =
    await getCloudReview(
      reviewId,
      userId
    );

  if (review.reviewerId !== userId) {
    throw new Error(
      "Review export access denied."
    );
  }

  const history =
    await getCloudReviewHistory(
      review.id,
      userId
    );

  const latest =
    await getCloudReview(
      review.id,
      userId
    );

  if (
    latest.reviewerId !== userId ||
    latest.revision !== review.revision ||

    history.some(
      (entry) =>
        entry.revision >= review.revision
    )
  ) {
    throw new Error(
      "Review changed. Reload before exporting."
    );
  }

  await requireUser(userId);

  return createCloudReviewExport(
    review,
    history
  );
}

// ============================================
// 44. PUAN FORMATLAMA
// ============================================

export function formatReviewAverage(
  value: number | null,
  locale = "tr"
): string {
  if (
    value === null ||
    !Number.isFinite(value) ||
    value < 1 ||
    value > 5
  ) {
    return "—";
  }

  return new Intl.NumberFormat(
    locale,
    {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    }
  ).format(value);
}

// ============================================
// 45. DEĞERLENDİRME DURUMU ETİKETLERİ
// ============================================

export function reviewStatusLabel(
  status: ReviewStatus,
  locale = "tr"
): string {
  const tr = locale === "tr";

  const labels: Record<
    ReviewStatus,
    [string, string]
  > = {
    draft: [
      "Taslak",
      "Draft",
    ],

    pending: [
      "İnceleme bekliyor",
      "Pending review",
    ],

    published: [
      "Yayınlandı",
      "Published",
    ],

    rejected: [
      "Reddedildi",
      "Rejected",
    ],

    withdrawn: [
      "Geri çekildi",
      "Withdrawn",
    ],
  };

  return labels[status][tr ? 0 : 1];
}
