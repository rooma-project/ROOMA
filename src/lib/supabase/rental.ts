
"use client";

import { supabase } from "@/lib/supabase/client";

import {
  rentalKey,
  readRentalDraft,
  rentalCost,
  emptyRentalDraft,
  type RentalDraft,
} from "@/lib/rentalPlan";

import {
  FIRST_DATE,
  LAST_DATE,
  dateAllowed,
  validCalendarInterval,
  type CalendarRange,
  type CalendarInterval,
} from "@/lib/calendarDate";

// ============================================
// 1. BACKEND VERİ MODELLERİ
// ============================================

export type RentalStatus =
  | "pending"
  | "accepted"
  | "declined"
  | "cancelled";

export type RentalAction =
  | "accept"
  | "decline"
  | "cancel";

export type RentalActor =
  | "student"
  | "host";

export type RentalQuote = {
  roomId: string;
  arrivalDate: string;
  departureDate: string;
  currency: string;
  nights: number;
  monthlyRent: number;
  monthlyUtilities: number;
  rent: number;
  bills: number;
  stay: number;
  deposit: number;
  total: number;
  available: boolean;
};

export type RentalRoom = {
  id: string;
  title: string;
  city: string;
  hostId: string;
  status: string;
  isDemo: boolean;
};

export type CloudRentalRequest = {
  id: string;
  roomId: string;
  roomTitle: string;

  studentId: string;
  hostId: string;

  dates: CalendarRange;

  nights: number;

  currency: string;

  monthlyRent: number;
  monthlyUtilities: number;

  rent: number;
  bills: number;
  stay: number;
  deposit: number;
  total: number;

  studentNote: string;
  hostNote: string;

  status: RentalStatus;

  revision: number;

  createdAt: string;
  updatedAt: string;
  acceptedAt: string | null;
};

export type CloudRentalHistory = {
  id: string;
  requestId: string;
  revision: number;
  snapshot: CloudRentalRequest;
  changedBy: string | null;
  createdAt: string;
};

export type CloudRentalBlock =
  CalendarInterval & {
    id: string;
    roomId: string;
    hostId: string;
    active: boolean;
    createdAt: string;
    deactivatedAt: string | null;
  };

export type RentalLegacyArchive = {
  id: string;
  sourceKey: string;
  rawData: string;
  createdAt: string;
};

export type LegacyRentalEntry = {
  key: string;
  roomId: number;
  rawData: string;
};

export type RentalMigrationResult = {
  processed: number;
  archiveIds: string[];
  backupKeys: string[];
};

export type RentalWorkspace = {
  room: RentalRoom;

  actor: RentalActor;

  requests: CloudRentalRequest[];

  currentRequest: CloudRentalRequest | null;

  blockedDates: CalendarInterval[];

  ownerBlocks: CloudRentalBlock[];

  canRequest: boolean;

  canManageAvailability: boolean;
};

export type RentalDashboard = {
  studentRequests: CloudRentalRequest[];

  hostRequests: CloudRentalRequest[];

  pendingStudentRequests: CloudRentalRequest[];

  pendingHostRequests: CloudRentalRequest[];

  acceptedStudentRequests: CloudRentalRequest[];

  acceptedHostRequests: CloudRentalRequest[];

  ownedRooms: RentalRoom[];
};

// ============================================
// 2. SUPABASE SATIR MODELLERİ
// ============================================

type Numeric = number | string;

type RentalRow = {
  id: string;
  room_id: string;
  student_id: string;
  host_id: string;

  arrival_date: string;
  departure_date: string;

  nights: number;

  room_title: string;
  currency: string;

  monthly_rent: Numeric;
  monthly_utilities: Numeric;

  deposit: Numeric;

  rent_cost: Numeric;
  utilities_cost: Numeric;
  stay_cost: Numeric;
  total_cost: Numeric;

  student_note: string;
  host_note: string;

  status: RentalStatus;

  revision: Numeric;

  created_at: string;
  updated_at: string;
  accepted_at: string | null;
};

type RoomRow = {
  id: string;
  title: string;
  city: string;
  owner_id: string;
  status: string;
  is_demo: boolean;
};

type HistoryRow = {
  id: string;
  request_id: string;
  revision: Numeric;
  snapshot: RentalRow;
  changed_by: string | null;
  created_at: string;
};

type BlockRow = {
  id: string;
  room_id: string;
  host_id: string;
  start_date: string;
  end_date: string;
  active: boolean;
  created_at: string;
  deactivated_at: string | null;
};

type AvailabilityRow = {
  start_date: string;
  end_date: string;
};

type LegacyRow = {
  id: string;
  source_key: string;
  raw_data: string;
  created_at: string;
};

type QuoteRow = {
  roomId: string;
  arrivalDate: string;
  departureDate: string;
  currency: string;
  nights: Numeric;
  monthlyRent: Numeric;
  monthlyUtilities: Numeric;
  rent: Numeric;
  bills: Numeric;
  stay: Numeric;
  deposit: Numeric;
  total: Numeric;
  available: boolean;
};

// ============================================
// 3. SABİTLER
// ============================================

const RENTAL_COLUMNS =
  "id,room_id,student_id,host_id,arrival_date,departure_date,nights,room_title,currency,monthly_rent,monthly_utilities,deposit,rent_cost,utilities_cost,stay_cost,total_cost,student_note,host_note,status,revision,created_at,updated_at,accepted_at";

const ROOM_COLUMNS =
  "id,title,city,owner_id,status,is_demo";

const HISTORY_COLUMNS =
  "id,request_id,revision,snapshot,changed_by,created_at";

const BLOCK_COLUMNS =
  "id,room_id,host_id,start_date,end_date,active,created_at,deactivated_at";

const LEGACY_COLUMNS =
  "id,source_key,raw_data,created_at";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LEGACY_KEY_PATTERN =
  /^rooma:rental-draft:v1:([1-9][0-9]*)$/;

const VALID_STATUSES: RentalStatus[] = [
  "pending",
  "accepted",
  "declined",
  "cancelled",
];

