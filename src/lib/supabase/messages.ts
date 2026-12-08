"use client";

import { supabase } from "@/lib/supabase/client";

// ============================================
// 1. VERİ MODELLERİ
// ============================================

export type CloudMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  clientMessageId: string | null;
};

export type CloudConversation = {
  id: string;
  roomId: string | null;
  roomTitle: string;
  roomStatus: string;

  studentId: string;
  hostId: string;

  otherUserId: string;
  otherUserName: string;
  otherUserAvatar: string | null;

  createdAt: string;
  lastMessageAt: string | null;
  lastMessage: CloudMessage | null;

  unreadCount: number;

  archived: boolean;
  muted: boolean;
  canSend: boolean;
};

export type MessageCursor = {
  createdAt: string;
  id: string;
};

export type CloudMessagePage = {
  conversationId: string;
  messages: CloudMessage[];
  nextCursor: MessageCursor | null;
  hasMore: boolean;
};

export type ConversationSettings = {
  conversationId: string;
  userId: string;
  archived: boolean;
  muted: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ConversationSettingsPatch = {
  archived?: boolean;
  muted?: boolean;
};

export type CloudMessagingWorkspace = {
  userId: string;
  conversations: CloudConversation[];
  unreadCount: number;
};

export type OutgoingMessage = {
  conversationId: string;
  body: string;
  clientMessageId: string;
};

export type LegacyMessageStorage =
  | "localStorage"
  | "sessionStorage";

export type LegacyMessageEntry = {
  sourceKey: string;
  sourceStorage: LegacyMessageStorage;
  rawData: string;
};

export type LegacyMessageArchive = LegacyMessageEntry & {
  id: string;
  userId: string;
  createdAt: string;
};

export type LegacyMessagePreview = {
  conversationCount: number;
  messageCount: number;
  valid: boolean;
  conversations: {
    id: string;
    messages: {
      id: string;
      sender: "me" | "other";
      text: string;
      sentAt: string;
      read: boolean;
    }[];
  }[];
};

export type LegacyMigrationResult = {
  archives: LegacyMessageArchive[];
  processed: number;
};

export type MessagingChange = {
  table:
    | "messages"
    | "conversations"
    | "conversation_settings";

  event:
    | "INSERT"
    | "UPDATE";

  conversationId: string | null;
};

export type MessagingConnectionStatus =
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

// ============================================
// 2. SUPABASE SATIR MODELLERİ
// ============================================

type MessageRow = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
  client_message_id: string | null;
};

type ConversationRow = {
  conversation_id: string;
  room_id: string | null;
  room_title: string;
  room_status: string;

  student_id: string;
  host_id: string;

  other_user_id: string;
  other_user_name: string;
  other_user_avatar: string | null;

  created_at: string;
  last_message_at: string | null;

  last_message_id: string | null;
  last_message_body: string | null;
  last_message_sender_id: string | null;
  last_message_read_at: string | null;

  unread_count: number | string;

  archived: boolean;
  muted: boolean;
  can_send: boolean;
};

type SettingsRow = {
  conversation_id: string;
  user_id: string;
  archived: boolean;
  muted: boolean;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
};

type LegacyArchiveRow = {
  id: string;
  user_id: string;
  source_key: string;
  source_storage: LegacyMessageStorage;
  raw_data: string;
  created_at: string;
};

// ============================================
// 3. SABİTLER
// ============================================

export const MESSAGE_MAX_LENGTH = 2000;

export const MESSAGE_PAGE_SIZE = 50;

export const MESSAGE_READ_BATCH_SIZE = 200;

export const LEGACY_MESSAGE_KEY =
  "rooma:demo-messages:v1";

export const CLOUD_MESSAGES_EVENT =
  "rooma:cloud-messages-change";

export const LEGACY_MESSAGE_MAX_BYTES =
  2097152;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DEMO_ROOM_IDS = new Set([
  "b8f0dc11-0000-4000-8000-000000000001",
  "b8f0dc11-0000-4000-8000-000000000002",
  "b8f0dc11-0000-4000-8000-000000000003",
]);

const ARCHIVE_COLUMNS =
  "id,user_id,source_key,source_storage,raw_data,created_at";

let channelSequence = 0;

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
      "Account changed. Please sign in again."
    );
  }

  return data.user.id;
}

// ============================================
// 5. TEMEL VERİ DOĞRULAMA
// ============================================

export function isMessageUuid(
  value: unknown
): value is string {
  return (
    typeof value === "string" &&
    UUID_PATTERN.test(value)
  );
}

