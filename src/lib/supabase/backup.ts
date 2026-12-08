
"use client";

import { supabase } from "@/lib/supabase/client";

import {
  backupKinds,
  backupScope,
  blankBackup,
  validBackup,
  addCandidate,
  backupImpact,
  rankCandidates,

  type BackupKind,
  type BackupPlan,
  type BackupCandidate,
} from "@/lib/backupPlan";

import {
  readGroup,
  validGroup,

  type GroupPlan,
} from "@/lib/groupPlan";

import {
  FIRST_DATE,
  LAST_DATE,
  rangeAllowed,

  type CalendarRange,
} from "@/lib/calendarDate";

import {
  getHousingGroup,
  getLegacyGroupArchives,

  type CloudHousingGroup,
} from "@/lib/supabase/groups";

import {
  getPublishedRooms,
  type PublishedRoom,
} from "@/lib/supabase/rooms";

import { foldCity } from "@/lib/markets";

// ============================================
// 1. BACKEND VERİ MODELLERİ
// ============================================

export type BackupHistoryReason =
  | "before_update"
  | "before_reset"
  | "before_restore"
  | "before_import";

export type BackupGroupContext = {
  name: string;
  city: string;
  currency: string;
  dates: CalendarRange;
};

export type CloudBackupPlan = {
  groupId: string;

  plan: BackupPlan;

  context: BackupGroupContext;

  revision: number;

  createdBy: string | null;

  updatedBy: string | null;

  createdAt: string;

  updatedAt: string;
};

export type CloudBackupHistory = {
  id: string;

  groupId: string;

  revision: number;

  snapshot: CloudBackupPlan;

  changedBy: string | null;

  reason: BackupHistoryReason;

  createdAt: string;
};

export type BackupWorkspace = {
  group: CloudHousingGroup;

  plan: BackupPlan;

  saved: CloudBackupPlan | null;

  history: CloudBackupHistory[];

  revision: number;

  contextMatches: boolean;

  valid: boolean;

  isOwner: boolean;

  canEdit: boolean;
};

export type LegacyBackupPreview = {
  archiveId: string;

  sourceGroup: string;

  context: BackupGroupContext;

  plan: BackupPlan;

  previousMemberName: string | null;

  requiresMemberMapping: boolean;

  contextMatches: boolean;
};

export type BackupImportResult = {
  saved: CloudBackupPlan;

  archiveId: string;

  candidatesImported: number;
};

// ============================================
// 2. SUPABASE SATIR MODELLERİ
// ============================================

type BackupRow = {
  group_id: string;

  kind: BackupKind;

  member_id: string | null;

  arrival_date: string;

  departure_date: string;

  candidates: unknown;

  group_context: unknown;

  revision: number | string;

  created_by: string | null;

  updated_by: string | null;

  created_at: string;

  updated_at: string;
};

type HistoryRow = {
  id: string;

  group_id: string;

  revision: number | string;

  snapshot: BackupRow;

  changed_by: string | null;

  reason: BackupHistoryReason;

  created_at: string;
};

const BACKUP_COLUMNS =
  "group_id,kind,member_id,arrival_date,departure_date,candidates,group_context,revision,created_by,updated_by,created_at,updated_at";

const HISTORY_COLUMNS =
  "id,group_id,revision,snapshot,changed_by,reason,created_at";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ============================================
// 3. OTURUM DOĞRULAMA
// ============================================

async function requireUser(
  expectedUserId?: string
): Promise<string> {
  const {
    data,
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw new Error(
      error.message
    );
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
// 4. TEMEL VERİ DOĞRULAMA
// ============================================

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    value !== null &&

    typeof value === "object" &&

    !Array.isArray(value)
  );
}

function requireUuid(
  value: string
): string {
  if (
    typeof value !== "string" ||

    !UUID_PATTERN.test(value)
  ) {
    throw new Error(
      "Invalid UUID."
    );
  }

  return value.toLowerCase();
}

function requireText(
  value: unknown,

  maxLength: number
): string {
  if (
    typeof value !== "string" ||

    !value.trim() ||

    value.length > maxLength
  ) {
    throw new Error(
      "Invalid backup text."
    );
  }

  return value.trim();
}