const DEMO_ROOM_IDS = new Set([
  "b8f0dc11-0000-4000-8000-000000000001",
  "b8f0dc11-0000-4000-8000-000000000002",
  "b8f0dc11-0000-4000-8000-000000000003",
]);

const PAGE_SIZE = 100;

const MAX_ARCHIVE_BYTES = 2_097_152;

export const RENTAL_ZONE =
  "Europe/Istanbul";

export const CLOUD_RENTAL_EVENT =
  "rooma:cloud-rental-change";

export const LEGACY_RENTAL_EVENT =
  "rooma:rental-draft-change";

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

function requireInteger(
  value: Numeric,
  minimum = 1
): number {
  const number = Number(value);

  if (
    !Number.isSafeInteger(number) ||
    number < minimum
  ) {
    throw new Error(
      "Invalid integer value."
    );
  }

  return number;
}

function requireMoney(
  value: Numeric
): number {
  if (
    typeof value !== "number" &&
    (
      typeof value !== "string" ||
      !/^\d+(?:\.\d+)?$/.test(value)
    )
  ) {
    throw new Error(
      "Invalid monetary value."
    );
  }

  const number = Number(value);

  if (
    !Number.isFinite(number) ||
    number < 0 ||
    !Number.isSafeInteger(
      Math.round(number * 100)
    )
  ) {
    throw new Error(
      "Invalid monetary value."
    );
  }

  return number;
}

function requireCurrency(
  value: string
): string {
  if (
    typeof value !== "string" ||
    !/^[A-Z]{3}$/.test(value)
  ) {
    throw new Error(
      "Invalid currency."
    );
  }

  return value;
}

function requireNote(
  value: string
): string {
  if (
    typeof value !== "string" ||
    Array.from(value).length > 1000
  ) {
    throw new Error(
      "Notes cannot exceed 1000 characters."
    );
  }

  return value.trim();
}

function requireStatus(
  value: RentalStatus
): RentalStatus {
  if (
    !VALID_STATUSES.includes(value)
  ) {
    throw new Error(
      "Unknown rental status."
    );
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
// 6. TARİH VE SAAT DİLİMİ
// ============================================

// SQL ile aynı saat dilimi kullanılır.
// Tarayıcının bulunduğu ülkeye bağlı değildir.

export function rentalToday(
  now = new Date()
): string {
  const parts =
    new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone: RENTAL_ZONE,
        calendar: "gregory",
        numberingSystem: "latn",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }
    ).formatToParts(now);

  const get = (type: string) =>
    parts.find(
      (part) => part.type === type
    )?.value ?? "";

  return [
    get("year"),
    get("month"),
    get("day"),
  ].join("-");
}

// ============================================
// 7. KONAKLAMA TARİHİ DOĞRULAMA
// ============================================

export function validRentalDates(
  dates: CalendarRange,

  min = FIRST_DATE,

  max = LAST_DATE
): boolean {
  return (
    dateAllowed(
      dates.start,
      min,
      max
    ) &&

    dateAllowed(
      dates.end,
      min,
      max
    ) &&

    dates.start < dates.end
  );
}

function requireDates(
  dates: CalendarRange,

  futureOnly = false
): CalendarRange {
  if (
    !dates ||
    !validRentalDates(
      dates,

      futureOnly
        ? rentalToday()
        : FIRST_DATE,

      LAST_DATE
    )
  ) {
    throw new Error(
      "Invalid accommodation dates."
    );
  }

  return {
    start: dates.start,
    end: dates.end,
  };
}

function requireInterval(
  range: CalendarInterval,

  futureOnly = false
): CalendarInterval {
  if (
    !range ||

    !validCalendarInterval(range) ||

    !dateAllowed(
      range.start,

      futureOnly
        ? rentalToday()
        : FIRST_DATE,

      LAST_DATE
    ) ||

    !dateAllowed(
      range.end,
      FIRST_DATE,
      LAST_DATE
    )
  ) {
    throw new Error(
      "Invalid availability range."
    );
  }

  return {
    start: range.start,
    end: range.end,
  };
}

// ============================================
// 8. KONAKLAMA TARİHLERİ ÇAKIŞMA KONTROLÜ
// ============================================

// Orijinal yerel validStay() fonksiyonu
// çıkış gününü de kapalı tarih kontrolüne
// dahil ediyor.
//
// Yeni SQL sistemi ise çıkış gününü
// konaklama gecesi olarak saymıyor.
//
// Bu nedenle cloud sisteminde özel
// çakışma kontrolü kullanıyoruz.

export function rentalDatesBlocked(
  dates: CalendarRange,

  blocks: readonly CalendarInterval[]
): boolean {
  if (!validRentalDates(dates)) {
    return false;
  }

  return blocks.some(
    (block) =>
      validCalendarInterval(block) &&

      block.start < dates.end &&

      block.end >= dates.start
  );
}

export function rentalRangesOverlap(
  first: CalendarRange,

  second: CalendarRange
): boolean {
  return (
    validRentalDates(first) &&

    validRentalDates(second) &&

    first.start < second.end &&

    first.end > second.start
  );
}

// ============================================
// 9. KONAKLAMA GECESİ HESAPLAMA
// ============================================

export function getRentalNights(
  dates: CalendarRange
): number {
  if (!validRentalDates(dates)) {
    return 0;
  }

  const start = Date.parse(
    `${dates.start}T00:00:00Z`
  );

  const end = Date.parse(
    `${dates.end}T00:00:00Z`
  );

  return Math.round(
    (end - start) / 86_400_000
  );
}

// ============================================
// 10. SUPABASE MODEL DÖNÜŞÜMLERİ
// ============================================

function fromRoomRow(
  row: RoomRow
): RentalRoom {
  const id = requireUuid(row.id);

  return {
    id,

    title: row.title,
    city: row.city,

    hostId:
      requireUuid(row.owner_id),

    status: row.status,

    isDemo:
      Boolean(row.is_demo) ||
      DEMO_ROOM_IDS.has(id),
  };
}