function requireUuid(value: string): string {
  if (!isMessageUuid(value)) {
    throw new Error("Invalid identifier.");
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

function requireTimestamp(
  value: string
): string {
  if (
    typeof value !== "string" ||
    !Number.isFinite(Date.parse(value))
  ) {
    throw new Error("Invalid message timestamp.");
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

function requireCount(
  value: number | string
): number {
  const count = Number(value);

  if (
    !Number.isSafeInteger(count) ||
    count < 0
  ) {
    throw new Error("Invalid message count.");
  }

  return count;
}

function requireBoolean(
  value: unknown
): boolean {
  if (typeof value !== "boolean") {
    throw new Error("Invalid boolean value.");
  }

  return value;
}

function requireString(
  value: unknown
): string {
  if (typeof value !== "string") {
    throw new Error("Invalid text value.");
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
// 6. MESAJ METNİNİ DOĞRULA
// ============================================

export function normalizeMessageBody(
  body: string
): string {
  if (typeof body !== "string") {
    throw new Error("Message is required.");
  }

  const normalized = body.trim();

  if (
    normalized.length < 1 ||
    normalized.length > MESSAGE_MAX_LENGTH
  ) {
    throw new Error(
      `Message must contain between 1 and ${MESSAGE_MAX_LENGTH} characters.`
    );
  }

  return normalized;
}

export function isValidMessageBody(
  body: string
): boolean {
  try {
    normalizeMessageBody(body);
    return true;
  } catch {
    return false;
  }
}

// ============================================
// 7. DEMO İLAN KONTROLÜ
// ============================================

export function isDemoMessageRoom(
  roomId: string | number
): boolean {
  const id = String(roomId).toLowerCase();

  return (
    DEMO_ROOM_IDS.has(id) ||
    /^\d+$/.test(id)
  );
}

// ============================================
// 8. MESAJ MODEL DÖNÜŞÜMÜ
// ============================================

function fromMessageRow(
  row: MessageRow
): CloudMessage {
  return {
    id: requireUuid(row.id),

    conversationId:
      requireUuid(row.conversation_id),

    senderId:
      requireUuid(row.sender_id),

    body:
      requireString(row.body),

    createdAt:
      requireTimestamp(row.created_at),

    readAt:
      nullableTimestamp(row.read_at),

    clientMessageId:
      nullableUuid(row.client_message_id),
  };
}

// ============================================
// 9. KONUŞMA MODEL DÖNÜŞÜMÜ
// ============================================

function fromConversationRow(
  row: ConversationRow,
  userId: string
): CloudConversation {
  const id =
    requireUuid(row.conversation_id);

  const studentId =
    requireUuid(row.student_id);

  const hostId =
    requireUuid(row.host_id);

  if (
    studentId === hostId ||
    (
      studentId !== userId &&
      hostId !== userId
    )
  ) {
    throw new Error(
      "Conversation membership could not be verified."
    );
  }

  const otherUserId =
    studentId === userId
      ? hostId
      : studentId;

  if (
    requireUuid(row.other_user_id) !==
    otherUserId
  ) {
    throw new Error(
      "Invalid conversation participant."
    );
  }

  const lastMessageAt =
    nullableTimestamp(
      row.last_message_at
    );

  let lastMessage: CloudMessage | null =
    null;

  if (row.last_message_id !== null) {
    if (
      !lastMessageAt ||
      !row.last_message_sender_id ||
      row.last_message_body === null
    ) {
      throw new Error(
        "Invalid last message data."
      );
    }

    const senderId =
      requireUuid(
        row.last_message_sender_id
      );

    if (
      senderId !== studentId &&
      senderId !== hostId
    ) {
      throw new Error(
        "Invalid last message sender."
      );
    }

    lastMessage = {
      id:
        requireUuid(
          row.last_message_id
        ),

      conversationId: id,

      senderId,

      body:
        row.last_message_body,

      createdAt:
        lastMessageAt,

      readAt:
        nullableTimestamp(
          row.last_message_read_at
        ),

      // Konuşma özeti RPC'sinde
      // bu alan bulunmaz.
      clientMessageId: null,
    };
  }

  return {
    id,

    roomId:
      nullableUuid(row.room_id),

    roomTitle:
      requireString(row.room_title),

    roomStatus:
      requireString(row.room_status),

    studentId,
    hostId,

    otherUserId,

    otherUserName:
      row.other_user_name?.trim() ||
      "ROOMA user",

    otherUserAvatar:
      row.other_user_avatar ?? null,

    createdAt:
      requireTimestamp(row.created_at),

    lastMessageAt,
    lastMessage,

    unreadCount:
      requireCount(row.unread_count),

    archived:
      requireBoolean(row.archived),

    muted:
      requireBoolean(row.muted),

    canSend:
      requireBoolean(row.can_send),
  };
}

// ============================================
// 10. KONUŞMA AYAR MODELİ
// ============================================

function fromSettingsRow(
  row: SettingsRow
): ConversationSettings {
  return {
    conversationId:
      requireUuid(row.conversation_id),

    userId:
      requireUuid(row.user_id),

    archived:
      requireBoolean(row.archived),

    muted:
      requireBoolean(row.muted),

    archivedAt:
      nullableTimestamp(row.archived_at),

    createdAt:
      requireTimestamp(row.created_at),

    updatedAt:
      requireTimestamp(row.updated_at),
  };
}

// ============================================
// 11. ESKİ MESAJ ARŞİV MODELİ
// ============================================

function fromArchiveRow(
  row: LegacyArchiveRow
): LegacyMessageArchive {
  if (
    row.source_key !==
      LEGACY_MESSAGE_KEY ||
    (
      row.source_storage !== "localStorage" &&
      row.source_storage !== "sessionStorage"
    )
  ) {
    throw new Error(
      "Unsupported legacy message archive."
    );
  }

  return {
    id:
      requireUuid(row.id),

    userId:
      requireUuid(row.user_id),

    sourceKey:
      row.source_key,

    sourceStorage:
      row.source_storage,

    rawData:
      requireString(row.raw_data),

    createdAt:
      requireTimestamp(row.created_at),
  };
}

// ============================================
// 12. TARİH SIRALAMA
// ============================================

// PostgreSQL timestamp değerleri
// milisaniyeden daha hassas olabilir.
//
// Cursor sıralamasında tam zaman
// değerlerini mümkün olduğunca koruyoruz.

function timestampParts(value: string) {
  const milliseconds = Date.parse(value);

  const fraction =
    value.match(
      /\.(\d+)(?:Z|[+-]\d{2}(?::?\d{2})?)$/i
    )?.[1] ?? "";

  const extra =
    Number(
      fraction
        .padEnd(6, "0")
        .slice(3, 6)
    ) || 0;

  return {
    milliseconds,
    extra,
  };
}

function compareTimestamps(
  first: string,
  second: string
): number {
  const a = timestampParts(first);
  const b = timestampParts(second);

  return (
    a.milliseconds - b.milliseconds ||
    a.extra - b.extra
  );
}

export function sortCloudMessages(
  messages: CloudMessage[]
): CloudMessage[] {
  return [...messages].sort(
    (first, second) =>
      compareTimestamps(
        first.createdAt,
        second.createdAt
      ) ||
      first.id.localeCompare(second.id)
  );
}

export function sortCloudConversations(
  conversations: CloudConversation[]
): CloudConversation[] {
  return [...conversations].sort(
    (first, second) =>
      compareTimestamps(
        second.lastMessageAt ??
          second.createdAt,

        first.lastMessageAt ??
          first.createdAt
      ) ||
      second.id.localeCompare(first.id)
  );
}

// ============================================
// 13. MESAJLARI KAYIP OLMADAN BİRLEŞTİR
// ============================================

// Realtime ve normal Supabase sorguları
// aynı mesajı döndürebilir.
//
// ID bazlı birleştirme sayesinde aynı
// mesaj iki kez gösterilmez.
//
// Daha önce bilinen okundu bilgisi
// eski bir sorgu sonucu ile silinmez.

export function mergeCloudMessages(
  current: CloudMessage[],
  incoming: CloudMessage[],
  conversationId: string
): CloudMessage[] {
  const map =
    new Map<string, CloudMessage>();

  for (const message of [
    ...current,
    ...incoming,
  ]) {
    if (
      message.conversationId !==
      conversationId
    ) {
      continue;
    }

    const previous =
      map.get(message.id);

    map.set(message.id, {
      ...message,

      clientMessageId:
        message.clientMessageId ??
        previous?.clientMessageId ??
        null,

      readAt:
        message.readAt ??
        previous?.readAt ??
        null,
    });
  }

  return sortCloudMessages(
    Array.from(map.values())
  );
}

// ============================================
// 14. SAYFALANMIŞ VERİ OKUMA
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

  const pageSize = 100;

  let offset = 0;

  while (true) {
    const { data, error } =
      await fetchPage(
        offset,
        offset + pageSize - 1
      );

    if (error) {
      throw new Error(error.message);
    }

    const page = data ?? [];

    rows.push(...page);

    if (page.length < pageSize) {
      return rows;
    }

    offset += pageSize;
  }
}

// ============================================
// 15. MESAJ DEĞİŞİKLİK EVENT'İ
// ============================================

export function notifyMessagesChange(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(
    new Event(CLOUD_MESSAGES_EVENT)
  );
}

export function subscribeCloudMessages(
  callback: () => void
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  window.addEventListener(
    CLOUD_MESSAGES_EVENT,
    callback
  );

  return () => {
    window.removeEventListener(
      CLOUD_MESSAGES_EVENT,
      callback
    );
  };
}

// ============================================
// 16. GERÇEK KONUŞMALARI GETİR
// ============================================

export async function getMyConversations(
  expectedUserId?: string
): Promise<CloudConversation[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows =
    await readAllPages<ConversationRow>(
      (from, to) =>
        supabase
          .rpc(
            "rooma_get_my_conversations"
          )
          .range(from, to)
    );

  await requireUser(userId);

  const conversations =
    rows.map(
      (row) =>
        fromConversationRow(
          row,
          userId
        )
    );

  const unique =
    new Map(
      conversations.map(
        (conversation) => [
          conversation.id,
          conversation,
        ]
      )
    );

  return sortCloudConversations(
    Array.from(unique.values())
  );
}

// ============================================
// 17. TEK KONUŞMAYI GETİR
// ============================================

export async function getCloudConversation(
  conversationId: string,
  expectedUserId?: string
): Promise<CloudConversation> {
  const userId =
    await requireUser(expectedUserId);

  const id =
    requireUuid(conversationId);

  const { data, error } =
    await supabase
      .rpc(
        "rooma_get_my_conversations"
      )
      .eq("conversation_id", id)
      .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error(
      "Conversation unavailable."
    );
  }

  await requireUser(userId);

  return fromConversationRow(
    data as ConversationRow,
    userId
  );
}

// ============================================
// 18. KONUŞMA ÜYELİĞİNİ KONTROL ET
// ============================================

export async function isConversationMember(
  conversationId: string,
  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(expectedUserId);

  const id = requireUuid(conversationId);
  const { data, error } = await supabase
    .from("conversations")
    .select("id,user_a,user_b")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  await requireUser(userId);

  return data !== null &&
    (data.user_a === userId || data.user_b === userId);
}

// ============================================
// 19. MESAJ GÖNDERME İZNİ
// ============================================

export async function canSendCloudMessage(
  conversationId: string,
  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(expectedUserId);

  if (!(await isConversationMember(conversationId, userId))) {
    return false;
  }

  const conversation = await getCloudConversation(conversationId, userId);
  return conversation.canSend;
}

// ============================================
// 20. GERÇEK KONUŞMA BAŞLAT
// ============================================

// Demo ilanlar bu fonksiyonu kullanmaz.
//
// Aynı öğrenci ve ilan için önceki
// konuşma varsa aynı ID döndürülür.

export async function openCloudConversation(
  roomId: string,
  expectedUserId?: string
): Promise<string> {
  if (isDemoMessageRoom(roomId)) {
    throw new Error(
      "Demo listings do not support real conversations."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const id =
    requireUuid(roomId);

  const { data, error } =
    await supabase.rpc(
      "rooma_open_conversation",
      {
        p_room_id: id,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const conversationId =
    requireUuid(data as string);

  const conversation =
    await getCloudConversation(
      conversationId,
      userId
    );

  if (
    conversation.roomId !== id ||
    (conversation.studentId !== userId &&
      conversation.hostId !== userId)
  ) {
    throw new Error(
      "Conversation creation could not be verified."
    );
  }

  await requireUser(userId);

  notifyMessagesChange();

  return conversationId;
}

// Öğrenciler arasında ilansız gerçek sohbet başlat.
export async function openCloudRoommateConversation(
  targetUserId: string,
  expectedUserId?: string
): Promise<string> {
  const userId = await requireUser(expectedUserId);
  const target = requireUuid(targetUserId);

  if (target === userId) {
    throw new Error("Cannot message yourself.");
  }

  const { data, error } = await supabase.rpc(
    "rooma_open_roommate_conversation",
    { p_user_id: target }
  );

  if (error) throw new Error(error.message);

  const conversationId = requireUuid(data as string);
  const conversation = await getCloudConversation(conversationId, userId);

  if (conversation.roomId !== null || conversation.otherUserId !== target) {
    throw new Error("Roommate conversation could not be verified.");
  }

  await requireUser(userId);
  notifyMessagesChange();
  return conversationId;
}

// ============================================
// 21. MESAJ GEÇMİŞİNİ GETİR
// ============================================

export async function getCloudMessagePage(
  conversationId: string,
  cursor: MessageCursor | null = null,
  limit = MESSAGE_PAGE_SIZE,
  expectedUserId?: string
): Promise<CloudMessagePage> {
  const userId =
    await requireUser(expectedUserId);

  const id =
    requireUuid(conversationId);

  // SQL maksimum 100 mesaj döndürüyor.
  // Bir ek satır ile sonraki sayfanın
  // gerçekten var olup olmadığını kontrol et.

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 99
  ) {
    throw new Error(
      "Message page size must be between 1 and 99."
    );
  }

  const { data, error } =
    await supabase.rpc(
      "rooma_get_message_page",
      {
        p_conversation_id: id,

        p_limit: limit + 1,

        p_before_created_at:
          cursor
            ? requireTimestamp(
                cursor.createdAt
              )
            : null,

        p_before_id:
          cursor
            ? requireUuid(cursor.id)
            : null,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  await requireUser(userId);

  const rows =
    (data ?? []) as MessageRow[];

  const hasMore =
    rows.length > limit;

  const messages =
    rows
      .slice(0, limit)
      .map(fromMessageRow);

  if (
    messages.some(
      (message) =>
        message.conversationId !== id
    )
  ) {
    throw new Error(
      "Unexpected message conversation."
    );
  }

  // SQL en yeni mesajı önce döndürür.
  // Arayüz için eski -> yeni sıralanır.

  const oldest =
    messages[messages.length - 1];

  return {
    conversationId: id,

    messages:
      sortCloudMessages(messages),

    hasMore,

    nextCursor:
      hasMore && oldest
        ? {
            createdAt:
              oldest.createdAt,

            id:
              oldest.id,
          }
        : null,
  };
}

// ============================================
// 22. İLK MESAJ SAYFASI
// ============================================

export function getLatestCloudMessages(
  conversationId: string,
  expectedUserId?: string
): Promise<CloudMessagePage> {
  return getCloudMessagePage(
    conversationId,
    null,
    MESSAGE_PAGE_SIZE,
    expectedUserId
  );
}

// ============================================
// 23. GÖNDERİLECEK MESAJI HAZIRLA
// ============================================

// Mesaj ilk hazırlandığında UUID oluşturulur.
//
// Bağlantı hatasından sonra aynı mesaj
// tekrar gönderilecekse aynı nesne
// kullanılmalıdır.

export function createOutgoingMessage(
  conversationId: string,
  body: string
): OutgoingMessage {
  return {
    conversationId:
      requireUuid(conversationId),

    body:
      normalizeMessageBody(body),

    clientMessageId:
      globalThis.crypto.randomUUID(),
  };
}

// ============================================
// 24. GERÇEK MESAJ GÖNDER
// ============================================

export async function sendCloudMessage(
  outgoing: OutgoingMessage,
  expectedUserId?: string
): Promise<CloudMessage> {
  const userId =
    await requireUser(expectedUserId);

  const conversationId =
    requireUuid(
      outgoing.conversationId
    );

  const body =
    normalizeMessageBody(
      outgoing.body
    );

  const clientMessageId =
    requireUuid(
      outgoing.clientMessageId
    );

  // Üyelik kontrolü SQL RPC içerisinde yapılır.
  // Engelleme kontrolü backend tarafında henüz tamamlanmadı.

  const { data, error } =
    await supabase.rpc(
      "rooma_send_message",
      {
        p_conversation_id:
          conversationId,

        p_body:
          body,

        p_client_message_id:
          clientMessageId,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved =
    fromMessageRow(
      unwrapRpc<MessageRow>(data)
    );

  if (
    saved.conversationId !==
      conversationId ||

    saved.senderId !== userId ||

    saved.clientMessageId !==
      clientMessageId ||

    saved.body !== body
  ) {
    throw new Error(
      "Message delivery could not be verified."
    );
  }

  await requireUser(userId);

  notifyMessagesChange();

  return saved;
}

// ============================================
// 25. ÖNCEDEN GÖNDERİLEN MESAJI BUL
// ============================================

// Ağ bağlantısı mesaj kaydedildikten sonra
// kesilirse bu fonksiyon ile mesajın
// veritabanında bulunup bulunmadığı
// kontrol edilebilir.

export async function findSentCloudMessage(
  clientMessageId: string,
  expectedUserId?: string
): Promise<CloudMessage | null> {
  const userId =
    await requireUser(expectedUserId);

  const { data, error } =
    await supabase
      .from("messages")
      .select(
        "id,conversation_id,sender_id,body,created_at:sent_at,read_at,client_message_id"
      )
      .eq("sender_id", userId)
      .eq(
        "client_message_id",
        requireUuid(clientMessageId)
      )
      .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  await requireUser(userId);

  if (!data) return null;

  const message =
    fromMessageRow(
      data as MessageRow
    );

  if (
    message.senderId !== userId ||
    message.clientMessageId !==
      clientMessageId.toLowerCase()
  ) {
    throw new Error(
      "Message identity could not be verified."
    );
  }

  return message;
}

// ============================================
// 26. OKUNMAMIŞ GELEN MESAJLARI SEÇ
// ============================================

export function getUnreadIncomingMessageIds(
  messages: CloudMessage[],
  conversationId: string,
  userId: string
): string[] {
  return Array.from(
    new Set(
      messages
        .filter(
          (message) =>
            message.conversationId ===
              conversationId &&

            message.senderId !== userId &&

            message.readAt === null
        )
        .map(
          (message) => message.id
        )
    )
  );
}

// ============================================
// 27. MESAJLARI OKUNDU İŞARETLE
// ============================================

export async function markCloudMessagesRead(
  conversationId: string,
  messageIds: string[],
  expectedUserId?: string
): Promise<number> {
  const userId =
    await requireUser(expectedUserId);

  const id =
    requireUuid(conversationId);

  const ids =
    Array.from(
      new Set(
        messageIds.map(requireUuid)
      )
    );

  if (ids.length === 0) {
    return 0;
  }

  let updated = 0;

  try {
    for (
      let offset = 0;
      offset < ids.length;
      offset += MESSAGE_READ_BATCH_SIZE
    ) {
      await requireUser(userId);

      const batch =
        ids.slice(
          offset,
          offset + MESSAGE_READ_BATCH_SIZE
        );

      const { data, error } =
        await supabase.rpc(
          "rooma_mark_messages_read",
          {
            p_conversation_id: id,

            p_message_ids: batch,
          }
        );

      if (error) {
        throw new Error(error.message);
      }

      updated += requireCount(
        data as number | string
      );
    }

    await requireUser(userId);

    return updated;
  } finally {
    if (updated > 0) {
      notifyMessagesChange();
    }
  }
}

// ============================================
// 28. GÖRÜNTÜLENEN MESAJLARI OKUNDU YAP
// ============================================

export async function markVisibleMessagesRead(
  conversationId: string,
  visibleMessages: CloudMessage[],
  expectedUserId?: string
): Promise<number> {
  const userId =
    await requireUser(expectedUserId);

  const ids =
    getUnreadIncomingMessageIds(
      visibleMessages,
      conversationId,
      userId
    );

  return markCloudMessagesRead(
    conversationId,
    ids,
    userId
  );
}

// ============================================
// 29. TOPLAM OKUNMAMIŞ MESAJ SAYISI
// ============================================

export async function getUnreadMessageCount(
  expectedUserId?: string
): Promise<number> {
  const userId =
    await requireUser(expectedUserId);

  const { data, error } =
    await supabase.rpc(
      "rooma_get_unread_message_count"
    );

  if (error) {
    throw new Error(error.message);
  }

  await requireUser(userId);

  return requireCount(
    data as number | string
  );
}

// ============================================
// 30. KONUŞMA AYARLARINI GÜNCELLE
// ============================================

export async function setCloudConversationSettings(
  conversationId: string,
  patch: ConversationSettingsPatch,
  expectedUserId?: string
): Promise<ConversationSettings> {
  const userId =
    await requireUser(expectedUserId);

  const id =
    requireUuid(conversationId);

  if (
    patch.archived !== undefined &&
    typeof patch.archived !== "boolean"
  ) {
    throw new Error(
      "Invalid archive setting."
    );
  }

  if (
    patch.muted !== undefined &&
    typeof patch.muted !== "boolean"
  ) {
    throw new Error(
      "Invalid mute setting."
    );
  }

  if (
    patch.archived === undefined &&
    patch.muted === undefined
  ) {
    throw new Error(
      "No conversation settings provided."
    );
  }

  const { data, error } =
    await supabase.rpc(
      "rooma_set_conversation_settings",
      {
        p_conversation_id: id,

        p_archived:
          patch.archived ?? null,

        p_muted:
          patch.muted ?? null,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved =
    fromSettingsRow(
      unwrapRpc<SettingsRow>(data)
    );

  if (
    saved.conversationId !== id ||
    saved.userId !== userId
  ) {
    throw new Error(
      "Conversation settings could not be verified."
    );
  }

  if (
    patch.archived !== undefined &&
    saved.archived !== patch.archived
  ) {
    throw new Error(
      "Archive setting could not be verified."
    );
  }

  if (
    patch.muted !== undefined &&
    saved.muted !== patch.muted
  ) {
    throw new Error(
      "Mute setting could not be verified."
    );
  }

  await requireUser(userId);

  notifyMessagesChange();

  return saved;
}

// ============================================
// 31. KONUŞMAYI ARŞİVLE
// ============================================

export function archiveCloudConversation(
  conversationId: string,
  confirmed: boolean,
  expectedUserId?: string
): Promise<ConversationSettings> {
  if (!confirmed) {
    return Promise.reject(
      new Error(
        "Archiving requires confirmation."
      )
    );
  }

  return setCloudConversationSettings(
    conversationId,
    {
      archived: true,
    },
    expectedUserId
  );
}

// ============================================
// 32. KONUŞMAYI ARŞİVDEN ÇIKAR
// ============================================

export function restoreCloudConversation(
  conversationId: string,
  expectedUserId?: string
): Promise<ConversationSettings> {
  return setCloudConversationSettings(
    conversationId,
    {
      archived: false,
    },
    expectedUserId
  );
}

// ============================================
// 33. KONUŞMAYI SESSİZE AL
// ============================================

export function muteCloudConversation(
  conversationId: string,
  muted: boolean,
  expectedUserId?: string
): Promise<ConversationSettings> {
  return setCloudConversationSettings(
    conversationId,
    {
      muted,
    },
    expectedUserId
  );
}

// ============================================
// 34. MESAJLAŞMA ÇALIŞMA ALANI
// ============================================

export async function getMessagingWorkspace(
  expectedUserId?: string
): Promise<CloudMessagingWorkspace> {
  const userId =
    await requireUser(expectedUserId);

  const [
    conversations,
    unreadCount,
  ] = await Promise.all([
    getMyConversations(userId),

    getUnreadMessageCount(userId),
  ]);

  await requireUser(userId);

  return {
    userId,
    conversations,
    unreadCount,
  };
}

// ============================================
// 35. KONUŞMA FİLTRELEME
// ============================================

export function getActiveConversations(
  conversations: CloudConversation[]
): CloudConversation[] {
  return conversations.filter(
    (conversation) =>
      !conversation.archived
  );
}

export function getArchivedConversations(
  conversations: CloudConversation[]
): CloudConversation[] {
  return conversations.filter(
    (conversation) =>
      conversation.archived
  );
}

export function getUnreadConversations(
  conversations: CloudConversation[]
): CloudConversation[] {
  return conversations.filter(
    (conversation) =>
      !conversation.archived &&
      conversation.unreadCount > 0
  );
}

export function getMutedConversations(
  conversations: CloudConversation[]
): CloudConversation[] {
  return conversations.filter(
    (conversation) =>
      conversation.muted
  );
}

// ============================================
// 36. OKUNMAMIŞ MESAJLARI HESAPLA
// ============================================

export function calculateUnreadMessages(
  conversations: CloudConversation[]
): number {
  return conversations
    .filter(
      (conversation) =>
        !conversation.archived && !conversation.muted
    )
    .reduce(
      (total, conversation) =>
        total +
        conversation.unreadCount,
      0
    );
}

// ============================================
// 37. KONUŞMA ARAMA
// ============================================

export function searchCloudConversations(
  conversations: CloudConversation[],
  search: string,
  locale = "tr"
): CloudConversation[] {
  const query =
    search
      .trim()
      .toLocaleLowerCase(locale);

  if (!query) {
    return conversations;
  }

  return conversations.filter(
    (conversation) =>
      [
        conversation.otherUserName,

        conversation.roomTitle,

        conversation.lastMessage?.body ??
          "",
      ].some(
        (value) =>
          value
            .toLocaleLowerCase(locale)
            .includes(query)
      )
  );
}

// ============================================
// 38. YÜKLENMİŞ MESAJLARDA ARAMA
// ============================================

// Bu fonksiyon yalnızca yüklenmiş
// mesajlar içerisinde arama yapar.
//
// Tüm veritabanı geçmişini taramaz.

export function searchCloudMessages(
  messages: CloudMessage[],
  search: string,
  locale = "tr"
): CloudMessage[] {
  const query =
    search
      .trim()
      .toLocaleLowerCase(locale);

  if (!query) {
    return messages;
  }

  return messages.filter(
    (message) =>
      message.body
        .toLocaleLowerCase(locale)
        .includes(query)
  );
}

// ============================================
// 39. MESAJ GÖNDERİM DURUMU
// ============================================

export type MessageDeliveryStatus =
  | "sent"
  | "read"
  | "received";

export function getMessageDeliveryStatus(
  message: CloudMessage,
  userId: string
): MessageDeliveryStatus {
  if (message.senderId !== userId) {
    return "received";
  }

  return message.readAt
    ? "read"
    : "sent";
}

// ============================================
// 40. TARİH VE SAAT FORMATLAMA
// ============================================

export function formatCloudMessageTime(
  timestamp: string,
  locale = "tr"
): string {
  const date = new Date(timestamp);

  if (
    !Number.isFinite(date.getTime())
  ) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    locale,
    {
      hour: "2-digit",
      minute: "2-digit",
    }
  ).format(date);
}

export function formatCloudMessageDate(
  timestamp: string,
  locale = "tr"
): string {
  const date = new Date(timestamp);

  if (
    !Number.isFinite(date.getTime())
  ) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    locale,
    {
      day: "numeric",
      month: "long",
      year: "numeric",
    }
  ).format(date);
}

export function formatConversationActivity(
  timestamp: string | null,
  locale = "tr"
): string {
  if (!timestamp) {
    return "";
  }

  const date = new Date(timestamp);

  if (
    !Number.isFinite(date.getTime())
  ) {
    return "—";
  }

  const today = new Date();

  if (
    date.toDateString() ===
    today.toDateString()
  ) {
    return formatCloudMessageTime(
      timestamp,
      locale
    );
  }

  return new Intl.DateTimeFormat(
    locale,
    {
      day: "numeric",
      month: "short",

      ...(date.getFullYear() !==
      today.getFullYear()
        ? { year: "numeric" }
        : {}),
    }
  ).format(date);
}

// ============================================
// 41. MESAJLARI GÜNLERE GÖRE GRUPLA
// ============================================

export type CloudMessageDay = {
  key: string;
  label: string;
  messages: CloudMessage[];
};

export function groupCloudMessagesByDay(
  messages: CloudMessage[],
  locale = "tr"
): CloudMessageDay[] {
  const sorted =
    sortCloudMessages(messages);

  const groups =
    new Map<string, CloudMessageDay>();

  for (const message of sorted) {
    const date =
      new Date(message.createdAt);

    const key = [
      date.getFullYear(),

      String(
        date.getMonth() + 1
      ).padStart(2, "0"),

      String(
        date.getDate()
      ).padStart(2, "0"),
    ].join("-");

    const previous =
      groups.get(key);

    if (previous) {
      previous.messages.push(message);
    } else {
      groups.set(key, {
        key,

        label:
          formatCloudMessageDate(
            message.createdAt,
            locale
          ),

        messages: [message],
      });
    }
  }

  return Array.from(groups.values());
}

// ============================================
// 42. SUPABASE REALTIME ABONELİĞİ
// ============================================

// Realtime verileri doğrudan ekrana
// yerleştirilmez.
//
// Yalnızca bir değişiklik bildirimi
// olarak kullanılır.
//
// React hook daha sonra yetkili RPC
// üzerinden güncel kayıtları alır.

export function subscribeMessagingRealtime(
  userId: string,

  onChange: (
    change: MessagingChange
  ) => void,

  onStatus?: (
    status: MessagingConnectionStatus
  ) => void
): () => void {
  const id =
    requireUuid(userId);

  let active = true;

  const sequence =
    ++channelSequence;

  const channel = supabase.channel(
    `rooma-messaging:${id}:${sequence}`
  );

  onStatus?.("connecting");

  function emit(
    table: MessagingChange["table"],
    event: MessagingChange["event"],
    row: Record<string, unknown>
  ) {
    if (!active) return;

    const value =
      table === "conversations"
        ? row.id
        : row.conversation_id;

    onChange({
      table,
      event,

      conversationId:
        isMessageUuid(value)
          ? value
          : null,
    });
  }

  channel

    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
      },
      (payload) => {
        emit(
          "messages",
          "INSERT",
          payload.new
        );
      }
    )

    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "messages",
      },
      (payload) => {
        emit(
          "messages",
          "UPDATE",
          payload.new
        );
      }
    )

    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "conversations",
        filter: `user_a=eq.${id}`,
      },
      (payload) => {
        emit(
          "conversations",
          "INSERT",
          payload.new
        );
      }
    )

    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "conversations",
        filter: `user_b=eq.${id}`,
      },
      (payload) => {
        emit(
          "conversations",
          "INSERT",
          payload.new
        );
      }
    )

    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "conversations",
        filter: `user_a=eq.${id}`,
      },
      (payload) => {
        emit(
          "conversations",
          "UPDATE",
          payload.new
        );
      }
    )

    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "conversations",
        filter: `user_b=eq.${id}`,
      },
      (payload) => {
        emit(
          "conversations",
          "UPDATE",
          payload.new
        );
      }
    )

    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "conversation_settings",
        filter: `user_id=eq.${id}`,
      },
      (payload) => {
        emit(
          "conversation_settings",
          "INSERT",
          payload.new
        );
      }
    )

    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "conversation_settings",
        filter: `user_id=eq.${id}`,
      },
      (payload) => {
        emit(
          "conversation_settings",
          "UPDATE",
          payload.new
        );
      }
    )

    .subscribe((status) => {
      if (!active) return;

      switch (status) {
        case "SUBSCRIBED":
          onStatus?.("connected");
          break;

        case "CHANNEL_ERROR":
        case "TIMED_OUT":
          onStatus?.("error");
          break;

        case "CLOSED":
          onStatus?.("disconnected");
          break;
      }
    });

  return () => {
    active = false;

    void supabase.removeChannel(
      channel
    );
  };
}