function requireRevision(
  value: unknown,

  allowZero = false
): number {
  const revision =
    Number(value);

  if (
    !Number.isSafeInteger(
      revision
    ) ||

    revision <
      (allowZero ? 0 : 1)
  ) {
    throw new Error(
      "Invalid backup revision."
    );
  }

  return revision;
}

function requireDates(
  value: unknown
): CalendarRange {
  if (
    !isRecord(value) ||

    typeof value.start !== "string" ||

    typeof value.end !== "string"
  ) {
    throw new Error(
      "Invalid backup dates."
    );
  }

  const dates = {
    start: value.start,

    end: value.end,
  };

  if (
    !rangeAllowed(
      dates,

      FIRST_DATE,

      LAST_DATE,

      [],

      false
    )
  ) {
    throw new Error(
      "Invalid backup date range."
    );
  }

  return dates;
}

// ============================================
// 5. SUPABASE GRUBUNU ORİJİNAL MODELE UYARLA
// ============================================

// Orijinal backupPlan.ts algoritmaları
// GroupPlan tipini kullanıyor.
//
// Burada sadece hesaplama için gerekli
// grup bilgileri aktarılıyor.
//
// Gerçek ilan UUID'lerini sayısal ID'ye
// zorla dönüştürmüyoruz.

export function toBackupGroup(
  group: CloudHousingGroup
): GroupPlan {
  return {
    name: group.name,

    city: group.city,

    currency: group.currency,

    dates: {
      ...group.dates,
    },

    capacity:
      group.capacity,

    monthlyCost:
      group.monthlyCost,

    members:
      group.members.map(
        (member) => ({
          id: member.id,

          name: member.name,

          budget: member.budget,
        })
      ),

    shortlist: [],

    votes: [],

    notes: [],
  };
}

// ============================================
// 6. GRUP BAĞLAMI
// ============================================

export function getBackupContext(
  group: CloudHousingGroup | GroupPlan
): BackupGroupContext {
  return {
    name: group.name,

    city: group.city,

    currency: group.currency,

    dates: {
      ...group.dates,
    },
  };
}

function contextScope(
  context: BackupGroupContext
): string {
  return JSON.stringify([
    context.name,

    context.city,

    context.currency,

    context.dates.start,

    context.dates.end,
  ]);
}

function readBackupContext(
  value: unknown
): BackupGroupContext {
  if (
    !isRecord(value)
  ) {
    throw new Error(
      "Invalid backup group context."
    );
  }

  const currency =
    requireText(
      value.currency,

      3
    );

  if (
    !/^[A-Z]{3}$/.test(currency)
  ) {
    throw new Error(
      "Invalid backup currency."
    );
  }

  return {
    name:
      requireText(
        value.name,

        80
      ),

    city:
      requireText(
        value.city,

        120
      ),

    currency,

    dates:
      requireDates(
        value.dates
      ),
  };
}

export function backupContextMatches(
  group: CloudHousingGroup,

  context: BackupGroupContext
): boolean {
  return (
    contextScope(
      getBackupContext(group)
    ) ===

    contextScope(context)
  );
}

// ============================================
// 7. ADAY LİSTESİNİ DOĞRULA
// ============================================

export function validateBackupCandidates(
  value: unknown
): BackupCandidate[] {
  if (
    !Array.isArray(value) ||

    value.length > 30
  ) {
    throw new Error(
      "Maximum 30 backup candidates allowed."
    );
  }

  let temporary: BackupPlan = {
    scope: "",

    kind: "vacancy",

    memberId: "",

    dates: {
      start: "",

      end: "",
    },

    candidates: [],
  };

  for (
    const item of value
  ) {
    if (
      !isRecord(item) ||

      typeof item.id !== "string" ||

      typeof item.name !== "string" ||

      typeof item.budget !== "number"
    ) {
      throw new Error(
        "Invalid backup candidate."
      );
    }

    const candidate: BackupCandidate = {
      id: item.id,

      name: item.name,

      budget: item.budget,

      dates:
        requireDates(
          item.dates
        ),
    };

    // Frontend v2.2'nin orijinal
    // aday doğrulama fonksiyonunu kullan.

    const next =
      addCandidate(
        temporary,

        candidate
      );

    if (!next) {
      throw new Error(
        "Invalid or duplicate backup candidate."
      );
    }

    temporary = next;
  }

  const bytes =
    new TextEncoder()
      .encode(
        JSON.stringify(
          temporary.candidates
        )
      )
      .length;

  if (
    bytes > 65536
  ) {
    throw new Error(
      "Backup candidate data is too large."
    );
  }

  return temporary.candidates;
}