function fromRentalRow(
  row: RentalRow
): CloudRentalRequest {
  const dates = requireDates({
    start: row.arrival_date,
    end: row.departure_date,
  });

  const nights =
    requireInteger(row.nights);

  if (
    nights !== getRentalNights(dates)
  ) {
    throw new Error(
      "Rental duration could not be verified."
    );
  }

  return {
    id:
      requireUuid(row.id),

    roomId:
      requireUuid(row.room_id),

    roomTitle:
      row.room_title,

    studentId:
      requireUuid(row.student_id),

    hostId:
      requireUuid(row.host_id),

    dates,

    nights,

    currency:
      requireCurrency(row.currency),

    monthlyRent:
      requireMoney(row.monthly_rent),

    monthlyUtilities:
      requireMoney(row.monthly_utilities),

    rent:
      requireMoney(row.rent_cost),

    bills:
      requireMoney(row.utilities_cost),

    stay:
      requireMoney(row.stay_cost),

    deposit:
      requireMoney(row.deposit),

    total:
      requireMoney(row.total_cost),

    studentNote:
      row.student_note,

    hostNote:
      row.host_note,

    status:
      requireStatus(row.status),

    revision:
      requireInteger(row.revision),

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,

    acceptedAt:
      row.accepted_at,
  };
}

function fromHistoryRow(
  row: HistoryRow
): CloudRentalHistory {
  const snapshot =
    fromRentalRow(row.snapshot);

  const revision =
    requireInteger(row.revision);

  if (
    snapshot.id !== row.request_id ||

    snapshot.revision !== revision
  ) {
    throw new Error(
      "Rental history could not be verified."
    );
  }

  return {
    id: row.id,

    requestId:
      row.request_id,

    revision,

    snapshot,

    changedBy:
      row.changed_by,

    createdAt:
      row.created_at,
  };
}

function fromBlockRow(
  row: BlockRow
): CloudRentalBlock {
  const range =
    requireInterval({
      start: row.start_date,
      end: row.end_date,
    });

  return {
    id:
      requireUuid(row.id),

    roomId:
      requireUuid(row.room_id),

    hostId:
      requireUuid(row.host_id),

    ...range,

    active:
      row.active,

    createdAt:
      row.created_at,

    deactivatedAt:
      row.deactivated_at,
  };
}

function fromLegacyRow(
  row: LegacyRow
): RentalLegacyArchive {
  return {
    id:
      row.id,

    sourceKey:
      row.source_key,

    rawData:
      row.raw_data,

    createdAt:
      row.created_at,
  };
}

function fromQuoteRow(
  row: QuoteRow
): RentalQuote {
  const dates =
    requireDates({
      start: row.arrivalDate,
      end: row.departureDate,
    });

  const nights =
    requireInteger(row.nights);

  if (
    nights !== getRentalNights(dates) ||

    typeof row.available !== "boolean"
  ) {
    throw new Error(
      "Rental quote could not be verified."
    );
  }

  return {
    roomId:
      requireUuid(row.roomId),

    arrivalDate:
      dates.start,

    departureDate:
      dates.end,

    currency:
      requireCurrency(row.currency),

    nights,

    monthlyRent:
      requireMoney(row.monthlyRent),

    monthlyUtilities:
      requireMoney(row.monthlyUtilities),

    rent:
      requireMoney(row.rent),

    bills:
      requireMoney(row.bills),

    stay:
      requireMoney(row.stay),

    deposit:
      requireMoney(row.deposit),

    total:
      requireMoney(row.total),

    available:
      row.available,
  };
}

// ============================================
// 11. SAYFALANMIŞ VERİ OKUMA
// ============================================

// Supabase varsayılan satır sınırı
// nedeniyle kayıtların eksik kalmasını
// mümkün olduğunca önlüyoruz.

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

    const page =
      data ?? [];

    rows.push(...page);

    if (page.length < PAGE_SIZE) {
      return rows;
    }

    offset += PAGE_SIZE;
  }
}

// ============================================
// 12. CLOUD DEĞİŞİKLİK BİLDİRİMİ
// ============================================

export function notifyRentalChange(): void {
  if (
    typeof window !== "undefined"
  ) {
    window.dispatchEvent(
      new Event(CLOUD_RENTAL_EVENT)
    );
  }
}

export function subscribeCloudRental(
  callback: () => void
): () => void {
  if (
    typeof window === "undefined"
  ) {
    return () => {};
  }

  window.addEventListener(
    CLOUD_RENTAL_EVENT,
    callback
  );

  return () => {
    window.removeEventListener(
      CLOUD_RENTAL_EVENT,
      callback
    );
  };
}

// ============================================
// 13. GERÇEK İLAN BİLGİLERİNİ GETİR
// ============================================

export async function getRentalRoom(
  roomId: string
): Promise<RentalRoom> {
  const { data, error } =
    await supabase
      .from("rooms")
      .select(ROOM_COLUMNS)
      .eq(
        "id",
        requireUuid(roomId)
      )
      .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error(
      "Listing unavailable."
    );
  }

  return fromRoomRow(
    data as RoomRow
  );
}

// ============================================
// 14. İLAN SAHİBİNİN İLANLARI
// ============================================