// ============================================
// 43. ESKİ TARAYICI MESAJLARINI OKU
// ============================================

// Orijinal v2.2 sessionStorage kullanıyor.
//
// Olası eski sürümler için localStorage
// içindeki aynı anahtar da kontrol edilir.
//
// Hiçbir eski kayıt değiştirilmez.

export function getLegacyMessageEntries():
  LegacyMessageEntry[] {
  if (typeof window === "undefined") {
    return [];
  }

  const entries: LegacyMessageEntry[] = [];

  const sources: LegacyMessageStorage[] = [
    "sessionStorage",
    "localStorage",
  ];

  for (const source of sources) {
    try {
      const storage =
        source === "sessionStorage"
          ? window.sessionStorage
          : window.localStorage;

      const raw =
        storage.getItem(
          LEGACY_MESSAGE_KEY
        );

      if (
        raw !== null &&
        raw.length > 0
      ) {
        entries.push({
          sourceKey:
            LEGACY_MESSAGE_KEY,

          sourceStorage:
            source,

          rawData:
            raw,
        });
      }
    } catch {
      // Tarayıcı depolama alanına
      // erişim engellenmiş olabilir.
      //
      // Diğer depolama alanını
      // kontrol etmeye devam et.
    }
  }

  return entries;
}

// ============================================
// 44. ESKİ MESAJ ÖNİZLEMESİ
// ============================================