// ============================================
// 8. BACKUP PLAN MODELİNİ DOĞRULA
// ============================================

function normalizeBackupPlan(
  group: CloudHousingGroup,

  plan: BackupPlan
): BackupPlan {
  const localGroup =
    toBackupGroup(group);

  const kind =
    backupKinds.find(
      (item) =>
        item === plan.kind
    );

  if (!kind) {
    throw new Error(
      "Invalid backup scenario."
    );
  }

  const requiresMember =
    kind === "departure" ||

    kind === "takeover";

  if (
    plan.scope !==
      backupScope(localGroup)
  ) {
    throw new Error(
      "Backup group context changed. Review the plan before saving."
    );
  }

  const normalized: BackupPlan = {
    scope:
      plan.scope,

    kind,

    memberId:
      requiresMember

        ? requireUuid(
            plan.memberId
          )

        : "",

    dates:
      requireDates(
        plan.dates
      ),

    candidates:
      validateBackupCandidates(
        plan.candidates
      ),
  };

  if (
    !validGroup(localGroup) ||

    !validBackup(
      localGroup,

      normalized
    )
  ) {
    throw new Error(
      "Backup plan is not valid for the current group."
    );
  }

  return normalized;
}

// ============================================
// 9. SUPABASE SATIRINI BACKUP MODELE ÇEVİR
// ============================================

// Burada eski planı otomatik olarak
// blankBackup ile değiştirmiyoruz.
//
// Grup bilgileri değişmiş olsa bile
// veritabanındaki eski plan korunur.

function fromBackupRow(
  row: BackupRow
): CloudBackupPlan {
  const context =
    readBackupContext(
      row.group_context
    );

  const kind =
    backupKinds.find(
      (item) =>
        item === row.kind
    );

  if (!kind) {
    throw new Error(
      "Unknown backup scenario. Original database record retained."
    );
  }

  const plan: BackupPlan = {
    scope:
      contextScope(context),

    kind,

    memberId:
      row.member_id ?? "",

    dates:
      requireDates({
        start:
          row.arrival_date,

        end:
          row.departure_date,
      }),

    candidates:
      validateBackupCandidates(
        row.candidates
      ),
  };

  return {
    groupId:
      requireUuid(
        row.group_id
      ),

    plan,

    context,

    revision:
      requireRevision(
        row.revision
      ),

    createdBy:
      row.created_by,

    updatedBy:
      row.updated_by,

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

function fromHistoryRow(
  row: HistoryRow
): CloudBackupHistory {
  const snapshot =
    fromBackupRow(
      row.snapshot
    );

  const revision =
    requireRevision(
      row.revision
    );

  if (
    snapshot.groupId !==
      row.group_id ||

    snapshot.revision !== revision
  ) {
    throw new Error(
      "Backup history could not be verified."
    );
  }

  return {
    id: row.id,

    groupId:
      row.group_id,

    revision,

    snapshot,

    changedBy:
      row.changed_by,

    reason:
      row.reason,

    createdAt:
      row.created_at,
  };
}

// ============================================
// 10. RPC SONUCUNU DOĞRULA
// ============================================

function parseRpcBackup(
  value: unknown,

  expectedGroupId: string
): CloudBackupPlan {
  const row =
    Array.isArray(value)

      ? (
          value.length === 1
            ? value[0]
            : null
        )

      : value;

  if (
    !isRecord(row)
  ) {
    throw new Error(
      "Backup save result could not be verified."
    );
  }

  const saved =
    fromBackupRow(
      row as unknown as BackupRow
    );

  if (
    saved.groupId !==
      expectedGroupId
  ) {
    throw new Error(
      "Unexpected backup group."
    );
  }

  return saved;
}

// ============================================
// 11. AKTİF BACKUP PLANI GETİR
// ============================================

export async function getCloudBackupPlan(
  groupId: string,

  expectedUserId?: string
): Promise<CloudBackupPlan | null> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const id =
    requireUuid(groupId);

  const {
    data,
    error,
  } = await supabase
    .from(
      "housing_group_backup_plans"
    )
    .select(
      BACKUP_COLUMNS
    )
    .eq(
      "group_id",

      id
    )
    .maybeSingle();

  if (error) {
    throw new Error(
      error.message
    );
  }

  await requireUser(userId);

  if (!data) {
    return null;
  }

  return fromBackupRow(
    data as BackupRow
  );
}

// ============================================
// 12. BACKUP PLAN GEÇMİŞİNİ GETİR
// ============================================

export async function getBackupHistory(
  groupId: string,

  expectedUserId?: string
): Promise<CloudBackupHistory[]> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const id =
    requireUuid(groupId);

  const group =
    await getHousingGroup(
      id,

      userId
    );

  if (
    group.ownerId !== userId
  ) {
    throw new Error(
      "Only the group owner can access backup history."
    );
  }

  const history: CloudBackupHistory[] =
    [];

  const pageSize = 50;

  let offset = 0;

  while (true) {
    const {
      data,
      error,
    } = await supabase
      .from(
        "housing_group_backup_history"
      )
      .select(
        HISTORY_COLUMNS
      )
      .eq(
        "group_id",

        id
      )
      .order(
        "revision",

        {
          ascending: false,
        }
      )
      .range(
        offset,

        offset + pageSize - 1
      );

    if (error) {
      throw new Error(
        error.message
      );
    }

    const rows =
      (data ?? []) as HistoryRow[];

    history.push(
      ...rows.map(
        fromHistoryRow
      )
    );

    if (
      rows.length < pageSize
    ) {
      break;
    }

    offset += pageSize;
  }

  await requireUser(userId);

  return history;
}