export async function getMyRentalRooms(
  expectedUserId?: string
): Promise<RentalRoom[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows =
    await readAllPages<RoomRow>(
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
    .filter(
      (room) => !room.isDemo
    );
}

// ============================================
// 15. GERÇEK KULLANICI ROLÜ
// ============================================

export function getRentalActor(
  request: CloudRentalRequest,

  userId: string
): RentalActor | null {
  if (request.studentId === userId) {
    return "student";
  }

  if (request.hostId === userId) {
    return "host";
  }

  return null;
}

// ============================================
// 16. BAŞVURU DURUM YARDIMCILARI
// ============================================

export function isPendingRental(
  request: CloudRentalRequest
): boolean {
  return request.status === "pending";
}

export function isAcceptedRental(
  request: CloudRentalRequest
): boolean {
  return request.status === "accepted";
}

export function isActiveRental(
  request: CloudRentalRequest,

  today = rentalToday()
): boolean {
  return (
    (
      request.status === "pending" ||

      request.status === "accepted"
    ) &&

    request.dates.end > today
  );
}

export function hasRentalStarted(
  request: CloudRentalRequest,

  today = rentalToday()
): boolean {
  return (
    request.status === "accepted" &&

    request.dates.start <= today
  );
}

// ============================================
// 17. TEK BAŞVURU GETİR
// ============================================

export async function getRentalRequest(
  requestId: string,

  expectedUserId?: string
): Promise<CloudRentalRequest> {
  const userId =
    await requireUser(expectedUserId);

  const { data, error } =
    await supabase
      .from("rental_requests")
      .select(RENTAL_COLUMNS)
      .eq(
        "id",
        requireUuid(requestId)
      )
      .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error(
      "Rental application unavailable."
    );
  }

  const request =
    fromRentalRow(
      data as RentalRow
    );

  if (
    !getRentalActor(
      request,
      userId
    )
  ) {
    throw new Error(
      "Rental application access denied."
    );
  }

  await requireUser(userId);

  return request;
}

// ============================================
// 18. KULLANICININ TÜM BAŞVURULARI
// ============================================