// Önizleme için geçerli kayıtlar ayrılır.
//
// Arşivleme sırasında ham JSON verisinin
// tamamı saklanır.
//
// Geçersiz veya bilinmeyen alanlar
// orijinal depolamadan silinmez.

export function previewLegacyMessages(
  entry: LegacyMessageEntry
): LegacyMessagePreview {
  const empty: LegacyMessagePreview = {
    conversationCount: 0,
    messageCount: 0,
    valid: false,
    conversations: [],
  };

  try {
    const value: unknown =
      JSON.parse(entry.rawData);

    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value)
    ) {
      return empty;
    }

    const conversations:
      LegacyMessagePreview["conversations"] =
        [];

    for (const [
      conversationId,
      records,
    ] of Object.entries(value)) {
      if (!Array.isArray(records)) {
        continue;
      }

      const messages:
        LegacyMessagePreview["conversations"][number]["messages"] =
          [];

      for (const item of records) {
        if (
          !item ||
          typeof item !== "object"
        ) {
          continue;
        }

        if (
          typeof item.id !== "string" ||

          (
            item.sender !== "me" &&
            item.sender !== "other"
          ) ||

          typeof item.text !== "string" ||

          typeof item.sentAt !== "string" ||

          !Number.isFinite(
            Date.parse(item.sentAt)
          ) ||

          typeof item.read !== "boolean"
        ) {
          continue;
        }

        messages.push({
          id: item.id,
          sender: item.sender,
          text: item.text,
          sentAt: item.sentAt,
          read: item.read,
        });
      }

      conversations.push({
        id: conversationId,
        messages,
      });
    }

    return {
      valid: true,

      conversationCount:
        conversations.length,

      messageCount:
        conversations.reduce(
          (total, conversation) =>
            total +
            conversation.messages.length,
          0
        ),

      conversations,
    };
  } catch {
    return empty;
  }
}