// ============================================
// 13. TAM BACKUP ÇALIŞMA ALANINI GETİR
// ============================================

export async function getBackupWorkspace(
  groupId: string,

  expectedUserId?: string
): Promise<BackupWorkspace> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const group =
    await getHousingGroup(
      requireUuid(groupId),

      userId
    );

  const isMember =
    group.members.some(
      (member) =>
        member.id === userId
    );

  if (!isMember) {
    throw new Error(
      "Backup plan access denied."
    );
  }

  const isOwner =
    group.ownerId === userId;

  const [
    saved,

    history,
  ] = await Promise.all([
    getCloudBackupPlan(
      group.id,

      userId
    ),

    isOwner

      ? getBackupHistory(
          group.id,

          userId
        )

      : Promise.resolve(
          [] as CloudBackupHistory[]
        ),
  ]);

  const localGroup =
    toBackupGroup(group);

  const contextMatches =
    saved

      ? backupContextMatches(
          group,

          saved.context
        )

      : true;

  // Henüz kayıt yoksa sadece
  // görüntüleme amaçlı boş plan oluştur.
  //
  // Bu aşamada veritabanına
  // otomatik kayıt yapılmaz.

  const plan =
    saved?.plan ??
      blankBackup(localGroup);

  await requireUser(userId);

  return {
    group,

    plan,

    saved,

    history,

    revision:
      saved?.revision ?? 0,

    contextMatches,

    valid:
      contextMatches &&

      validBackup(
        localGroup,

        plan
      ),

    isOwner,

    canEdit:
      isOwner &&

      !group.archived,
  };
}

// ============================================
// 14. GRUP SAHİPLİĞİ KONTROLÜ
// ============================================

async function requireEditableGroup(
  groupId: string,

  userId: string
): Promise<CloudHousingGroup> {
  const group =
    await getHousingGroup(
      requireUuid(groupId),

      userId
    );

  if (
    group.ownerId !== userId ||

    group.archived ||

    !group.members.some(
      (member) =>
        member.id === userId
    )
  ) {
    throw new Error(
      "Backup plan modification denied."
    );
  }

  return group;
}

// ============================================
// 15. BACKUP PLANI KAYDET
// ============================================

