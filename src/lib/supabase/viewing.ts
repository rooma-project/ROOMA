
"use client";

import { supabase } from "@/lib/supabase/client";

import {
  VIEWING_ZONE,
  viewingKey,
  availabilityKey,
  viewingNow,
  futureSlot,
  readViewing,
  readAvailability,
  transitionViewing,
  isActiveRequest,
  type ViewingSlot,
  type ViewingStatus,
  type ViewingAction,
  type ViewingRequest,
} from "@/lib/viewingPlan";

import { validViewing } from "@/lib/rentalPlan";

import {
  FIRST_DATE,
  LAST_DATE,
  dateAllowed,
  validCalendarInterval,
  type CalendarInterval,
} from "@/lib/calendarDate";

// ============================================
// 1. BACKEND VERİ MODELLERİ
// ============================================

export type ViewingActor = "student" | "host";

export type CloudViewingAction = Exclude<
  ViewingAction,
  { type: "request" }
>;

export type CloudViewingRequest = ViewingRequest & {
  id: string;
  roomId: string;
  studentId: string;
  hostId: string;
  timezone: string;
  scheduledAt: string;
  createdAt: string;
  updatedAt: string;
};

export type ViewingRoom = {
  id: string;
  title: string;
  city: string;
  hostId: string;
  status: string;
  isDemo: boolean;
};

export type CloudViewingHistory = {
  id: string;
  requestId: string;
  revision: number;
  snapshot: CloudViewingRequest;
  changedBy: string | null;
  createdAt: string;
};

export type CloudAvailabilityBlock = CalendarInterval & {
  id: string;
  roomId: string;
  hostId: string;
  active: boolean;
  createdAt: string;
  deactivatedAt: string | null;
};

export type ViewingLegacyArchive = {
  id: string;
  sourceKey: string;
  rawData: string;
  createdAt: string;
};

export type LegacyViewingEntry = {
  key: string;
  roomId: number;
  kind: "request" | "availability";
  rawData: string;
};

export type ViewingMigrationResult = {
  archived: number;
  existing: number;
  archiveIds: string[];
  backupKeys: string[];
};

export type ViewingWorkspace = {
  room: ViewingRoom;
  actor: ViewingActor;
  requests: CloudViewingRequest[];
  currentRequest: CloudViewingRequest | null;
  blockedDates: CalendarInterval[];
  ownerBlocks: CloudAvailabilityBlock[];
  canRequest: boolean;
  canManageAvailability: boolean;
};

export type ViewingDashboard = {
  studentRequests: CloudViewingRequest[];
  hostRequests: CloudViewingRequest[];
  activeStudentRequests: CloudViewingRequest[];
  activeHostRequests: CloudViewingRequest[];
  ownedRooms: ViewingRoom[];
};

// ============================================
// 2. SUPABASE SATIR MODELLERİ
// ============================================

type ViewingRow = {
  id: string;
  room_id: string;
  student_id: string;
  host_id: string;
  viewing_date: string;
  viewing_time: string;
  viewing_mode: ViewingSlot["mode"];
  timezone: string;
  scheduled_at: string;
  status: ViewingStatus;
  revision: number | string;
  created_at: string;
  updated_at: string;
};

type HistoryRow = {
  id: string;
  request_id: string;
  revision: number | string;
  snapshot: ViewingRow;
  changed_by: string | null;
  created_at: string;
};

type AvailabilityRow = {
  id: string;
  room_id: string;
  host_id: string;
  start_date: string;
  end_date: string;
  active: boolean;
  created_at: string;
  deactivated_at: string | null;
};

type PublicAvailabilityRow = {
  start_date: string;
  end_date: string;
};

type RoomRow = {
  id: string;
  title: string;
  city: string;
  owner_id: string;
  status: string;
  is_demo: boolean;
};

type LegacyRow = {
  id: string;
  source_key: string;
  raw_data: string;
  created_at: string;
};

// ============================================
// 3. SABİTLER
// ============================================

const VIEWING_COLUMNS =
  "id,room_id,student_id,host_id,viewing_date,viewing_time,viewing_mode,timezone,scheduled_at,status,revision,created_at,updated_at";

const ROOM_COLUMNS =
  "id,title,city,owner_id,status,is_demo";