// ============================================
// 45. ESKİ MESAJ ARŞİVLERİNİ GETİR
// ============================================

export async function getLegacyMessageArchives(
  expectedUserId?: string
): Promise<LegacyMessageArchive[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows =
    await readAllPages<LegacyArchiveRow>(
      (from, to) =>
        supabase
          .from("messaging_legacy")
          .select(ARCHIVE_COLUMNS)
          .eq("user_id", userId)
          .order("created_at", {
            ascending: false,
          })
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows
    .map(fromArchiveRow)
    .filter(
      (archive) =>
        archive.userId === userId
    );
}

// ============================================
// 46. ARŞİVLENMEMİŞ ESKİ KAYITLARI BUL
// ============================================

export function findUnarchivedMessageEntries(
  entries: LegacyMessageEntry[],
  archives: LegacyMessageArchive[]
): LegacyMessageEntry[] {
  return entries.filter(
    (entry) =>
      !archives.some(
        (archive) =>
          archive.sourceKey ===
            entry.sourceKey &&

          archive.sourceStorage ===
            entry.sourceStorage &&

          archive.rawData ===
            entry.rawData
      )
  );
}

// ============================================
// 47. ESKİ MESAJI ÖZEL ARŞİVE KAYDET
// ============================================

// Yerel mesaj gerçek bir kişiye
// gönderilmez.
//
// Önceki sessionStorage ve localStorage
// kayıtları olduğu gibi kalır.

export async function archiveLegacyMessages(
  entry: LegacyMessageEntry,
  confirmed: boolean,
  expectedUserId: string
): Promise<LegacyMessageArchive> {
  if (!confirmed) {
    throw new Error(
      "Legacy message archiving requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  if (
    entry.sourceKey !== LEGACY_MESSAGE_KEY ||
    (
      entry.sourceStorage !== "sessionStorage" &&
      entry.sourceStorage !== "localStorage"
    )
  ) {
    throw new Error(
      "Unsupported legacy message source."
    );
  }

  const size =
    new TextEncoder().encode(
      entry.rawData
    ).byteLength;

  if (
    size < 1 ||
    size > LEGACY_MESSAGE_MAX_BYTES
  ) {
    throw new Error(
      "Legacy message archive is too large or empty."
    );
  }

  // Kullanıcının onayladığı veri,
  // mevcut tarayıcı verisi ile aynı olmalı.

  const current =
    getLegacyMessageEntries().find(
      (item) =>
        item.sourceKey ===
          entry.sourceKey &&

        item.sourceStorage ===
          entry.sourceStorage
    );

  if (
    !current ||
    current.rawData !== entry.rawData
  ) {
    throw new Error(
      "Local messages changed. Review the current data before archiving."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_archive_legacy_messages",
      {
        p_source_key:
          entry.sourceKey,

        p_source_storage:
          entry.sourceStorage,

        p_raw_data:
          entry.rawData,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const archive =
    fromArchiveRow(
      unwrapRpc<LegacyArchiveRow>(data)
    );

  if (
    archive.userId !== userId ||

    archive.sourceKey !==
      entry.sourceKey ||

    archive.sourceStorage !==
      entry.sourceStorage ||

    archive.rawData !== entry.rawData
  ) {
    throw new Error(
      "Legacy archive could not be verified."
    );
  }

  await requireUser(userId);

  notifyMessagesChange();

  return archive;
}

// ============================================
// 48. SEÇİLİ ESKİ MESAJLARI ARŞİVLE
// ============================================

export async function migrateLegacyMessages(
  entries: LegacyMessageEntry[],
  confirmed: boolean,
  expectedUserId: string
): Promise<LegacyMigrationResult> {
  if (!confirmed) {
    throw new Error(
      "Migration requires explicit confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const archives:
    LegacyMessageArchive[] = [];

  for (const entry of entries) {
    const archive =
      await archiveLegacyMessages(
        entry,
        true,
        userId
      );

    if (
      !archives.some(
        (item) =>
          item.id === archive.id
      )
    ) {
      archives.push(archive);
    }
  }

  await requireUser(userId);

  return {
    archives,

    processed:
      archives.length,
  };
}

// ============================================
// 49. ESKİ MESAJ ARŞİVİ JSON EXPORT
// ============================================

export function createLegacyMessageExport(
  archive: LegacyMessageArchive
): string {
  return JSON.stringify(
    {
      version: 1,

      exportedAt:
        new Date().toISOString(),

      archive,

      preview:
        previewLegacyMessages(archive),
    },
    null,
    2
  );
}

export async function exportLegacyMessageArchive(
  archiveId: string,
  expectedUserId?: string
): Promise<string> {
  const userId =
    await requireUser(expectedUserId);

  const { data, error } =
    await supabase
      .from("messaging_legacy")
      .select(ARCHIVE_COLUMNS)
      .eq("user_id", userId)
      .eq(
        "id",
        requireUuid(archiveId)
      )
      .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error(
      "Message archive unavailable."
    );
  }

  await requireUser(userId);

  const archive =
    fromArchiveRow(
      data as LegacyArchiveRow
    );

  if (archive.userId !== userId) {
    throw new Error(
      "Message archive access denied."
    );
  }

  return createLegacyMessageExport(
    archive
  );
}

// ============================================
// 50. YÜKLENEN KONUŞMAYI DIŞA AKTAR
// ============================================

// Bu fonksiyon yalnızca kendisine verilen
// mesajları dışa aktarır.
//
// Tüm konuşma geçmişini içerdiğini
// garanti etmez.

export function createConversationExport(
  conversation: CloudConversation,
  messages: CloudMessage[],
  userId: string
): string {
  if (
    conversation.studentId !== userId &&
    conversation.hostId !== userId
  ) {
    throw new Error(
      "Conversation export access denied."
    );
  }

  return JSON.stringify(
    {
      version: 1,

      exportedAt:
        new Date().toISOString(),

      exportScope:
        "loaded_messages",

      conversation,

      messages:
        sortCloudMessages(
          messages.filter(
            (message) =>
              message.conversationId ===
                conversation.id &&

              (
                message.senderId ===
                  conversation.studentId ||

                message.senderId ===
                  conversation.hostId
              )
          )
        ),
    },
    null,
    2
  );
}