export async function saveCloudBackupPlan(
  groupId: string,

  plan: BackupPlan,

  expectedRevision: number,

  expectedUserId?: string,

  reason: BackupHistoryReason =
    "before_update"
): Promise<CloudBackupPlan> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const group =
    await requireEditableGroup(
      groupId,

      userId
    );

  const revision =
    requireRevision(
      expectedRevision,

      true
    );

  const checked =
    normalizeBackupPlan(
      group,

      plan
    );

  const requiresMember =
    checked.kind === "departure" ||

    checked.kind === "takeover";

  await requireUser(userId);

  // Yedekleme ve güncelleme
  // veritabanında aynı transaction
  // içerisinde gerçekleştirilir.

  const {
    data,
    error,
  } = await supabase.rpc(
    "rooma_save_housing_backup",

    {
      p_group_id:
        group.id,

      p_kind:
        checked.kind,

      p_member_id:
        requiresMember

          ? checked.memberId

          : null,

      p_arrival_date:
        checked.dates.start,

      p_departure_date:
        checked.dates.end,

      p_candidates:
        checked.candidates,

      p_expected_revision:
        revision,

      p_reason:
        reason,
    }
  );

  if (error) {
    throw new Error(
      error.message
    );
  }

  await requireUser(userId);

  return parseRpcBackup(
    data,

    group.id
  );
}

// ============================================
// 16. BACKUP PLANA ADAY EKLE
// ============================================

export async function addCloudBackupCandidate(
  groupId: string,

  candidate: BackupCandidate,

  expectedRevision: number,

  expectedUserId?: string
): Promise<CloudBackupPlan> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const workspace =
    await getBackupWorkspace(
      groupId,

      userId
    );

  if (
    !workspace.canEdit ||

    !workspace.valid
  ) {
    throw new Error(
      "Backup plan cannot be edited."
    );
  }

  if (
    workspace.revision !==
      expectedRevision
  ) {
    throw new Error(
      "Backup plan changed. Reload before adding a candidate."
    );
  }

  const next =
    addCandidate(
      workspace.plan,

      candidate
    );

  if (!next) {
    throw new Error(
      "Invalid candidate, duplicate name or candidate limit reached."
    );
  }

  return saveCloudBackupPlan(
    groupId,

    next,

    expectedRevision,

    userId
  );
}

// ============================================
// 17. BACKUP ADAYINI KALDIR
// ============================================

// Aday aktif listeden kaldırılır.
// Eski plan geçmiş tablosunda korunur.

export async function removeCloudBackupCandidate(
  groupId: string,

  candidateId: string,

  expectedRevision: number,

  confirmed: boolean,

  expectedUserId?: string
): Promise<CloudBackupPlan> {
  if (!confirmed) {
    throw new Error(
      "Candidate removal requires confirmation."
    );
  }

  const userId =
    await requireUser(
      expectedUserId
    );

  const workspace =
    await getBackupWorkspace(
      groupId,

      userId
    );

  if (
    !workspace.canEdit ||

    !workspace.valid
  ) {
    throw new Error(
      "Backup plan cannot be edited."
    );
  }

  if (
    workspace.revision !==
      expectedRevision
  ) {
    throw new Error(
      "Backup plan changed. Reload before removing a candidate."
    );
  }

  if (
    !workspace.plan.candidates.some(
      (candidate) =>
        candidate.id ===
          candidateId
    )
  ) {
    throw new Error(
      "Candidate not found."
    );
  }

  const next: BackupPlan = {
    ...workspace.plan,

    candidates:
      workspace.plan.candidates.filter(
        (candidate) =>
          candidate.id !==
            candidateId
      ),
  };

  return saveCloudBackupPlan(
    groupId,

    next,

    expectedRevision,

    userId
  );
}

// ============================================
// 18. BACKUP PLANI SIFIRLA
// ============================================

export async function resetCloudBackupPlan(
  groupId: string,

  expectedRevision: number,

  confirmed: boolean,

  expectedUserId?: string
): Promise<CloudBackupPlan> {
  if (!confirmed) {
    throw new Error(
      "Backup reset requires confirmation."
    );
  }

  const userId =
    await requireUser(
      expectedUserId
    );

  const group =
    await requireEditableGroup(
      groupId,

      userId
    );

  const revision =
    requireRevision(
      expectedRevision,

      true
    );

  await requireUser(userId);

  const {
    data,
    error,
  } = await supabase.rpc(
    "rooma_reset_housing_backup",

    {
      p_group_id:
        group.id,

      p_expected_revision:
        revision,
    }
  );

  if (error) {
    throw new Error(
      error.message
    );
  }

  await requireUser(userId);

  return parseRpcBackup(
    data,

    group.id
  );
}