const HISTORY_COLUMNS =
  "id,request_id,revision,snapshot,changed_by,created_at";

const AVAILABILITY_COLUMNS =
  "id,room_id,host_id,start_date,end_date,active,created_at,deactivated_at";

const LEGACY_COLUMNS =
  "id,source_key,raw_data,created_at";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const REQUEST_PREFIX =
  "rooma:viewing-request:v1:";

const AVAILABILITY_PREFIX =
  "rooma:owner-availability:v1:";

const MAX_ARCHIVE_BYTES = 2_097_152;

const PAGE_SIZE = 100;

export const CLOUD_VIEWING_EVENT =
  "rooma:cloud-viewing-change";

const VALID_STATUSES: ViewingStatus[] = [
  "pending",
  "proposed",
  "confirmed",
  "declined",
  "cancelled",
];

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

function requireRevision(
  value: number | string
): number {
  const revision = Number(value);

  if (
    !Number.isSafeInteger(revision) ||
    revision < 1
  ) {
    throw new Error(
      "Invalid viewing revision."
    );
  }

  return revision;
}

function requireSlot(
  slot: ViewingSlot,
  mustBeFuture = false
): ViewingSlot {
  if (
    !slot ||
    !validViewing(slot)
  ) {
    throw new Error(
      "Invalid viewing date, time or mode."
    );
  }

  if (
    mustBeFuture &&
    !futureSlot(slot)
  ) {
    throw new Error(
      "Viewing appointment must be in the future."
    );
  }

  return {
    date: slot.date,
    time: slot.time,
    mode: slot.mode,
  };
}

function requireInterval(
  interval: CalendarInterval,
  mustBeFuture = false
): CalendarInterval {
  if (
    !interval ||
    !validCalendarInterval(interval) ||
    !dateAllowed(
      interval.start,
      FIRST_DATE,
      LAST_DATE
    ) ||
    !dateAllowed(
      interval.end,
      FIRST_DATE,
      LAST_DATE
    )
  ) {
    throw new Error(
      "Invalid availability date range."
    );
  }

  if (
    mustBeFuture &&
    interval.start < viewingNow().date
  ) {
    throw new Error(
      "Availability block cannot begin in the past."
    );
  }

  return {
    start: interval.start,
    end: interval.end,
  };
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
// 6. SUPABASE MODEL DÖNÜŞÜMLERİ
// ============================================

function fromViewingRow(
  row: ViewingRow
): CloudViewingRequest {
  if (
    !VALID_STATUSES.includes(row.status)
  ) {
    throw new Error(
      "Unknown viewing request status."
    );
  }

  if (
    row.timezone !== VIEWING_ZONE
  ) {
    throw new Error(
      "Unsupported viewing timezone."
    );
  }

  // PostgreSQL time alanı HH:mm:ss
  // biçiminde dönebilir.
  //
  // Orijinal frontend HH:mm kullanıyor.

  const slot = requireSlot({
    date: row.viewing_date,
    time: row.viewing_time.slice(0, 5),
    mode: row.viewing_mode,
  });

  if (
    !Number.isFinite(
      Date.parse(row.scheduled_at)
    )
  ) {
    throw new Error(
      "Invalid scheduled appointment."
    );
  }

  return {
    id: requireUuid(row.id),

    roomId:
      requireUuid(row.room_id),

    studentId:
      requireUuid(row.student_id),

    hostId:
      requireUuid(row.host_id),

    revision:
      requireRevision(row.revision),

    status: row.status,

    slot,

    timezone: row.timezone,

    scheduledAt:
      row.scheduled_at,

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

function fromRoomRow(
  row: RoomRow
): ViewingRoom {
  return {
    id: requireUuid(row.id),
    title: row.title,
    city: row.city,
    hostId: requireUuid(row.owner_id),
    status: row.status,
    isDemo: Boolean(row.is_demo),
  };
}

function fromHistoryRow(
  row: HistoryRow
): CloudViewingHistory {
  const snapshot =
    fromViewingRow(row.snapshot);

  const revision =
    requireRevision(row.revision);

  if (
    snapshot.id !== row.request_id ||
    snapshot.revision !== revision
  ) {
    throw new Error(
      "Viewing history could not be verified."
    );
  }

  return {
    id: row.id,
    requestId: row.request_id,
    revision,
    snapshot,
    changedBy: row.changed_by,
    createdAt: row.created_at,
  };
}

function fromAvailabilityRow(
  row: AvailabilityRow
): CloudAvailabilityBlock {
  const interval =
    requireInterval({
      start: row.start_date,
      end: row.end_date,
    });

  return {
    id: requireUuid(row.id),
    roomId: requireUuid(row.room_id),
    hostId: requireUuid(row.host_id),

    ...interval,

    active: row.active,

    createdAt:
      row.created_at,

    deactivatedAt:
      row.deactivated_at,
  };
}

function fromLegacyRow(
  row: LegacyRow
): ViewingLegacyArchive {
  return {
    id: row.id,
    sourceKey: row.source_key,
    rawData: row.raw_data,
    createdAt: row.created_at,
  };
}

// ============================================
// 7. SAYFALANMIŞ VERİ OKUMA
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
// 8. RANDEVU DEĞİŞİKLİĞİ BİLDİRİMİ
// ============================================

export function notifyViewingChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new Event(CLOUD_VIEWING_EVENT)
    );
  }
}