export async function getMyRentalRequests(
  expectedUserId?: string
): Promise<CloudRentalRequest[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows =
    await readAllPages<RentalRow>(
      (from, to) =>
        supabase
          .from("rental_requests")
          .select(RENTAL_COLUMNS)
          .or(
            `student_id.eq.${userId},host_id.eq.${userId}`
          )
          .order("created_at", {
            ascending: false,
          })
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows
    .map(fromRentalRow)
    .filter(
      (request) =>
        getRentalActor(
          request,
          userId
        ) !== null
    );
}

// ============================================
// 19. İLANA AİT BAŞVURULAR
// ============================================

export async function getRoomRentalRequests(
  roomId: string,

  expectedUserId?: string
): Promise<CloudRentalRequest[]> {
  const userId =
    await requireUser(expectedUserId);

  const id = requireUuid(roomId);

  const rows =
    await readAllPages<RentalRow>(
      (from, to) =>
        supabase
          .from("rental_requests")
          .select(RENTAL_COLUMNS)
          .eq("room_id", id)
          .or(
            `student_id.eq.${userId},host_id.eq.${userId}`
          )
          .order("created_at", {
            ascending: false,
          })
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows
    .map(fromRentalRow)
    .filter(
      (request) =>
        getRentalActor(
          request,
          userId
        ) !== null
    );
}

// ============================================
// 20. ÖĞRENCİNİN BAŞVURULARI
// ============================================

export async function getStudentRentalRequests(
  expectedUserId?: string
): Promise<CloudRentalRequest[]> {
  const userId =
    await requireUser(expectedUserId);

  const requests =
    await getMyRentalRequests(userId);

  return requests.filter(
    (request) =>
      request.studentId === userId
  );
}

// ============================================
// 21. İLAN SAHİBİNE GELEN BAŞVURULAR
// ============================================

export async function getHostRentalRequests(
  expectedUserId?: string
): Promise<CloudRentalRequest[]> {
  const userId =
    await requireUser(expectedUserId);

  const requests =
    await getMyRentalRequests(userId);

  return requests.filter(
    (request) =>
      request.hostId === userId
  );
}

// ============================================
// 22. KONAKLAMAYA KAPALI TARİHLER
// ============================================

// Kabul edilen konaklamaların tarihleri
// ve manuel kapalı tarih aralıkları.
//
// Diğer öğrencilerin özel bilgileri
// bu fonksiyonla döndürülmez.

export async function getRentalAvailability(
  roomId: string
): Promise<CalendarInterval[]> {
  const id =
    requireUuid(roomId);

  const rows =
    await readAllPages<AvailabilityRow>(
      (from, to) =>
        supabase
          .rpc(
            "rooma_get_rental_availability",
            {
              p_room_id: id,
            }
          )
          .range(from, to)
    );

  return rows.map(
    (row) =>
      requireInterval({
        start: row.start_date,
        end: row.end_date,
      })
  );
}

// ============================================
// 23. İLAN SAHİBİ TAKVİMİ
// ============================================

export async function getOwnerRentalBlocks(
  roomId: string,

  expectedUserId?: string
): Promise<CloudRentalBlock[]> {
  const userId =
    await requireUser(expectedUserId);

  const room =
    await getRentalRoom(roomId);

  if (room.hostId !== userId) {
    throw new Error(
      "Availability management denied."
    );
  }

  const rows =
    await readAllPages<BlockRow>(
      (from, to) =>
        supabase
          .from("rental_availability_blocks")
          .select(BLOCK_COLUMNS)
          .eq("room_id", room.id)
          .order("start_date")
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows.map(fromBlockRow);
}

// ============================================
// 24. KİRALAMA ÇALIŞMA ALANI
// ============================================

export async function getRentalWorkspace(
  roomId: string,

  expectedUserId?: string
): Promise<RentalWorkspace> {
  const userId =
    await requireUser(expectedUserId);

  const room =
    await getRentalRoom(roomId);

  const actor: RentalActor =
    room.hostId === userId

      ? "host"

      : "student";

  const [
    requests,
    blockedDates,
    ownerBlocks,
  ] = await Promise.all([
    getRoomRentalRequests(
      room.id,
      userId
    ),

    getRentalAvailability(
      room.id
    ),

    actor === "host"
      ? getOwnerRentalBlocks(
          room.id,
          userId
        )
      : Promise.resolve(
          [] as CloudRentalBlock[]
        ),
  ]);

  const ownRequests =
    requests.filter(
      (request) =>
        request.studentId === userId
    );

  const pending =
    ownRequests.find(
      (request) =>
        request.status === "pending"
    ) ?? null;

  const currentRequest =
    actor === "student"

      ? pending ??

        ownRequests.find(
          (request) =>
            isActiveRental(request)
        ) ??

        ownRequests[0] ??

        null

      : null;

  await requireUser(userId);

  return {
    room,

    actor,

    requests,

    currentRequest,

    blockedDates,

    ownerBlocks,

    canRequest:
      actor === "student" &&

      room.status === "published" &&

      !room.isDemo &&

      pending === null,

    canManageAvailability:
      actor === "host" &&

      !room.isDemo,
  };
}

// ============================================
// 25. ORİJİNAL MALİYET HESAPLAMASI
// ============================================

// Mevcut rentalPlan.ts algoritması korunur.
//
// Bu sonuç yerel bir önizlemedir.
// Gerçek başvurularda Supabase fiyatı
// esas alınır.

export function calculateLocalRentalCost(
  dates: CalendarRange,

  monthlyRent: number,

  monthlyUtilities: number,

  deposit: number
): ReturnType<typeof rentalCost> {
  if (!validRentalDates(dates)) {
    return null;
  }

  const draft: RentalDraft = {
    ...emptyRentalDraft(),

    dates: {
      ...dates,
    },

    blocked: [],
  };

  return rentalCost(
    draft,
    monthlyRent,
    monthlyUtilities,
    deposit
  );
}

// ============================================
// 26. GERÇEK MALİYET ÖNİZLEMESİ
// ============================================

// Fiyatlar doğrudan Supabase'den gelir.
//
// Bu fonksiyon misafir kullanıcılar
// tarafından da çağrılabilir.
//
// Başvuru veya rezervasyon oluşturmaz.

export async function getRentalQuote(
  roomId: string,

  dates: CalendarRange
): Promise<RentalQuote> {
  const id =
    requireUuid(roomId);

  const checked =
    requireDates(dates, true);

  const { data, error } =
    await supabase.rpc(
      "rooma_get_rental_quote",
      {
        p_room_id:
          id,

        p_arrival:
          checked.start,

        p_departure:
          checked.end,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const quote =
    fromQuoteRow(
      unwrapRpc<QuoteRow>(data)
    );

  if (
    quote.roomId !== id ||

    quote.arrivalDate !== checked.start ||

    quote.departureDate !== checked.end
  ) {
    throw new Error(
      "Unexpected rental quote."
    );
  }

  return quote;
}

// ============================================
// 27. FİYAT KARŞILAŞTIRMA
// ============================================

export function sameRentalQuote(
  first: RentalQuote,

  second: RentalQuote
): boolean {
  return (
    first.roomId === second.roomId &&

    first.arrivalDate ===
      second.arrivalDate &&

    first.departureDate ===
      second.departureDate &&

    first.currency === second.currency &&

    first.nights === second.nights &&

    first.monthlyRent ===
      second.monthlyRent &&

    first.monthlyUtilities ===
      second.monthlyUtilities &&

    first.rent === second.rent &&

    first.bills === second.bills &&

    first.stay === second.stay &&

    first.deposit === second.deposit &&

    first.total === second.total &&

    first.available === second.available
  );
}

export function rentalQuoteMatchesRequest(
  quote: RentalQuote,

  request: CloudRentalRequest
): boolean {
  return (
    quote.roomId === request.roomId &&

    quote.arrivalDate ===
      request.dates.start &&

    quote.departureDate ===
      request.dates.end &&

    quote.currency === request.currency &&

    quote.nights === request.nights &&

    quote.monthlyRent ===
      request.monthlyRent &&

    quote.monthlyUtilities ===
      request.monthlyUtilities &&

    quote.rent === request.rent &&

    quote.bills === request.bills &&

    quote.stay === request.stay &&

    quote.deposit === request.deposit &&

    quote.total === request.total
  );
}

// ============================================
// 28. GERÇEK KİRALAMA BAŞVURUSU
// ============================================

export type CreateRentalResult = {
  request: CloudRentalRequest;

  priceChanged: boolean;
};

export async function createCloudRentalRequest(
  roomId: string,

  dates: CalendarRange,

  studentNote: string,

  confirmedQuote: RentalQuote,

  confirmed: boolean,

  expectedUserId?: string
): Promise<CreateRentalResult> {
  if (!confirmed) {
    throw new Error(
      "Rental application requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const checked =
    requireDates(dates, true);

  const note =
    requireNote(studentNote);

  const workspace =
    await getRentalWorkspace(
      roomId,
      userId
    );

  if (!workspace.canRequest) {
    throw new Error(
      "A new rental application is unavailable."
    );
  }

  if (
    rentalDatesBlocked(
      checked,
      workspace.blockedDates
    )
  ) {
    throw new Error(
      "The selected accommodation dates are unavailable."
    );
  }

  // Başvuru gönderilmeden hemen önce
  // gerçek fiyatları yeniden kontrol et.

  const currentQuote =
    await getRentalQuote(
      workspace.room.id,
      checked
    );

  if (!currentQuote.available) {
    throw new Error(
      "The selected accommodation dates are unavailable."
    );
  }

  if (
    !sameRentalQuote(
      confirmedQuote,
      currentQuote
    )
  ) {
    throw new Error(
      "Rental price changed. Review the updated quote before applying."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_create_rental_request",
      {
        p_room_id:
          workspace.room.id,

        p_arrival:
          checked.start,

        p_departure:
          checked.end,

        p_student_note:
          note,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const request =
    fromRentalRow(
      unwrapRpc<RentalRow>(data)
    );

  if (
    request.roomId !==
      workspace.room.id ||

    request.studentId !== userId ||

    request.hostId !==
      workspace.room.hostId ||

    request.status !== "pending" ||

    request.dates.start !== checked.start ||

    request.dates.end !== checked.end
  ) {
    throw new Error(
      "Rental application result could not be verified."
    );
  }

  // Fiyat kontrolü ve başvuru oluşturma
  // ayrı RPC işlemleridir.
  //
  // Aradaki olası fiyat değişikliği
  // arayüzde açıkça bildirilecektir.

  const priceChanged =
    !rentalQuoteMatchesRequest(
      currentQuote,
      request
    );

  await requireUser(userId);

  notifyRentalChange();

  return {
    request,

    priceChanged,
  };
}

// ============================================
// 29. BAŞVURU İŞLEMİ YETKİ KONTROLÜ
// ============================================

// Arayüz için yardımcı kontrol.
// Asıl yetki kontrolü Supabase RPC'dedir.

export function canPerformRentalAction(
  request: CloudRentalRequest,

  userId: string,

  action: RentalAction,

  today = rentalToday()
): boolean {
  const actor =
    getRentalActor(
      request,
      userId
    );

  if (!actor) {
    return false;
  }

  if (action === "accept") {
    return (
      actor === "host" &&

      request.status === "pending" &&

      request.dates.start >= today
    );
  }

  if (action === "decline") {
    return (
      actor === "host" &&

      request.status === "pending"
    );
  }

  if (action === "cancel") {
    if (request.status === "pending") {
      return true;
    }

    return (
      request.status === "accepted" &&

      request.dates.start > today
    );
  }

  return false;
}

// ============================================
// 30. BAŞVURU DURUMUNU GÜNCELLE
// ============================================

export async function updateCloudRentalRequest(
  requestId: string,

  action: RentalAction,

  expectedRevision: number,

  hostNote: string | null,

  confirmed: boolean,

  expectedUserId?: string
): Promise<CloudRentalRequest> {
  if (!confirmed) {
    throw new Error(
      "Rental action requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const request =
    await getRentalRequest(
      requestId,
      userId
    );

  const revision =
    requireInteger(expectedRevision);

  if (
    request.revision !== revision
  ) {
    throw new Error(
      "Rental application changed. Reload required."
    );
  }

  if (
    !canPerformRentalAction(
      request,
      userId,
      action
    )
  ) {
    throw new Error(
      "Invalid rental action or user role."
    );
  }

  const actor =
    getRentalActor(
      request,
      userId
    );

  if (
    hostNote !== null &&

    actor !== "host"
  ) {
    throw new Error(
      "Only the host can write a host note."
    );
  }

  const note =
    hostNote === null

      ? null

      : requireNote(hostNote);

  // Kabul işleminde müsaitliği
  // tekrar kontrol et.

  if (action === "accept") {
    const room =
      await getRentalRoom(
        request.roomId
      );

    if (
      room.isDemo ||

      room.status !== "published" ||

      room.hostId !== userId
    ) {
      throw new Error(
        "Listing is no longer available."
      );
    }

    const blocks =
      await getRentalAvailability(
        request.roomId
      );

    if (
      rentalDatesBlocked(
        request.dates,
        blocks
      )
    ) {
      throw new Error(
        "Accommodation dates are no longer available."
      );
    }
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_update_rental_request",
      {
        p_request_id:
          request.id,

        p_action:
          action,

        p_expected_revision:
          revision,

        p_host_note:
          note,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved =
    fromRentalRow(
      unwrapRpc<RentalRow>(data)
    );

  const expectedStatus: RentalStatus =
    action === "accept"

      ? "accepted"

      : action === "decline"

        ? "declined"

        : "cancelled";

  if (
    saved.id !== request.id ||

    saved.roomId !== request.roomId ||

    saved.studentId !== request.studentId ||

    saved.hostId !== request.hostId ||

    saved.status !== expectedStatus ||

    saved.revision !== revision + 1 ||

    saved.dates.start !== request.dates.start ||

    saved.dates.end !== request.dates.end ||

    saved.currency !== request.currency ||

    saved.monthlyRent !== request.monthlyRent ||

    saved.monthlyUtilities !==
      request.monthlyUtilities ||

    saved.rent !== request.rent ||

    saved.bills !== request.bills ||

    saved.stay !== request.stay ||

    saved.deposit !== request.deposit ||

    saved.total !== request.total
  ) {
    throw new Error(
      "Rental update result could not be verified."
    );
  }

  await requireUser(userId);

  notifyRentalChange();

  return saved;
}

// ============================================
// 31. BAŞVURUYU KABUL ET
// ============================================

export function acceptCloudRental(
  requestId: string,

  revision: number,

  hostNote: string,

  confirmed: boolean,

  expectedUserId?: string
) {
  return updateCloudRentalRequest(
    requestId,

    "accept",

    revision,

    hostNote,

    confirmed,

    expectedUserId
  );
}

// ============================================
// 32. BAŞVURUYU REDDET
// ============================================

export function declineCloudRental(
  requestId: string,

  revision: number,

  hostNote: string,

  confirmed: boolean,

  expectedUserId?: string
) {
  return updateCloudRentalRequest(
    requestId,

    "decline",

    revision,

    hostNote,

    confirmed,

    expectedUserId
  );
}

// ============================================
// 33. BAŞVURUYU İPTAL ET
// ============================================

export function cancelCloudRental(
  requestId: string,

  revision: number,

  confirmed: boolean,

  expectedUserId?: string
) {
  return updateCloudRentalRequest(
    requestId,

    "cancel",

    revision,

    null,

    confirmed,

    expectedUserId
  );
}

// ============================================
// 34. BAŞVURU DEĞİŞİKLİK GEÇMİŞİ
// ============================================

export async function getRentalHistory(
  requestId: string,

  expectedUserId?: string
): Promise<CloudRentalHistory[]> {
  const userId =
    await requireUser(expectedUserId);

  const request =
    await getRentalRequest(
      requestId,
      userId
    );

  const rows =
    await readAllPages<HistoryRow>(
      (from, to) =>
        supabase
          .from("rental_request_history")
          .select(HISTORY_COLUMNS)
          .eq("request_id", request.id)
          .order("revision", {
            ascending: false,
          })
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows.map(fromHistoryRow);
}

// ============================================
// 35. KONAKLAMAYA KAPALI TARİH EKLE
// ============================================

export async function addCloudRentalBlock(
  roomId: string,

  range: CalendarInterval,

  confirmed: boolean,

  expectedUserId?: string
): Promise<CloudRentalBlock> {
  if (!confirmed) {
    throw new Error(
      "Availability change requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const room =
    await getRentalRoom(roomId);

  if (
    room.hostId !== userId ||

    room.isDemo
  ) {
    throw new Error(
      "Availability management denied."
    );
  }

  const checked =
    requireInterval(
      range,
      true
    );

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_add_rental_block",
      {
        p_room_id:
          room.id,

        p_start_date:
          checked.start,

        p_end_date:
          checked.end,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const block =
    fromBlockRow(
      unwrapRpc<BlockRow>(data)
    );

  if (
    block.roomId !== room.id ||

    !block.active ||

    block.start !== checked.start ||

    block.end !== checked.end
  ) {
    throw new Error(
      "Availability block could not be verified."
    );
  }

  await requireUser(userId);

  notifyRentalChange();

  return block;
}

// ============================================
// 36. KAPALI TARİHİ YENİDEN AÇ
// ============================================

export async function removeCloudRentalBlock(
  roomId: string,

  blockId: string,

  confirmed: boolean,

  expectedUserId?: string
): Promise<boolean> {
  if (!confirmed) {
    throw new Error(
      "Availability removal requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const room =
    await getRentalRoom(roomId);

  if (
    room.hostId !== userId ||

    room.isDemo
  ) {
    throw new Error(
      "Availability management denied."
    );
  }

  const id =
    requireUuid(blockId);

  const blocks =
    await getOwnerRentalBlocks(
      room.id,
      userId
    );

  const block =
    blocks.find(
      (item) => item.id === id
    );

  if (!block) {
    throw new Error(
      "Availability block unavailable."
    );
  }

  if (!block.active) {
    return true;
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_remove_rental_block",
      {
        p_block_id: id,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  if (data !== true) {
    throw new Error(
      "Availability change could not be verified."
    );
  }

  await requireUser(userId);

  notifyRentalChange();

  return true;
}

// ============================================
// 37. KİRALAMA DASHBOARD VERİLERİ
// ============================================

export async function getRentalDashboard(
  expectedUserId?: string
): Promise<RentalDashboard> {
  const userId =
    await requireUser(expectedUserId);

  const [
    requests,
    ownedRooms,
  ] = await Promise.all([
    getMyRentalRequests(userId),

    getMyRentalRooms(userId),
  ]);

  const studentRequests =
    requests.filter(
      (request) =>
        request.studentId === userId
    );

  const hostRequests =
    requests.filter(
      (request) =>
        request.hostId === userId
    );

  await requireUser(userId);

  return {
    studentRequests,

    hostRequests,

    ownedRooms,

    pendingStudentRequests:
      studentRequests.filter(
        isPendingRental
      ),

    pendingHostRequests:
      hostRequests.filter(
        isPendingRental
      ),

    acceptedStudentRequests:
      studentRequests.filter(
        isAcceptedRental
      ),

    acceptedHostRequests:
      hostRequests.filter(
        isAcceptedRental
      ),
  };
}

// ============================================
// 38. BAŞVURU ÖZET SAYILARI
// ============================================

export function getRentalCounts(
  requests: CloudRentalRequest[]
) {
  return {
    total:
      requests.length,

    pending:
      requests.filter(
        (item) =>
          item.status === "pending"
      ).length,

    accepted:
      requests.filter(
        (item) =>
          item.status === "accepted"
      ).length,

    declined:
      requests.filter(
        (item) =>
          item.status === "declined"
      ).length,

    cancelled:
      requests.filter(
        (item) =>
          item.status === "cancelled"
      ).length,

    active:
      requests.filter(
        (item) =>
          isActiveRental(item)
      ).length,
  };
}

// ============================================
// 39. ESKİ LOCALSTORAGE KAYITLARINI BUL
// ============================================

// Orijinal rentalKey() fonksiyonuyla
// üretilen kayıtları bul.
//
// Diğer ROOMA kayıtlarına dokunma.

export function getLegacyRentalEntries():
  LegacyRentalEntry[] {
  if (
    typeof window === "undefined"
  ) {
    return [];
  }

  const storage =
    window.localStorage;

  const entries:
    LegacyRentalEntry[] = [];

  for (
    let index = 0;
    index < storage.length;
    index += 1
  ) {
    const key =
      storage.key(index);

    if (!key) continue;

    const match =
      key.match(LEGACY_KEY_PATTERN);

    if (!match) continue;

    const roomId =
      Number(match[1]);

    if (
      !Number.isSafeInteger(roomId) ||

      roomId <= 0 ||

      rentalKey(roomId) !== key
    ) {
      continue;
    }

    const rawData =
      storage.getItem(key);

    if (!rawData) {
      continue;
    }

    entries.push({
      key,
      roomId,
      rawData,
    });
  }

  return entries.sort(
    (a, b) => a.roomId - b.roomId
  );
}

// ============================================
// 40. ESKİ BAŞVURUYU ÖNİZLE
// ============================================

export function previewLegacyRental(
  entry: LegacyRentalEntry
): RentalDraft {
  return readRentalDraft(
    entry.rawData
  );
}

// ============================================
// 41. HESABA AİT ESKİ VERİ ARŞİVLERİ
// ============================================

export async function getLegacyRentalArchives(
  expectedUserId?: string
): Promise<RentalLegacyArchive[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows =
    await readAllPages<LegacyRow>(
      (from, to) =>
        supabase
          .from("rental_legacy")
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
// 42. ARŞİVLENMEMİŞ YEREL KAYITLAR
// ============================================

export function findUnarchivedRentalEntries(
  entries: LegacyRentalEntry[],

  archives: RentalLegacyArchive[]
): LegacyRentalEntry[] {
  return entries.filter(
    (entry) =>
      !archives.some(
        (archive) =>
          archive.sourceKey === entry.key &&

          archive.rawData === entry.rawData
      )
  );
}

export async function getUnarchivedRentalEntries(
  expectedUserId?: string
): Promise<LegacyRentalEntry[]> {
  const userId =
    await requireUser(expectedUserId);

  const entries =
    getLegacyRentalEntries();

  const archives =
    await getLegacyRentalArchives(
      userId
    );

  await requireUser(userId);

  return findUnarchivedRentalEntries(
    entries,
    archives
  );
}

// ============================================
// 43. ESKİ YEREL VERİYİ YEDEKLE
// ============================================

function preserveLegacyRental(
  entry: LegacyRentalEntry,

  userId: string
): string {
  if (
    typeof window === "undefined"
  ) {
    throw new Error(
      "Browser storage unavailable."
    );
  }

  const backupKey =
    `rooma:rental-legacy-backup:v1:${userId}:${Date.now()}:${crypto.randomUUID()}`;

  const backup =
    JSON.stringify({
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
      "Local rental backup could not be verified."
    );
  }

  return backupKey;
}

// ============================================
// 44. ESKİ YEREL KAYITLARI ARŞİVLE
// ============================================

// Ham JSON metni değiştirilmeden saklanır.
//
// SQL RPC aynı kullanıcıya ait aynı
// ham kayıt için işlem kilidi kullanır.
//
// Orijinal localStorage anahtarları
// hiçbir şekilde silinmez.

export async function migrateLegacyRental(
  selectedKeys: string[],

  confirmed: boolean,

  expectedUserId: string,

  expectedEntries?: LegacyRentalEntry[]
): Promise<RentalMigrationResult> {
  if (!confirmed) {
    throw new Error(
      "Legacy rental migration requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const keys =
    [...new Set(selectedKeys)];

  if (keys.length === 0) {
    throw new Error(
      "Select at least one legacy rental record."
    );
  }

  const available =
    getLegacyRentalEntries();

  const entries =
    keys.map((key) => {
      const entry =
        available.find(
          (item) => item.key === key
        );

      if (!entry) {
        throw new Error(
          "A selected local rental record is unavailable."
        );
      }

      if (expectedEntries) {
        const previous =
          expectedEntries.find(
            (item) => item.key === key
          );

        if (
          !previous ||

          previous.rawData !== entry.rawData
        ) {
          throw new Error(
            "Local rental data changed. Review your selection again."
          );
        }
      }

      return entry;
    });

  // Arşiv boyutlarını herhangi bir
  // veritabanı yazma işleminden önce kontrol et.

  for (const entry of entries) {
    const bytes =
      new TextEncoder()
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

  const result: RentalMigrationResult = {
    processed: 0,

    archiveIds: [],

    backupKeys: [],
  };

  for (const entry of entries) {
    await requireUser(userId);

    if (
      window.localStorage.getItem(
        entry.key
      ) !== entry.rawData
    ) {
      throw new Error(
        "Local rental data changed. Review the selection again."
      );
    }

    // Önce orijinal yerel veriyi yedekle.

    const backupKey =
      preserveLegacyRental(
        entry,
        userId
      );

    result.backupKeys.push(
      backupKey
    );

    await requireUser(userId);

    // Atomik mükerrer kayıt kontrolü
    // Supabase RPC içerisinde yapılır.

    const { data, error } =
      await supabase.rpc(
        "rooma_archive_rental_legacy",
        {
          p_source_key:
            entry.key,

          p_raw_data:
            entry.rawData,
        }
      );

    if (error) {
      throw new Error(error.message);
    }

    const archive =
      fromLegacyRow(
        unwrapRpc<LegacyRow>(data)
      );

    if (
      archive.sourceKey !== entry.key ||

      archive.rawData !== entry.rawData
    ) {
      throw new Error(
        "Legacy rental archive could not be verified."
      );
    }

    await requireUser(userId);

    // Arşivin güncel hesaba ait
    // olduğunu yeniden doğrula.

    const verification =
      await supabase
        .from("rental_legacy")
        .select(LEGACY_COLUMNS)
        .eq("id", archive.id)
        .eq("user_id", userId)
        .single();

    if (
      verification.error ||

      !verification.data ||

      verification.data.source_key !==
        entry.key ||

      verification.data.raw_data !==
        entry.rawData
    ) {
      throw new Error(
        "Legacy rental archive verification failed."
      );
    }

    result.archiveIds.push(
      archive.id
    );

    result.processed += 1;
  }

  await requireUser(userId);

  notifyRentalChange();

  return result;
}

// ============================================
// 45. ESKİ ARŞİVİ DIŞA AKTAR
// ============================================

export function createRentalArchiveExport(
  archive: RentalLegacyArchive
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
// 46. GERÇEK BAŞVURUYU DIŞA AKTAR
// ============================================

export function createRentalRequestExport(
  request: CloudRentalRequest,

  history: CloudRentalHistory[] = []
): string {
  return JSON.stringify(
    {
      version: 1,

      exportedAt:
        new Date().toISOString(),

      request,

      history:
        history.filter(
          (item) =>
            item.requestId === request.id
        ),
    },

    null,

    2
  );
}

// ============================================
// 47. PARA BİRİMİ FORMATLAMA
// ============================================

export function formatRentalMoney(
  value: number,

  currency: string,

  locale = "tr"
): string {
  return new Intl.NumberFormat(
    locale,
    {
      style: "currency",

      currency:
        requireCurrency(currency),

      minimumFractionDigits: 2,

      maximumFractionDigits: 2,
    }
  ).format(
    requireMoney(value)
  );
}

// ============================================
// 48. KONAKLAMA TARİHİ FORMATLAMA
// ============================================

export function formatRentalDate(
  value: string,

  locale = "tr"
): string {
  if (
    !dateAllowed(
      value,
      FIRST_DATE,
      LAST_DATE
    )
  ) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    locale,
    {
      dateStyle: "medium",
      timeZone: "UTC",
      calendar: "gregory",
    }
  ).format(
    new Date(
      `${value}T00:00:00Z`
    )
  );
}

export function formatRentalRange(
  dates: CalendarRange,

  locale = "tr"
): string {
  return (
    `${formatRentalDate(dates.start, locale)} — ` +

    formatRentalDate(
      dates.end,
      locale
    )
  );
}