// ============================================
// 19. ÖNCEKİ BACKUP SÜRÜMÜNÜ GERİ YÜKLE
// ============================================

export async function restoreCloudBackupHistory(
  groupId: string,

  historyId: string,

  expectedRevision: number,

  confirmed: boolean,

  expectedUserId?: string
): Promise<CloudBackupPlan> {
  if (!confirmed) {
    throw new Error(
      "Backup restore requires confirmation."
    );
  }

  const userId =
    await requireUser(
      expectedUserId
    );

  const group =
    await requireEditableGroup(
      groupId,

      userId
    );

  const revision =
    requireRevision(
      expectedRevision,

      true
    );

  const id =
    requireUuid(
      historyId
    );

  await requireUser(userId);

  // Geri yükleme esnasında mevcut
  // aktif plan da geçmişe alınır.

  const {
    data,
    error,
  } = await supabase.rpc(
    "rooma_restore_housing_backup",

    {
      p_group_id:
        group.id,

      p_history_id:
        id,

      p_expected_revision:
        revision,
    }
  );

  if (error) {
    throw new Error(
      error.message
    );
  }

  await requireUser(userId);

  return parseRpcBackup(
    data,

    group.id
  );
}

// ============================================
// 20. GRUP BAĞLAMI DEĞİŞEN PLANI UYARLA
// ============================================

// Grup tarihi veya adı değiştiğinde
// eski plan sessizce silinmez.
//
// Kullanıcı yeni tarihleri ve gerekiyorsa
// gerçek üyeyi seçerek planı uyarlayabilir.

export function rebaseBackupPlan(
  group: CloudHousingGroup,

  previous: CloudBackupPlan,

  dates: CalendarRange,

  memberId: string,

  confirmed: boolean
): BackupPlan {
  if (!confirmed) {
    throw new Error(
      "Backup context update requires confirmation."
    );
  }

  if (
    previous.groupId !== group.id
  ) {
    throw new Error(
      "Backup belongs to another group."
    );
  }

  // Para birimi değişmişse eski
  // aday bütçelerini yeni para birimi
  // olarak yorumlama.

  if (
    previous.context.currency !==
      group.currency &&

    previous.plan.candidates.length > 0
  ) {
    throw new Error(
      "Currency changed. Existing candidate budgets require manual review."
    );
  }

  const localGroup =
    toBackupGroup(group);

  const kind =
    previous.plan.kind;

  const requiresMember =
    kind === "departure" ||

    kind === "takeover";

  const next: BackupPlan = {
    ...previous.plan,

    scope:
      backupScope(localGroup),

    memberId:
      requiresMember

        ? memberId

        : "",

    dates:
      kind === "vacancy" ||
      kind === "cancel"

        ? {
            ...group.dates,
          }

        : {
            ...dates,
          },

    candidates:
      previous.plan.candidates.map(
        (candidate) => ({
          ...candidate,

          dates: {
            ...candidate.dates,
          },
        })
      ),
  };

  return normalizeBackupPlan(
    group,

    next
  );
}

// ============================================
// 21. ESKİ GRUP ARŞİVİNİ OKU
// ============================================

async function readLegacyBackupArchive(
  archiveId: string,

  userId: string
): Promise<{
  group: GroupPlan;

  plan: BackupPlan;
}> {
  await requireUser(userId);

  const archives =
    await getLegacyGroupArchives(
      userId
    );

  const archive =
    archives.find(
      (item) =>
        item.id === archiveId
    );

  if (!archive) {
    throw new Error(
      "Legacy group archive not found."
    );
  }

  let raw: unknown;

  try {
    raw =
      JSON.parse(
        archive.rawData
      );
  } catch {
    throw new Error(
      "Legacy group JSON is invalid. Original archive retained."
    );
  }

  if (
    !isRecord(raw) ||

    !isRecord(raw.backup)
  ) {
    throw new Error(
      "No backup plan exists in this archive."
    );
  }

  const group =
    readGroup(
      archive.rawData
    );

  if (
    !validGroup(group)
  ) {
    throw new Error(
      "Legacy group is invalid. Original archive retained."
    );
  }

  const source =
    raw.backup;

  // readGroup ve readBackup bazı
  // geçersiz kayıtları filtreleyebilir.
  //
  // Migrasyon sırasında ham Backup Plan
  // verisini ayrıca doğruluyoruz.
  // Böylece sessiz aday kaybı yaşanmaz.

  const kind =
    backupKinds.find(
      (item) =>
        item === source.kind
    );

  if (
    !kind ||

    source.scope !==
      backupScope(group)
  ) {
    throw new Error(
      "Legacy backup context is invalid. Original archive retained."
    );
  }

  const plan: BackupPlan = {
    scope:
      backupScope(group),

    kind,

    memberId:
      typeof source.memberId === "string"

        ? source.memberId

        : "",

    dates:
      requireDates(
        source.dates
      ),

    candidates:
      validateBackupCandidates(
        source.candidates
      ),
  };

  if (
    !validBackup(
      group,

      plan
    )
  ) {
    throw new Error(
      "Legacy backup requires manual review. Original archive retained."
    );
  }

  await requireUser(userId);

  return {
    group,

    plan,
  };
}