export function subscribeCloudViewing(
  callback: () => void
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  window.addEventListener(
    CLOUD_VIEWING_EVENT,
    callback
  );

  return () => {
    window.removeEventListener(
      CLOUD_VIEWING_EVENT,
      callback
    );
  };
}

// ============================================
// 9. GERÇEK İLAN BİLGİLERİ
// ============================================

export async function getViewingRoom(
  roomId: string
): Promise<ViewingRoom> {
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
      "Listing not found or access denied."
    );
  }

  return fromRoomRow(
    data as RoomRow
  );
}

// ============================================
// 10. İLAN SAHİBİNİN İLANLARI
// ============================================

export async function getMyViewingRooms(
  expectedUserId?: string
): Promise<ViewingRoom[]> {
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
    .filter((room) => !room.isDemo);
}

// ============================================
// 11. RANDEVUDAKİ GERÇEK KULLANICI ROLÜ
// ============================================

export function getViewingActor(
  request: CloudViewingRequest,
  userId: string
): ViewingActor | null {
  if (request.studentId === userId) {
    return "student";
  }

  if (request.hostId === userId) {
    return "host";
  }

  return null;
}

// ============================================
// 12. ORİJİNAL FRONTEND MODELİ
// ============================================

export function toLocalViewingModel(
  request: CloudViewingRequest
): ViewingRequest {
  return {
    revision: request.revision,
    status: request.status,

    slot: {
      ...request.slot,
    },
  };
}

// ============================================
// 13. AKTİF VE GELECEKTEKİ RANDEVULAR
// ============================================

export function isUpcomingViewing(
  request: CloudViewingRequest,
  now = new Date()
): boolean {
  return (
    isActiveRequest(request) &&
    Date.parse(request.scheduledAt) >
      now.getTime()
  );
}

export function isViewingDateBlocked(
  date: string,
  blocks: readonly CalendarInterval[]
): boolean {
  return blocks.some(
    (block) =>
      block.start <= date &&
      date <= block.end
  );
}

// ============================================
// 14. RANDEVU TALEBİNİ GETİR
// ============================================

export async function getViewingRequest(
  requestId: string,
  expectedUserId?: string
): Promise<CloudViewingRequest> {
  const userId =
    await requireUser(expectedUserId);

  const { data, error } =
    await supabase
      .from("viewing_requests")
      .select(VIEWING_COLUMNS)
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
      "Viewing request unavailable."
    );
  }

  const request =
    fromViewingRow(
      data as ViewingRow
    );

  if (
    !getViewingActor(
      request,
      userId
    )
  ) {
    throw new Error(
      "Viewing request access denied."
    );
  }

  await requireUser(userId);

  return request;
}

// ============================================
// 15. HESABIN BÜTÜN RANDEVULARI
// ============================================