// ============================================
// 22. ESKİ BACKUP PLANI ÖNİZLE
// ============================================

export async function previewLegacyBackup(
  archiveId: string,

  groupId: string,

  expectedUserId?: string
): Promise<LegacyBackupPreview> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const group =
    await requireEditableGroup(
      groupId,

      userId
    );

  const legacy =
    await readLegacyBackupArchive(
      archiveId,

      userId
    );

  const requiresMemberMapping =
    legacy.plan.kind === "departure" ||

    legacy.plan.kind === "takeover";

  const previousMemberName =
    legacy.group.members.find(
      (member) =>
        member.id ===
          legacy.plan.memberId
    )?.name ?? null;

  const context =
    getBackupContext(
      legacy.group
    );

  return {
    archiveId,

    sourceGroup:
      legacy.group.name,

    context,

    plan:
      legacy.plan,

    previousMemberName,

    requiresMemberMapping,

    contextMatches:
      backupContextMatches(
        group,

        context
      ),
  };
}

// ============================================
// 23. ESKİ BACKUP PLANI HESABA AKTAR
// ============================================

// Eski arşiv ve localStorage verileri
// hiçbir şekilde silinmez.
//
// Aktif Supabase planı varsa
// ayrıca değiştirme onayı gerekir.
//
// Eski manuel üyelik kimlikleri
// gerçek kullanıcı UUID'sine otomatik
// dönüştürülmez.

export async function importLegacyBackupPlan(
  options: {
    archiveId: string;

    groupId: string;

    expectedRevision: number;

    confirmed: boolean;

    replaceExisting: boolean;

    mappedMemberId?: string;

    expectedUserId: string;
  }
): Promise<BackupImportResult> {
  if (
    !options.confirmed
  ) {
    throw new Error(
      "Legacy backup import requires confirmation."
    );
  }

  const userId =
    await requireUser(
      options.expectedUserId
    );

  const workspace =
    await getBackupWorkspace(
      options.groupId,

      userId
    );

  if (
    !workspace.canEdit
  ) {
    throw new Error(
      "Backup import access denied."
    );
  }

  if (
    workspace.revision !==
      options.expectedRevision
  ) {
    throw new Error(
      "Backup changed. Reload before importing."
    );
  }

  if (
    workspace.saved &&

    !options.replaceExisting
  ) {
    throw new Error(
      "An active backup exists. Explicit replacement confirmation is required."
    );
  }

  const legacy =
    await readLegacyBackupArchive(
      options.archiveId,

      userId
    );

  const group =
    workspace.group;

  // Eski aday bütçelerini başka
  // para birimine veya başka şehre
  // yanlışlıkla aktarma.

  if (
    legacy.group.currency !==
      group.currency ||

    foldCity(
      legacy.group.city
    ) !==

    foldCity(
      group.city
    )
  ) {
    throw new Error(
      "Legacy city or currency differs from the current group. Original archive retained."
    );
  }

  if (
    legacy.group.dates.start !==
      group.dates.start ||

    legacy.group.dates.end !==
      group.dates.end
  ) {
    throw new Error(
      "Legacy accommodation dates differ. Review the original archive before importing."
    );
  }

  const requiresMember =
    legacy.plan.kind === "departure" ||

    legacy.plan.kind === "takeover";

  let memberId = "";

  if (requiresMember) {
    if (
      !options.mappedMemberId
    ) {
      throw new Error(
        "Select the corresponding real group member."
      );
    }

    memberId =
      requireUuid(
        options.mappedMemberId
      );

    if (
      !group.members.some(
        (member) =>
          member.id === memberId
      )
    ) {
      throw new Error(
        "Selected member does not belong to this group."
      );
    }
  }

  const plan: BackupPlan = {
    scope:
      backupScope(
        toBackupGroup(group)
      ),

    kind:
      legacy.plan.kind,

    memberId,

    dates: {
      ...legacy.plan.dates,
    },

    candidates:
      validateBackupCandidates(
        legacy.plan.candidates
      ),
  };

  const checked =
    normalizeBackupPlan(
      group,

      plan
    );

  // Mevcut aktif plan varsa
  // önceki sürüm SQL RPC tarafından
  // atomik olarak yedeklenecek.

  const saved =
    await saveCloudBackupPlan(
      group.id,

      checked,

      options.expectedRevision,

      userId,

      "before_import"
    );

  return {
    saved,

    archiveId:
      options.archiveId,

    candidatesImported:
      saved.plan.candidates.length,
  };
}

// ============================================
// 24. ORİJİNAL BACKUP HESAPLAMALARINI KULLAN
// ============================================

export function calculateBackupImpact(
  group: CloudHousingGroup,

  plan: BackupPlan
) {
  return backupImpact(
    toBackupGroup(group),

    plan
  );
}

export function rankCloudBackupCandidates(
  group: CloudHousingGroup,

  plan: BackupPlan
) {
  return rankCandidates(
    toBackupGroup(group),

    plan
  );
}

// ============================================
// 25. GERÇEK SUPABASE ALTERNATİF İLANLARI
// ============================================

// Orijinal frontend yalnızca
// örnek ilanları kullanıyordu.
//
// Yeni backend gerçek yayımlanmış
// ilanları kontrol eder.
//
// Farklı para birimindeki ilanlar
// bütçeyle doğrudan karşılaştırılmaz.

export async function getBackupAlternatives(
  groupId: string,

  plan: BackupPlan,

  expectedUserId?: string
): Promise<PublishedRoom[]> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const group =
    await getHousingGroup(
      requireUuid(groupId),

      userId
    );

  if (
    !group.members.some(
      (member) =>
        member.id === userId
    )
  ) {
    throw new Error(
      "Group access denied."
    );
  }

  const checked =
    normalizeBackupPlan(
      group,

      plan
    );

  const impact =
    calculateBackupImpact(
      group,

      checked
    );

  if (
    !impact.valid ||

    !impact.remaining.length
  ) {
    return [];
  }

  const minBudget =
    Math.min(
      ...impact.remaining.map(
        (member) =>
          member.budget
      )
    );

  if (
    !Number.isFinite(minBudget) ||

    minBudget < 0
  ) {
    return [];
  }

  const rooms =
    await getPublishedRooms();

  const selectedCity =
    foldCity(group.city);

  const alternatives =
    rooms
      .filter(
        (room) =>
          foldCity(room.city) ===
            selectedCity &&

          room.currency ===
            group.currency &&

          !room.isDemo &&

          Number.isFinite(
            room.rent
          ) &&

          Number.isFinite(
            room.utilities
          ) &&

          room.rent >= 0 &&

          room.utilities >= 0 &&

          room.rent +
            room.utilities <=
              minBudget
      )
      .sort(
        (a, b) =>
          (
            a.rent +
            a.utilities
          ) -

          (
            b.rent +
            b.utilities
          )
      );

  await requireUser(userId);

  return alternatives;
}

// ============================================
// 26. BACKUP PLAN KARŞILAŞTIRMASI
// ============================================

export function sameBackupPlan(
  a: BackupPlan,

  b: BackupPlan
): boolean {
  function key(
    plan: BackupPlan
  ) {
    return JSON.stringify([
      plan.scope,

      plan.kind,

      plan.kind === "departure" ||
      plan.kind === "takeover"

        ? plan.memberId

        : "",

      plan.dates.start,

      plan.dates.end,

      plan.candidates.map(
        (candidate) => [
          candidate.id,

          candidate.name,

          candidate.budget,

          candidate.dates.start,

          candidate.dates.end,
        ]
      ),
    ]);
  }

  return key(a) === key(b);
}