export async function getMyViewingRequests(
  expectedUserId?: string
): Promise<CloudViewingRequest[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows =
    await readAllPages<ViewingRow>(
      (from, to) =>
        supabase
          .from("viewing_requests")
          .select(VIEWING_COLUMNS)
          .or(
            `student_id.eq.${userId},host_id.eq.${userId}`
          )
          .order("scheduled_at", {
            ascending: false,
          })
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows
    .map(fromViewingRow)
    .filter(
      (request) =>
        getViewingActor(
          request,
          userId
        ) !== null
    );
}

// ============================================
// 16. İLANA AİT RANDEVULAR
// ============================================

export async function getRoomViewingRequests(
  roomId: string,
  expectedUserId?: string
): Promise<CloudViewingRequest[]> {
  const userId =
    await requireUser(expectedUserId);

  const id = requireUuid(roomId);

  const rows =
    await readAllPages<ViewingRow>(
      (from, to) =>
        supabase
          .from("viewing_requests")
          .select(VIEWING_COLUMNS)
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

  return rows.map(fromViewingRow);
}

// ============================================
// 17. ÖĞRENCİNİN KENDİ RANDEVULARI
// ============================================

export async function getStudentViewingRequests(
  expectedUserId?: string
): Promise<CloudViewingRequest[]> {
  const userId =
    await requireUser(expectedUserId);

  const requests =
    await getMyViewingRequests(userId);

  return requests.filter(
    (request) =>
      request.studentId === userId
  );
}

// ============================================
// 18. İLAN SAHİBİNE GELEN RANDEVULAR
// ============================================

export async function getHostViewingRequests(
  expectedUserId?: string
): Promise<CloudViewingRequest[]> {
  const userId =
    await requireUser(expectedUserId);

  const requests =
    await getMyViewingRequests(userId);

  return requests.filter(
    (request) =>
      request.hostId === userId
  );
}

// ============================================
// 19. KAPALI TARİH ARALIKLARI
// ============================================

// Öğrencinin başka kullanıcıların
// randevu bilgilerini görmesine gerek yok.
//
// RPC yalnızca kapalı tarih aralıklarını
// döndürür.

export async function getViewingAvailability(
  roomId: string
): Promise<CalendarInterval[]> {
  const { data, error } =
    await supabase.rpc(
      "rooma_get_viewing_availability",
      {
        p_room_id:
          requireUuid(roomId),
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const rows =
    (data ?? []) as PublicAvailabilityRow[];

  return rows.map(
    (row) =>
      requireInterval({
        start: row.start_date,
        end: row.end_date,
      })
  );
}

// ============================================
// 20. İLAN SAHİBİNİN TAKVİM KAYITLARI
// ============================================

export async function getOwnerAvailabilityBlocks(
  roomId: string,
  expectedUserId?: string
): Promise<CloudAvailabilityBlock[]> {
  const userId =
    await requireUser(expectedUserId);

  const room =
    await getViewingRoom(roomId);

  if (room.hostId !== userId) {
    throw new Error(
      "Availability management denied."
    );
  }

  const rows =
    await readAllPages<AvailabilityRow>(
      (from, to) =>
        supabase
          .from("viewing_availability_blocks")
          .select(AVAILABILITY_COLUMNS)
          .eq("room_id", room.id)
          .order("start_date")
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows.map(fromAvailabilityRow);
}

// ============================================
// 21. TAM RANDEVU ÇALIŞMA ALANI
// ============================================

export async function getViewingWorkspace(
  roomId: string,
  expectedUserId?: string
): Promise<ViewingWorkspace> {
  const userId =
    await requireUser(expectedUserId);

  const room =
    await getViewingRoom(roomId);

  const actor: ViewingActor =
    room.hostId === userId
      ? "host"
      : "student";

  const [
    requests,
    blockedDates,
    ownerBlocks,
  ] = await Promise.all([
    getRoomViewingRequests(
      room.id,
      userId
    ),

    getViewingAvailability(
      room.id
    ),

    actor === "host"
      ? getOwnerAvailabilityBlocks(
          room.id,
          userId
        )
      : Promise.resolve(
          [] as CloudAvailabilityBlock[]
        ),
  ]);

  const ownRequests =
    requests.filter(
      (request) =>
        request.studentId === userId
    );

  const activeOwnRequest =
    ownRequests.find(
      (request) =>
        isUpcomingViewing(request)
    ) ?? null;

  const currentRequest =
    actor === "student"
      ? activeOwnRequest ??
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
      activeOwnRequest === null,

    canManageAvailability:
      actor === "host" &&
      !room.isDemo,
  };
}

// ============================================
// 22. YENİ RANDEVU TALEBİ
// ============================================

export async function requestCloudViewing(
  roomId: string,
  slot: ViewingSlot,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudViewingRequest> {
  if (!confirmed) {
    throw new Error(
      "Viewing request requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const checked =
    requireSlot(slot, true);

  const workspace =
    await getViewingWorkspace(
      roomId,
      userId
    );

  if (!workspace.canRequest) {
    throw new Error(
      "A new viewing request is not available for this listing."
    );
  }

  if (
    isViewingDateBlocked(
      checked.date,
      workspace.blockedDates
    )
  ) {
    throw new Error(
      "The selected date is unavailable."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_request_viewing",
      {
        p_room_id:
          workspace.room.id,

        p_date:
          checked.date,

        p_time:
          checked.time,

        p_mode:
          checked.mode,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved =
    fromViewingRow(
      unwrapRpc<ViewingRow>(data)
    );

  if (
    saved.roomId !== workspace.room.id ||
    saved.studentId !== userId ||
    saved.hostId !== workspace.room.hostId ||
    saved.status !== "pending"
  ) {
    throw new Error(
      "Viewing request result could not be verified."
    );
  }

  await requireUser(userId);

  notifyViewingChange();

  return saved;
}

// ============================================
// 23. RANDEVU İŞLEMİ YETKİ KONTROLÜ
// ============================================

// Orijinal transitionViewing algoritması
// arayüzde izin verilen işlemleri belirler.
//
// Asıl yetki kontrolü SQL RPC içindedir.

export function canPerformViewingAction(
  request: CloudViewingRequest,
  userId: string,
  action: CloudViewingAction,
  now = new Date()
): boolean {
  const actor =
    getViewingActor(
      request,
      userId
    );

  if (!actor) {
    return false;
  }

  return Boolean(
    transitionViewing(
      toLocalViewingModel(request),
      actor,
      action,
      now
    )
  );
}

// ============================================
// 24. RANDEVU DURUMUNU GÜNCELLE
// ============================================

export async function updateCloudViewing(
  requestId: string,
  action: CloudViewingAction,
  expectedRevision: number,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudViewingRequest> {
  if (!confirmed) {
    throw new Error(
      "Viewing action requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const request =
    await getViewingRequest(
      requestId,
      userId
    );

  if (
    request.revision !==
      requireRevision(expectedRevision)
  ) {
    throw new Error(
      "Viewing request changed. Reload required."
    );
  }

  const actor =
    getViewingActor(
      request,
      userId
    );

  if (!actor) {
    throw new Error(
      "Viewing request access denied."
    );
  }

  const next =
    transitionViewing(
      toLocalViewingModel(request),
      actor,
      action
    );

  if (!next) {
    throw new Error(
      "Invalid viewing action or user role."
    );
  }

  const proposedSlot =
    action.type === "propose"
      ? requireSlot(
          action.slot,
          true
        )
      : null;

  if (
    next.status === "confirmed" ||
    next.status === "proposed"
  ) {
    const room =
      await getViewingRoom(
        request.roomId
      );

    if (
      room.isDemo ||
      room.status !== "published" ||
      room.hostId !== request.hostId
    ) {
      throw new Error(
        "Listing is no longer available."
      );
    }

    const blocks =
      await getViewingAvailability(
        request.roomId
      );

    if (
      isViewingDateBlocked(
        next.slot.date,
        blocks
      )
    ) {
      throw new Error(
        "The selected date is unavailable."
      );
    }
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_update_viewing",
      {
        p_request_id:
          request.id,

        p_action:
          action.type,

        p_expected_revision:
          expectedRevision,

        p_date:
          proposedSlot?.date ?? null,

        p_time:
          proposedSlot?.time ?? null,

        p_mode:
          proposedSlot?.mode ?? null,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved =
    fromViewingRow(
      unwrapRpc<ViewingRow>(data)
    );

  if (
    saved.id !== request.id ||
    saved.roomId !== request.roomId ||
    saved.studentId !== request.studentId ||
    saved.hostId !== request.hostId ||
    saved.status !== next.status ||
    saved.revision !== expectedRevision + 1
  ) {
    throw new Error(
      "Viewing action result could not be verified."
    );
  }

  await requireUser(userId);

  notifyViewingChange();

  return saved;
}

// ============================================
// 25. İLAN SAHİBİ RANDEVUYU ONAYLAR
// ============================================

export function approveCloudViewing(
  requestId: string,
  revision: number,
  confirmed: boolean,
  expectedUserId?: string
) {
  return updateCloudViewing(
    requestId,
    { type: "approve" },
    revision,
    confirmed,
    expectedUserId
  );
}

// ============================================
// 26. İLAN SAHİBİ RANDEVUYU REDDEDER
// ============================================

export function rejectCloudViewing(
  requestId: string,
  revision: number,
  confirmed: boolean,
  expectedUserId?: string
) {
  return updateCloudViewing(
    requestId,
    { type: "reject" },
    revision,
    confirmed,
    expectedUserId
  );
}

// ============================================
// 27. ALTERNATİF TARİH ÖNERİSİ
// ============================================

export function proposeCloudViewing(
  requestId: string,
  slot: ViewingSlot,
  revision: number,
  confirmed: boolean,
  expectedUserId?: string
) {
  return updateCloudViewing(
    requestId,
    {
      type: "propose",
      slot,
    },
    revision,
    confirmed,
    expectedUserId
  );
}

// ============================================
// 28. ÖĞRENCİ ALTERNATİF TARİHİ KABUL EDER
// ============================================

export function acceptCloudViewing(
  requestId: string,
  revision: number,
  confirmed: boolean,
  expectedUserId?: string
) {
  return updateCloudViewing(
    requestId,
    { type: "accept" },
    revision,
    confirmed,
    expectedUserId
  );
}

// ============================================
// 29. ÖĞRENCİ ALTERNATİF TARİHİ REDDEDER
// ============================================

export function declineCloudViewing(
  requestId: string,
  revision: number,
  confirmed: boolean,
  expectedUserId?: string
) {
  return updateCloudViewing(
    requestId,
    { type: "decline" },
    revision,
    confirmed,
    expectedUserId
  );
}

// ============================================
// 30. RANDEVUYU İPTAL ET
// ============================================

// Fiziksel silme yapılmaz.
//
// Eski randevu kaydı ve önceki sürümler
// veritabanında korunur.

export function cancelCloudViewing(
  requestId: string,
  revision: number,
  confirmed: boolean,
  expectedUserId?: string
) {
  return updateCloudViewing(
    requestId,
    { type: "cancel" },
    revision,
    confirmed,
    expectedUserId
  );
}

// ============================================
// 31. RANDEVU DEĞİŞİKLİK GEÇMİŞİ
// ============================================

export async function getViewingHistory(
  requestId: string,
  expectedUserId?: string
): Promise<CloudViewingHistory[]> {
  const userId =
    await requireUser(expectedUserId);

  const request =
    await getViewingRequest(
      requestId,
      userId
    );

  const rows =
    await readAllPages<HistoryRow>(
      (from, to) =>
        supabase
          .from("viewing_request_history")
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
// 32. MÜSAİT OLMAYAN TARİHLERİ EKLE
// ============================================

export async function addCloudAvailabilityBlock(
  roomId: string,
  interval: CalendarInterval,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudAvailabilityBlock> {
  if (!confirmed) {
    throw new Error(
      "Availability change requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const room =
    await getViewingRoom(roomId);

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
      interval,
      true
    );

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_add_viewing_block",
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
    fromAvailabilityRow(
      unwrapRpc<AvailabilityRow>(data)
    );

  if (
    block.roomId !== room.id ||
    !block.active
  ) {
    throw new Error(
      "Availability result could not be verified."
    );
  }

  await requireUser(userId);

  notifyViewingChange();

  return block;
}

// ============================================
// 33. KAPALI TARİH ARALIĞINI YENİDEN AÇ
// ============================================

export async function removeCloudAvailabilityBlock(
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
    await getViewingRoom(roomId);

  if (
    room.hostId !== userId ||
    room.isDemo
  ) {
    throw new Error(
      "Availability management denied."
    );
  }

  const blocks =
    await getOwnerAvailabilityBlocks(
      room.id,
      userId
    );

  const block =
    blocks.find(
      (item) =>
        item.id === requireUuid(blockId)
    );

  if (!block) {
    throw new Error(
      "Availability block not found."
    );
  }

  if (!block.active) {
    return true;
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_remove_viewing_block",
      {
        p_block_id:
          block.id,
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

  notifyViewingChange();

  return true;
}

// ============================================
// 34. RANDEVU DASHBOARD VERİLERİ
// ============================================

export async function getViewingDashboard(
  expectedUserId?: string
): Promise<ViewingDashboard> {
  const userId =
    await requireUser(expectedUserId);

  const [
    requests,
    ownedRooms,
  ] = await Promise.all([
    getMyViewingRequests(userId),
    getMyViewingRooms(userId),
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

    activeStudentRequests:
      studentRequests.filter(
        (request) =>
          isUpcomingViewing(request)
      ),

    activeHostRequests:
      hostRequests.filter(
        (request) =>
          isUpcomingViewing(request)
      ),
  };
}

// ============================================
// 35. ESKİ LOCALSTORAGE KAYITLARINI BUL
// ============================================

// Yalnızca orijinal viewingPlan.ts
// tarafından kullanılan anahtarlar okunur.
//
// Diğer ROOMA kayıtlarına dokunulmaz.

export function getLegacyViewingEntries():
  LegacyViewingEntry[] {
  if (typeof window === "undefined") {
    return [];
  }

  const entries: LegacyViewingEntry[] = [];

  const storage = window.localStorage;

  for (
    let index = 0;
    index < storage.length;
    index += 1
  ) {
    const key = storage.key(index);

    if (!key) continue;

    let kind:
      LegacyViewingEntry["kind"];

    let suffix: string;

    if (
      key.startsWith(REQUEST_PREFIX)
    ) {
      kind = "request";

      suffix =
        key.slice(REQUEST_PREFIX.length);
    } else if (
      key.startsWith(AVAILABILITY_PREFIX)
    ) {
      kind = "availability";

      suffix =
        key.slice(AVAILABILITY_PREFIX.length);
    } else {
      continue;
    }

    if (!/^[1-9]\d*$/.test(suffix)) {
      continue;
    }

    const roomId = Number(suffix);

    if (
      !Number.isSafeInteger(roomId) ||
      roomId <= 0
    ) {
      continue;
    }

    const canonicalKey =
      kind === "request"
        ? viewingKey(roomId)
        : availabilityKey(roomId);

    if (key !== canonicalKey) {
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
      kind,
      rawData,
    });
  }

  return entries.sort(
    (a, b) =>
      a.roomId - b.roomId ||
      a.kind.localeCompare(b.kind)
  );
}

// ============================================
// 36. ESKİ RANDEVU KAYDINI ÖNİZLE
// ============================================

export function previewLegacyViewing(
  entry: LegacyViewingEntry
) {
  if (entry.kind === "request") {
    return {
      kind: "request" as const,

      request:
        readViewing(entry.rawData),
    };
  }

  return {
    kind: "availability" as const,

    blocks:
      readAvailability(entry.rawData),
  };
}

// ============================================
// 37. ESKİ RANDEVU ARŞİVLERİ
// ============================================

export async function getLegacyViewingArchives(
  expectedUserId?: string
): Promise<ViewingLegacyArchive[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows =
    await readAllPages<LegacyRow>(
      (from, to) =>
        supabase
          .from("viewing_legacy")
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
// 38. ARŞİVLENMEMİŞ YEREL VERİLER
// ============================================

export async function getUnarchivedViewingEntries(
  expectedUserId?: string
): Promise<LegacyViewingEntry[]> {
  const userId =
    await requireUser(expectedUserId);

  const entries =
    getLegacyViewingEntries();

  const archives =
    await getLegacyViewingArchives(
      userId
    );

  await requireUser(userId);

  return entries.filter(
    (entry) =>
      !archives.some(
        (archive) =>
          archive.sourceKey === entry.key &&
          archive.rawData === entry.rawData
      )
  );
}

// ============================================
// 39. ESKİ YEREL VERİYİ YEDEKLE
// ============================================

function preserveLegacyViewing(
  entry: LegacyViewingEntry,
  userId: string
): string {
  if (typeof window === "undefined") {
    throw new Error(
      "Browser storage unavailable."
    );
  }

  const backupKey =
    `rooma:viewing-legacy-backup:v1:${userId}:${Date.now()}:${crypto.randomUUID()}`;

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
      "Local viewing backup could not be verified."
    );
  }

  return backupKey;
}

// ============================================
// 40. ESKİ VERİLERİ HESABA ARŞİVLE
// ============================================

// Eski yerel simülasyon kayıtları,
// gerçek onaylanmış randevulara dönüştürülmez.
//
// Orijinal anahtarlar silinmez.
//
// Manuel demo ilan kimlikleri gerçek
// Supabase ilan UUID'leriyle karıştırılmaz.

export async function migrateLegacyViewing(
  selectedKeys: string[],
  confirmed: boolean,
  expectedUserId: string
): Promise<ViewingMigrationResult> {
  if (!confirmed) {
    throw new Error(
      "Legacy viewing migration requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const keys =
    [...new Set(selectedKeys)];

  if (keys.length === 0) {
    throw new Error(
      "Select at least one legacy viewing record."
    );
  }

  const available =
    getLegacyViewingEntries();

  const entries =
    keys.map((key) => {
      const entry =
        available.find(
          (item) => item.key === key
        );

      if (!entry) {
        throw new Error(
          "A selected local record is no longer available."
        );
      }

      return entry;
    });

  // Bütün seçilen kayıtları yazmadan
  // önce boyut kontrolü yap.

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

  const archives =
    await getLegacyViewingArchives(
      userId
    );

  const result: ViewingMigrationResult = {
    archived: 0,
    existing: 0,
    archiveIds: [],
    backupKeys: [],
  };

  for (const entry of entries) {
    await requireUser(userId);

    const currentRaw =
      window.localStorage.getItem(
        entry.key
      );

    if (
      currentRaw !== entry.rawData
    ) {
      throw new Error(
        "Local viewing data changed. Review the selection again."
      );
    }

    // Aynı kaydın tekrar arşivlenmesini
    // mümkün olduğunca engelle.

    const existing =
      archives.find(
        (archive) =>
          archive.sourceKey === entry.key &&
          archive.rawData === entry.rawData
      );

    if (existing) {
      result.existing += 1;

      result.archiveIds.push(
        existing.id
      );

      continue;
    }

    const backupKey =
      preserveLegacyViewing(
        entry,
        userId
      );

    result.backupKeys.push(backupKey);

    await requireUser(userId);

    const { data, error } =
      await supabase
        .from("viewing_legacy")
        .insert({
          user_id: userId,

          source_key:
            entry.key,

          raw_data:
            entry.rawData,
        })
        .select(LEGACY_COLUMNS)
        .single();

    if (error) {
      throw new Error(error.message);
    }

    if (
      !data ||
      data.source_key !== entry.key ||
      data.raw_data !== entry.rawData
    ) {
      throw new Error(
        "Legacy viewing archive could not be verified."
      );
    }

    const archive =
      fromLegacyRow(
        data as LegacyRow
      );

    await requireUser(userId);

    archives.push(archive);

    result.archived += 1;

    result.archiveIds.push(
      archive.id
    );
  }

  await requireUser(userId);

  notifyViewingChange();

  return result;
}

// ============================================
// 41. RANDEVU ARŞİVİNİ DIŞA AKTAR
// ============================================

export function createViewingArchiveExport(
  archive: ViewingLegacyArchive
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

export function createViewingRequestExport(
  request: CloudViewingRequest,
  history: CloudViewingHistory[] = []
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
// 42. TARİH VE SAAT GÖRÜNTÜLEME
// ============================================

export function formatCloudViewing(
  request: CloudViewingRequest,
  locale = "tr"
): string {
  const date =
    new Date(request.scheduledAt);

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
      timeZone: request.timezone,
      calendar: "gregory",
    }
  ).format(date);
}

// ============================================
// 43. RANDEVU ÖZET SAYILARI
// ============================================

export function getViewingCounts(
  requests: CloudViewingRequest[]
) {
  return {
    total:
      requests.length,

    pending:
      requests.filter(
        (item) => item.status === "pending"
      ).length,

    proposed:
      requests.filter(
        (item) => item.status === "proposed"
      ).length,

    confirmed:
      requests.filter(
        (item) => item.status === "confirmed"
      ).length,

    declined:
      requests.filter(
        (item) => item.status === "declined"
      ).length,

    cancelled:
      requests.filter(
        (item) => item.status === "cancelled"
      ).length,

    upcoming:
      requests.filter(
        (item) => isUpcomingViewing(item)
      ).length,
  };
}
