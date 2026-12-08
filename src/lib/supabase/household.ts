
"use client";

import { supabase } from "@/lib/supabase/client";

import {
  HOUSEHOLD_KEY,
  addExpense,
  addItem,
  shares,
  contributions,
  householdBalance,
  suggestedSettlements,
  readHousehold,
  moveOutIds,
  splitModes,
  itemKinds,
  type Household,
  type Expense,
  type Settlement,
  type HouseItem,
  type SplitMode,
  type ItemKind,
  type MoveOutId,
} from "@/lib/householdPlan";

import {
  dateAllowed,
  FIRST_DATE,
  LAST_DATE,
  type CalendarRange,
} from "@/lib/calendarDate";

// ============================================
// 1. BACKEND VERİ MODELLERİ
// ============================================

export type SettlementStatus =
  | "pending"
  | "confirmed"
  | "rejected"
  | "cancelled";

export type SettlementDecision =
  Exclude<SettlementStatus, "pending">;

export type CloudHouseholdMember = {
  id: string;
  name: string;
  active: boolean;
  joinedAt: string;
};

export type CloudExpense = Expense & {
  householdId: string;
  allocations: Record<string, number>;
  paid: Record<string, number>;
  mode: SplitMode;
  createdBy: string;
  voided: boolean;
  revision: number;
  createdAt: string;
  updatedAt: string;
};

export type CloudSettlement = Settlement & {
  householdId: string;
  status: SettlementStatus;
  revision: number;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
};

export type CloudHouseItem = HouseItem & {
  householdId: string;
  createdBy: string;
  archived: boolean;
  revision: number;
  createdAt: string;
  updatedAt: string;
};

export type CloudAcceptance = {
  userId: string;
  rulesRevision: number;
  acceptedAt: string;
  revokedAt: string | null;
};

export type CloudMoveOutTask = {
  userId: string;
  taskId: MoveOutId;
  completed: boolean;
  updatedAt: string;
};

export type CloudHouseholdSummary = {
  id: string;
  groupId: string;
  ownerId: string;
  name: string;
  city: string;
  currency: string;
  dates: CalendarRange;
  rules: string;
  rulesRevision: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CloudHousehold =
  CloudHouseholdSummary & {
    members: CloudHouseholdMember[];
    expenses: CloudExpense[];
    settlements: CloudSettlement[];
    items: CloudHouseItem[];
    acceptances: CloudAcceptance[];
    moveOut: CloudMoveOutTask[];
  };

export type HouseholdHistoryEntry = {
  id: string;
  householdId: string;
  entityType:
    | "household"
    | "expense"
    | "settlement"
    | "item"
    | "acceptance"
    | "move_out";
  entityId: string;
  snapshot: Record<string, unknown>;
  changedBy: string | null;
  createdAt: string;
};

export type HouseholdLegacyArchive = {
  id: string;
  rawData: string;
  createdAt: string;
};

export type HouseholdMigrationResult = {
  archiveId: string;
  backupKey: string;
  expenseCount: number;
  settlementCount: number;
  itemCount: number;
  status: "archived";
};

export type HouseholdWorkspace = {
  household: CloudHousehold;
  model: Household;
  isOwner: boolean;
  isMember: boolean;
  canEdit: boolean;
  balance: ReturnType<typeof householdBalance>;
  suggestedPayments: ReturnType<typeof suggestedSettlements>;
};

// ============================================
// 2. SUPABASE SATIR MODELLERİ
// ============================================

type HouseholdRow = {
  id: string;
  group_id: string;
  owner_id: string;
  name: string;
  city: string;
  currency: string;
  arrival_date: string;
  departure_date: string;
  rules: string;
  rules_revision: number | string;
  archived: boolean;
  created_at: string;
  updated_at: string;
};

type MemberRow = {
  user_id: string;
  display_name: string;
  active: boolean;
  joined_at: string;
};

type ExpenseRow = {
  id: string;
  household_id: string;
  title: string;
  expense_date: string;
  cents: number | string;
  payer_id: string;
  participants: string[];
  allocations: Record<string, number>;
  paid: Record<string, number>;
  mode: SplitMode;
  created_by: string;
  voided: boolean;
  revision: number | string;
  created_at: string;
  updated_at: string;
};

type SettlementRow = {
  id: string;
  household_id: string;
  from_user_id: string;
  to_user_id: string;
  cents: number | string;
  payment_date: string;
  status: SettlementStatus;
  revision: number | string;
  created_at: string;
  updated_at: string;
  confirmed_at: string | null;
};

type ItemRow = {
  id: string;
  household_id: string;
  kind: ItemKind;
  title: string;
  item_date: string | null;
  assignee_id: string | null;
  done: boolean;
  archived: boolean;
  created_by: string;
  revision: number | string;
  created_at: string;
  updated_at: string;
};

type AcceptanceRow = {
  user_id: string;
  rules_revision: number | string;
  accepted_at: string;
  revoked_at: string | null;
};

type MoveOutRow = {
  user_id: string;
  task_id: MoveOutId;
  completed: boolean;
  updated_at: string;
};

type HistoryRow = {
  id: string;
  household_id: string;
  entity_type: HouseholdHistoryEntry["entityType"];
  entity_id: string;
  snapshot: Record<string, unknown>;
  changed_by: string | null;
  created_at: string;
};

type LegacyRow = {
  id: string;
  raw_data: string;
  created_at: string;
};

// ============================================
// 3. SABİTLER
// ============================================

const HOUSEHOLD_COLUMNS =
  "id,group_id,owner_id,name,city,currency,arrival_date,departure_date,rules,rules_revision,archived,created_at,updated_at";

const EXPENSE_COLUMNS =
  "id,household_id,title,expense_date,cents,payer_id,participants,allocations,paid,mode,created_by,voided,revision,created_at,updated_at";

const SETTLEMENT_COLUMNS =
  "id,household_id,from_user_id,to_user_id,cents,payment_date,status,revision,created_at,updated_at,confirmed_at";

const ITEM_COLUMNS =
  "id,household_id,kind,title,item_date,assignee_id,done,archived,created_by,revision,created_at,updated_at";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_CENTS = 10_000_000_000;

const MAX_LEGACY_BYTES = 2_097_152;

const PAGE_SIZE = 100;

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

function requireText(
  value: string,
  maxLength: number,
  label: string
): string {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.trim().length > maxLength
  ) {
    throw new Error(`Invalid ${label}.`);
  }

  return value.trim();
}

function requireInteger(
  value: number | string,
  minimum: number,
  maximum = Number.MAX_SAFE_INTEGER
): number {
  const number = Number(value);

  if (
    !Number.isSafeInteger(number) ||
    number < minimum ||
    number > maximum
  ) {
    throw new Error("Invalid integer amount.");
  }

  return number;
}

function requireCents(
  value: number | string
): number {
  return requireInteger(
    value,
    1,
    MAX_CENTS
  );
}

function requireRevision(
  value: number | string,
  allowZero = false
): number {
  return requireInteger(
    value,
    allowZero ? 0 : 1
  );
}

function requireDate(value: string): string {
  if (
    !dateAllowed(
      value,
      FIRST_DATE,
      LAST_DATE
    )
  ) {
    throw new Error("Invalid date.");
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
      "Database operation could not be verified."
    );
  }

  return row as T;
}

// ============================================
// 6. SUPABASE MODEL DÖNÜŞÜMLERİ
// ============================================

function fromHouseholdRow(
  row: HouseholdRow
): CloudHouseholdSummary {
  return {
    id: row.id,
    groupId: row.group_id,
    ownerId: row.owner_id,
    name: row.name,
    city: row.city,
    currency: row.currency,

    dates: {
      start: row.arrival_date,
      end: row.departure_date,
    },

    rules: row.rules,

    rulesRevision:
      requireRevision(
        row.rules_revision
      ),

    archived: row.archived,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function fromMemberRow(
  row: MemberRow
): CloudHouseholdMember {
  return {
    id: row.user_id,
    name: row.display_name,
    active: row.active,
    joinedAt: row.joined_at,
  };
}

function fromExpenseRow(
  row: ExpenseRow
): CloudExpense {
  return {
    id: row.id,
    householdId: row.household_id,
    title: row.title,
    date: row.expense_date,
    cents: requireCents(row.cents),
    payer: row.payer_id,
    participants: [...row.participants],
    allocations: { ...row.allocations },
    paid: { ...row.paid },
    mode: row.mode,
    createdBy: row.created_by,
    voided: row.voided,
    revision: requireRevision(row.revision),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function fromSettlementRow(
  row: SettlementRow
): CloudSettlement {
  return {
    id: row.id,
    householdId: row.household_id,
    from: row.from_user_id,
    to: row.to_user_id,
    cents: requireCents(row.cents),
    date: row.payment_date,
    status: row.status,
    revision: requireRevision(row.revision),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    confirmedAt: row.confirmed_at,
  };
}

function fromItemRow(
  row: ItemRow
): CloudHouseItem {
  return {
    id: row.id,
    householdId: row.household_id,
    kind: row.kind,
    title: row.title,
    date: row.item_date ?? "",
    assignee: row.assignee_id ?? "",
    done: row.done,
    archived: row.archived,
    createdBy: row.created_by,
    revision: requireRevision(row.revision),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function fromAcceptanceRow(
  row: AcceptanceRow
): CloudAcceptance {
  return {
    userId: row.user_id,
    rulesRevision:
      requireRevision(row.rules_revision),
    acceptedAt: row.accepted_at,
    revokedAt: row.revoked_at,
  };
}

function fromMoveOutRow(
  row: MoveOutRow
): CloudMoveOutTask {
  return {
    userId: row.user_id,
    taskId: row.task_id,
    completed: row.completed,
    updatedAt: row.updated_at,
  };
}

function fromHistoryRow(
  row: HistoryRow
): HouseholdHistoryEntry {
  return {
    id: row.id,
    householdId: row.household_id,
    entityType: row.entity_type,
    entityId: row.entity_id,
    snapshot: row.snapshot,
    changedBy: row.changed_by,
    createdAt: row.created_at,
  };
}

function fromLegacyRow(
  row: LegacyRow
): HouseholdLegacyArchive {
  return {
    id: row.id,
    rawData: row.raw_data,
    createdAt: row.created_at,
  };
}

// ============================================
// 7. SAYFALANMIŞ VERİ OKUMA
// ============================================

// Supabase varsayılan satır sınırı nedeniyle
// eski kayıtların sessizce eksik yüklenmesini
// önlemek için bütün sayfaları okuyoruz.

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
// 8. KULLANICININ EVLERİNİ GETİR
// ============================================

export async function getMyHouseholds(
  expectedUserId?: string
): Promise<CloudHouseholdSummary[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows =
    await readAllPages<HouseholdRow>(
      (from, to) =>
        supabase
          .from("households")
          .select(HOUSEHOLD_COLUMNS)
          .order("updated_at", {
            ascending: false,
          })
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows.map(fromHouseholdRow);
}

// ============================================
// 9. FIND TOGETHER GRUBUNA BAĞLI EVİ BUL
// ============================================

export async function getHouseholdByGroup(
  groupId: string,
  expectedUserId?: string
): Promise<CloudHouseholdSummary | null> {
  const userId =
    await requireUser(expectedUserId);

  const { data, error } =
    await supabase
      .from("households")
      .select(HOUSEHOLD_COLUMNS)
      .eq(
        "group_id",
        requireUuid(groupId)
      )
      .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  await requireUser(userId);

  return data
    ? fromHouseholdRow(
        data as HouseholdRow
      )
    : null;
}

// ============================================
// 10. HOUSEHOLD ÜYELERİ
// ============================================

export async function getHouseholdMembers(
  householdId: string,
  expectedUserId?: string
): Promise<CloudHouseholdMember[]> {
  const userId =
    await requireUser(expectedUserId);

  const id = requireUuid(householdId);

  const rows =
    await readAllPages<MemberRow>(
      (from, to) =>
        supabase
          .from("household_members")
          .select(
            "user_id,display_name,active,joined_at"
          )
          .eq("household_id", id)
          .order("joined_at")
          .order("user_id")
          .range(from, to)
    );

  await requireUser(userId);

  // Geçmiş finansal kayıtlarda kullanılan
  // pasif üyeler de hesaplama için korunur.

  return rows.map(fromMemberRow);
}

// ============================================
// 11. ORTAK GİDERLER
// ============================================

export async function getHouseholdExpenses(
  householdId: string,
  expectedUserId?: string
): Promise<CloudExpense[]> {
  const userId =
    await requireUser(expectedUserId);

  const id = requireUuid(householdId);

  const rows =
    await readAllPages<ExpenseRow>(
      (from, to) =>
        supabase
          .from("household_expenses")
          .select(EXPENSE_COLUMNS)
          .eq("household_id", id)
          .order("expense_date")
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows.map(fromExpenseRow);
}

// ============================================
// 12. BORÇ ÖDEME KAYITLARI
// ============================================

export async function getHouseholdSettlements(
  householdId: string,
  expectedUserId?: string
): Promise<CloudSettlement[]> {
  const userId =
    await requireUser(expectedUserId);

  const id = requireUuid(householdId);

  const rows =
    await readAllPages<SettlementRow>(
      (from, to) =>
        supabase
          .from("household_settlements")
          .select(SETTLEMENT_COLUMNS)
          .eq("household_id", id)
          .order("payment_date")
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows.map(fromSettlementRow);
}

// ============================================
// 13. EV GÖREVLERİ VE ORTAK PANO
// ============================================

export async function getHouseholdItems(
  householdId: string,
  expectedUserId?: string
): Promise<CloudHouseItem[]> {
  const userId =
    await requireUser(expectedUserId);

  const id = requireUuid(householdId);

  const rows =
    await readAllPages<ItemRow>(
      (from, to) =>
        supabase
          .from("household_items")
          .select(ITEM_COLUMNS)
          .eq("household_id", id)
          .order("created_at")
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows.map(fromItemRow);
}

// ============================================
// 14. EV KURALLARI ONAYLARI
// ============================================

export async function getHouseholdAcceptances(
  householdId: string,
  expectedUserId?: string
): Promise<CloudAcceptance[]> {
  const userId =
    await requireUser(expectedUserId);

  const id = requireUuid(householdId);

  const rows =
    await readAllPages<AcceptanceRow>(
      (from, to) =>
        supabase
          .from("household_acceptances")
          .select(
            "user_id,rules_revision,accepted_at,revoked_at"
          )
          .eq("household_id", id)
          .order("rules_revision")
          .order("user_id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows.map(fromAcceptanceRow);
}

// ============================================
// 15. EVDEN AYRILMA GÖREVLERİ
// ============================================

export async function getHouseholdMoveOut(
  householdId: string,
  expectedUserId?: string
): Promise<CloudMoveOutTask[]> {
  const userId =
    await requireUser(expectedUserId);

  const id = requireUuid(householdId);

  const rows =
    await readAllPages<MoveOutRow>(
      (from, to) =>
        supabase
          .from("household_move_out")
          .select(
            "user_id,task_id,completed,updated_at"
          )
          .eq("household_id", id)
          .order("user_id")
          .order("task_id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows.map(fromMoveOutRow);
}

// ============================================
// 16. TAM HOUSEHOLD VERİLERİNİ GETİR
// ============================================

export async function getHousehold(
  householdId: string,
  expectedUserId?: string
): Promise<CloudHousehold> {
  const userId =
    await requireUser(expectedUserId);

  const id = requireUuid(householdId);

  const { data, error } =
    await supabase
      .from("households")
      .select(HOUSEHOLD_COLUMNS)
      .eq("id", id)
      .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error(
      "Household not found or access denied."
    );
  }

  const summary =
    fromHouseholdRow(
      data as HouseholdRow
    );

  const [
    members,
    expenses,
    settlements,
    items,
    acceptances,
    moveOut,
  ] = await Promise.all([
    getHouseholdMembers(id, userId),
    getHouseholdExpenses(id, userId),
    getHouseholdSettlements(id, userId),
    getHouseholdItems(id, userId),
    getHouseholdAcceptances(id, userId),
    getHouseholdMoveOut(id, userId),
  ]);

  if (
    !members.some(
      (member) =>
        member.id === userId &&
        member.active
    )
  ) {
    throw new Error(
      "Household membership required."
    );
  }

  await requireUser(userId);

  return {
    ...summary,
    members,
    expenses,
    settlements,
    items,
    acceptances,
    moveOut,
  };
}

// ============================================
// 17. ORİJİNAL FRONTEND MODELİNE DÖNÜŞTÜR
// ============================================

// Orijinal householdPlan.ts dosyası
// değiştirilmeden kullanılabilir.
//
// İptal edilen giderler bakiyeye katılmaz.
// Bekleyen ödemeler bakiyeye katılmaz.
// Arşivlenen görevler aktif panoda gösterilmez.
// Eski kural onayları yeni sürüme taşınmaz.

export function toHouseholdModel(
  household: CloudHousehold,
  userId: string
): Household {
  return {
    name: household.name,
    city: household.city,
    currency: household.currency,

    dates: {
      ...household.dates,
    },

    members:
      household.members.map(
        (member) => ({
          id: member.id,
          name: member.name,
        })
      ),

    expenses:
      household.expenses
        .filter(
          (expense) => !expense.voided
        )
        .map((expense) => ({
          id: expense.id,
          title: expense.title,
          date: expense.date,
          cents: expense.cents,
          payer: expense.payer,
          participants: [
            ...expense.participants,
          ],
          allocations: {
            ...expense.allocations,
          },
          paid: {
            ...expense.paid,
          },
          mode: expense.mode,
        })),

    settlements:
      household.settlements
        .filter(
          (payment) =>
            payment.status === "confirmed"
        )
        .map((payment) => ({
          id: payment.id,
          from: payment.from,
          to: payment.to,
          cents: payment.cents,
          date: payment.date,
        })),

    items:
      household.items
        .filter(
          (item) => !item.archived
        )
        .map((item) => ({
          id: item.id,
          kind: item.kind,
          title: item.title,
          date: item.date,
          assignee: item.assignee,
          done: item.done,
        })),

    rules: household.rules,

    accepted:
      household.acceptances
        .filter(
          (acceptance) =>
            household.rules.trim() !== "" &&
            acceptance.rulesRevision ===
              household.rulesRevision &&
            acceptance.revokedAt === null
        )
        .map(
          (acceptance) =>
            acceptance.userId
        ),

    moveOut:
      household.moveOut
        .filter(
          (task) =>
            task.userId === userId &&
            task.completed
        )
        .map(
          (task) => task.taskId
        ),
  };
}

// ============================================
// 18. HOUSEHOLD ÇALIŞMA ALANI
// ============================================

export async function getHouseholdWorkspace(
  householdId: string,
  expectedUserId?: string
): Promise<HouseholdWorkspace> {
  const userId =
    await requireUser(expectedUserId);

  const household =
    await getHousehold(
      householdId,
      userId
    );

  const model =
    toHouseholdModel(
      household,
      userId
    );

  const isOwner =
    household.ownerId === userId;

  const isMember =
    household.members.some(
      (member) =>
        member.id === userId &&
        member.active
    );

  const balance =
    householdBalance(model);

  await requireUser(userId);

  return {
    household,
    model,
    isOwner,
    isMember,

    canEdit:
      isMember &&
      !household.archived,

    balance,

    suggestedPayments:
      suggestedSettlements(model),
  };
}

// ============================================
// 19. FIND TOGETHER GRUBUNDAN EV OLUŞTUR
// ============================================

export async function createHousehold(
  groupId: string,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudHousehold> {
  if (!confirmed) {
    throw new Error(
      "Household creation requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const id = requireUuid(groupId);

  const { data, error } =
    await supabase.rpc(
      "rooma_create_household",
      {
        p_group_id: id,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  if (typeof data !== "string") {
    throw new Error(
      "Household creation could not be verified."
    );
  }

  return getHousehold(
    requireUuid(data),
    userId
  );
}

// ============================================
// 20. DÜZENLEME YETKİSİ
// ============================================

async function requireEditableHousehold(
  householdId: string,
  userId: string
): Promise<CloudHousehold> {
  const household =
    await getHousehold(
      householdId,
      userId
    );

  if (household.archived) {
    throw new Error(
      "Archived households are read-only."
    );
  }

  if (
    !household.members.some(
      (member) =>
        member.id === userId &&
        member.active
    )
  ) {
    throw new Error(
      "Household modification denied."
    );
  }

  return household;
}

// ============================================
// 21. ORTAK GİDER DOĞRULAMA
// ============================================

// Mevcut frontend addExpense algoritması
// kullanılır.
//
// Beş farklı paylaşım yöntemi korunur.
// Tutarlar integer olarak saklanır.

function normalizeExpense(
  household: CloudHousehold,
  expense: Expense,
  userId: string,
  currentId?: string
): Expense {
  const model =
    toHouseholdModel(
      household,
      userId
    );

  const mode =
    expense.mode ?? "equal";

  if (!splitModes.includes(mode)) {
    throw new Error(
      "Invalid expense split mode."
    );
  }

  const checked: Expense = {
    id: currentId ?? expense.id,

    title:
      requireText(
        expense.title,
        120,
        "expense title"
      ),

    date:
      requireDate(expense.date),

    cents:
      requireCents(expense.cents),

    payer:
      requireUuid(expense.payer),

    participants:
      expense.participants.map(
        requireUuid
      ),

    allocations:
      shares(expense),

    paid:
      contributions(expense),

    mode,
  };

  const base: Household = {
    ...model,

    expenses:
      model.expenses.filter(
        (item) =>
          item.id !== currentId
      ),
  };

  const next =
    addExpense(base, checked);

  if (!next) {
    throw new Error(
      "Invalid expense, participants or monetary distribution."
    );
  }

  const normalized =
    next.expenses[
      next.expenses.length - 1
    ];

  return normalized;
}

// ============================================
// 22. ORTAK GİDER EKLE VEYA GÜNCELLE
// ============================================

export async function saveHouseholdExpense(
  householdId: string,
  expense: Expense,
  expectedRevision = 0,
  expectedUserId?: string
): Promise<CloudExpense> {
  const userId =
    await requireUser(expectedUserId);

  const household =
    await requireEditableHousehold(
      householdId,
      userId
    );

  const revision =
    requireRevision(
      expectedRevision,
      true
    );

  const current =
    revision === 0
      ? null
      : household.expenses.find(
          (item) =>
            item.id === expense.id
        ) ?? null;

  if (revision > 0) {
    if (
      !current ||
      current.voided
    ) {
      throw new Error(
        "Expense unavailable."
      );
    }

    if (
      current.revision !== revision
    ) {
      throw new Error(
        "Expense changed. Reload before saving."
      );
    }

    if (
      current.createdBy !== userId &&
      household.ownerId !== userId
    ) {
      throw new Error(
        "Expense modification denied."
      );
    }
  }

  const checked =
    normalizeExpense(
      household,
      expense,
      userId,
      current?.id
    );

  // Yeni harcamalarda aktif üyeler kullanılır.
  // Eski harcamaların üye ilişkileri korunur.

  if (!current) {
    const activeIds =
      new Set(
        household.members
          .filter(
            (member) => member.active
          )
          .map(
            (member) => member.id
          )
      );

    if (
      !activeIds.has(checked.payer) ||

      !checked.participants.every(
        (id) => activeIds.has(id)
      ) ||

      !Object.keys(
        contributions(checked)
      ).every(
        (id) => activeIds.has(id)
      )
    ) {
      throw new Error(
        "New expenses require active household members."
      );
    }
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_save_household_expense",
      {
        p_household_id:
          household.id,

        p_expense_id:
          current?.id ?? null,

        p_title:
          checked.title,

        p_expense_date:
          checked.date,

        p_cents:
          checked.cents,

        p_payer_id:
          checked.payer,

        p_participants:
          checked.participants,

        p_allocations:
          shares(checked),

        p_paid:
          contributions(checked),

        p_mode:
          checked.mode ?? "equal",

        p_expected_revision:
          revision,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved =
    fromExpenseRow(
      unwrapRpc<ExpenseRow>(data)
    );

  if (
    saved.householdId !==
      household.id
  ) {
    throw new Error(
      "Unexpected household expense."
    );
  }

  await requireUser(userId);

  return saved;
}

// ============================================
// 23. HARCAMAYI GÜVENLİ KALDIR
// ============================================

// Fiziksel silme yapılmaz.
// SQL tarafında voided=true uygulanır.

export async function voidHouseholdExpense(
  householdId: string,
  expenseId: string,
  expectedRevision: number,
  confirmed: boolean,
  expectedUserId?: string
): Promise<boolean> {
  if (!confirmed) {
    throw new Error(
      "Expense removal requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const household =
    await requireEditableHousehold(
      householdId,
      userId
    );

  const id =
    requireUuid(expenseId);

  const current =
    household.expenses.find(
      (expense) =>
        expense.id === id
    );

  if (!current) {
    throw new Error(
      "Expense unavailable."
    );
  }

  if (current.voided) {
    return true;
  }

  if (
    current.revision !==
      expectedRevision
  ) {
    throw new Error(
      "Expense changed. Reload required."
    );
  }

  if (
    current.createdBy !== userId &&
    household.ownerId !== userId
  ) {
    throw new Error(
      "Expense modification denied."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_void_household_expense",
      {
        p_household_id:
          household.id,

        p_expense_id:
          id,

        p_expected_revision:
          requireRevision(
            expectedRevision
          ),
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  await requireUser(userId);

  return data === true;
}

// ============================================
// 24. BORÇ VE ALACAK HESAPLAMASI
// ============================================

export function calculateHouseholdBalance(
  household: CloudHousehold,
  userId: string
) {
  return householdBalance(
    toHouseholdModel(
      household,
      userId
    )
  );
}

export function getSuggestedHouseholdPayments(
  household: CloudHousehold,
  userId: string
) {
  return suggestedSettlements(
    toHouseholdModel(
      household,
      userId
    )
  );
}

// ============================================
// 25. BEKLEYEN ÖDEMELERİ HESAPLA
// ============================================

// Bekleyen ödeme bakiyeyi değiştirmez.
// Ancak yeni ödeme kaydında kullanılabilir
// borç ve alacak miktarını azaltır.

export function getAvailableSettlementAmount(
  household: CloudHousehold,
  fromUserId: string,
  toUserId: string
): number {
  if (
    fromUserId === toUserId ||

    !household.members.some(
      (member) =>
        member.id === fromUserId &&
        member.active
    ) ||

    !household.members.some(
      (member) =>
        member.id === toUserId &&
        member.active
    )
  ) {
    return 0;
  }

  const { balances } =
    calculateHouseholdBalance(
      household,
      fromUserId
    );

  const from =
    balances.find(
      (item) =>
        item.id === fromUserId
    );

  const to =
    balances.find(
      (item) =>
        item.id === toUserId
    );

  if (!from || !to) {
    return 0;
  }

  const pending =
    household.settlements.filter(
      (payment) =>
        payment.status === "pending"
    );

  const outgoing =
    pending
      .filter(
        (payment) =>
          payment.from === fromUserId
      )
      .reduce(
        (sum, payment) =>
          sum + payment.cents,
        0
      );

  const incoming =
    pending
      .filter(
        (payment) =>
          payment.to === toUserId
      )
      .reduce(
        (sum, payment) =>
          sum + payment.cents,
        0
      );

  return Math.max(
    0,

    Math.min(
      -from.cents - outgoing,
      to.cents - incoming
    )
  );
}

// ============================================
// 26. BORÇ ÖDEME BİLDİRİMİ OLUŞTUR
// ============================================

// Para transferi yapmaz.
//
// Ödeyen kişi aktif Supabase hesabıdır.
// Başkasının adına ödeme oluşturulmaz.

export async function createHouseholdSettlement(
  householdId: string,
  toUserId: string,
  cents: number,
  date: string,
  expectedUserId?: string
): Promise<CloudSettlement> {
  const userId =
    await requireUser(expectedUserId);

  const household =
    await requireEditableHousehold(
      householdId,
      userId
    );

  const recipient =
    requireUuid(toUserId);

  const amount =
    requireCents(cents);

  const available =
    getAvailableSettlementAmount(
      household,
      userId,
      recipient
    );

  if (amount > available) {
    throw new Error(
      "Payment exceeds the available debt or receivable."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_create_household_settlement",
      {
        p_household_id:
          household.id,

        p_to_user_id:
          recipient,

        p_cents:
          amount,

        p_payment_date:
          requireDate(date),
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const payment =
    fromSettlementRow(
      unwrapRpc<SettlementRow>(data)
    );

  if (
    payment.householdId !==
      household.id ||

    payment.from !== userId ||

    payment.to !== recipient
  ) {
    throw new Error(
      "Payment result could not be verified."
    );
  }

  await requireUser(userId);

  return payment;
}

// ============================================
// 27. ÖDEMEYİ ONAYLA / REDDET / İPTAL ET
// ============================================

export async function resolveHouseholdSettlement(
  householdId: string,
  settlementId: string,
  decision: SettlementDecision,
  expectedRevision: number,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudSettlement> {
  if (!confirmed) {
    throw new Error(
      "Payment decision requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const household =
    await requireEditableHousehold(
      householdId,
      userId
    );

  const payment =
    household.settlements.find(
      (item) =>
        item.id ===
          requireUuid(settlementId)
    );

  if (
    !payment ||
    payment.status !== "pending"
  ) {
    throw new Error(
      "Pending payment unavailable."
    );
  }

  if (
    payment.revision !==
      expectedRevision
  ) {
    throw new Error(
      "Payment changed. Reload required."
    );
  }

  if (decision === "cancelled") {
    if (payment.from !== userId) {
      throw new Error(
        "Only the sender can cancel the payment."
      );
    }
  } else if (
    decision === "confirmed" ||
    decision === "rejected"
  ) {
    if (payment.to !== userId) {
      throw new Error(
        "Only the recipient can resolve this payment."
      );
    }
  } else {
    throw new Error(
      "Invalid payment decision."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_resolve_household_settlement",
      {
        p_household_id:
          household.id,

        p_settlement_id:
          payment.id,

        p_decision:
          decision,

        p_expected_revision:
          requireRevision(
            expectedRevision
          ),
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const updated =
    fromSettlementRow(
      unwrapRpc<SettlementRow>(data)
    );

  if (
    updated.id !== payment.id ||

    updated.householdId !==
      household.id ||

    updated.status !== decision
  ) {
    throw new Error(
      "Payment decision could not be verified."
    );
  }

  await requireUser(userId);

  return updated;
}

// ============================================
// 28. EV GÖREVİ VE PANO KAYDI
// ============================================

export async function saveHouseholdItem(
  householdId: string,
  item: HouseItem,
  expectedRevision = 0,
  archived = false,
  expectedUserId?: string
): Promise<CloudHouseItem> {
  const userId =
    await requireUser(expectedUserId);

  const household =
    await requireEditableHousehold(
      householdId,
      userId
    );

  const revision =
    requireRevision(
      expectedRevision,
      true
    );

  const current =
    revision === 0
      ? null
      : household.items.find(
          (entry) =>
            entry.id === item.id
        ) ?? null;

  if (revision > 0) {
    if (!current) {
      throw new Error(
        "Household item unavailable."
      );
    }

    if (
      current.revision !== revision
    ) {
      throw new Error(
        "Household item changed. Reload required."
      );
    }
  }

  if (
    !itemKinds.includes(item.kind)
  ) {
    throw new Error(
      "Invalid household item kind."
    );
  }

  if (
    typeof item.done !== "boolean"
  ) {
    throw new Error(
      "Invalid completion status."
    );
  }

  const checked: HouseItem = {
    id: current?.id ?? item.id,

    kind: item.kind,

    title:
      requireText(
        item.title,
        160,
        "item title"
      ),

    date:
      item.date
        ? requireDate(item.date)
        : "",

    assignee:
      item.assignee
        ? requireUuid(item.assignee)
        : "",

    done: item.done,
  };

  const model =
    toHouseholdModel(
      household,
      userId
    );

  const base: Household = {
    ...model,

    items:
      model.items.filter(
        (entry) =>
          entry.id !== current?.id
      ),
  };

  // Arşivleme sırasında aktif kayıt
  // kapasitesini gereksiz yere kontrol etme.

  if (
    !archived &&
    !addItem(base, checked)
  ) {
    throw new Error(
      "Invalid household item or active item limit reached."
    );
  }

  if (
    checked.assignee &&

    !household.members.some(
      (member) =>
        member.id ===
          checked.assignee &&

        member.active
    )
  ) {
    throw new Error(
      "Selected assignee is unavailable."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_save_household_item",
      {
        p_household_id:
          household.id,

        p_item_id:
          current?.id ?? null,

        p_kind:
          checked.kind,

        p_title:
          checked.title,

        p_item_date:
          checked.date || null,

        p_assignee_id:
          checked.assignee || null,

        p_done:
          checked.done,

        p_archived:
          archived,

        p_expected_revision:
          revision,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const saved =
    fromItemRow(
      unwrapRpc<ItemRow>(data)
    );

  if (
    saved.householdId !==
      household.id
  ) {
    throw new Error(
      "Unexpected household item."
    );
  }

  await requireUser(userId);

  return saved;
}

// ============================================
// 29. GÖREV TAMAMLANMA DURUMU
// ============================================

export async function setHouseholdItemDone(
  householdId: string,
  itemId: string,
  done: boolean,
  expectedRevision: number,
  expectedUserId?: string
): Promise<CloudHouseItem> {
  const userId =
    await requireUser(expectedUserId);

  const household =
    await requireEditableHousehold(
      householdId,
      userId
    );

  const item =
    household.items.find(
      (entry) =>
        entry.id ===
          requireUuid(itemId)
    );

  if (
    !item ||
    item.archived
  ) {
    throw new Error(
      "Active household item unavailable."
    );
  }

  if (
    item.revision !== expectedRevision
  ) {
    throw new Error(
      "Household item changed."
    );
  }

  if (
    household.ownerId !== userId &&

    item.createdBy !== userId &&

    item.assignee !== userId
  ) {
    throw new Error(
      "Task modification denied."
    );
  }

  return saveHouseholdItem(
    household.id,

    {
      ...item,
      done,
    },

    expectedRevision,
    false,
    userId
  );
}

// ============================================
// 30. GÖREVİ ARŞİVLE VEYA GERİ AÇ
// ============================================

export async function setHouseholdItemArchived(
  householdId: string,
  itemId: string,
  archived: boolean,
  expectedRevision: number,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudHouseItem> {
  if (!confirmed) {
    throw new Error(
      "Item archive requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const household =
    await requireEditableHousehold(
      householdId,
      userId
    );

  const item =
    household.items.find(
      (entry) =>
        entry.id ===
          requireUuid(itemId)
    );

  if (!item) {
    throw new Error(
      "Household item unavailable."
    );
  }

  if (
    household.ownerId !== userId &&
    item.createdBy !== userId
  ) {
    throw new Error(
      "Item archive access denied."
    );
  }

  if (
    item.revision !== expectedRevision
  ) {
    throw new Error(
      "Household item changed."
    );
  }

  return saveHouseholdItem(
    household.id,
    item,
    expectedRevision,
    archived,
    userId
  );
}

// ============================================
// 31. EV KURALLARINI KAYDET
// ============================================

export async function saveHouseholdRules(
  householdId: string,
  rules: string,
  expectedRulesRevision: number,
  expectedUserId?: string
): Promise<CloudHouseholdSummary> {
  const userId =
    await requireUser(expectedUserId);

  const household =
    await requireEditableHousehold(
      householdId,
      userId
    );

  if (
    household.ownerId !== userId
  ) {
    throw new Error(
      "Only the household owner can edit rules."
    );
  }

  if (
    typeof rules !== "string" ||
    rules.length > 2000
  ) {
    throw new Error(
      "Household rules cannot exceed 2000 characters."
    );
  }

  if (
    household.rulesRevision !==
      expectedRulesRevision
  ) {
    throw new Error(
      "Household rules changed. Reload required."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_save_household_rules",
      {
        p_household_id:
          household.id,

        p_rules:
          rules.trim(),

        p_expected_revision:
          requireRevision(
            expectedRulesRevision
          ),
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  const updated =
    fromHouseholdRow(
      unwrapRpc<HouseholdRow>(data)
    );

  if (updated.id !== household.id) {
    throw new Error(
      "Unexpected household."
    );
  }

  await requireUser(userId);

  return updated;
}

// ============================================
// 32. KENDİ EV KURALI ONAYINI VER
// ============================================

export async function acceptHouseholdRules(
  householdId: string,
  rulesRevision: number,
  accepted: boolean,
  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(expectedUserId);

  const household =
    await requireEditableHousehold(
      householdId,
      userId
    );

  if (
    !household.rules.trim()
  ) {
    throw new Error(
      "No household rules available."
    );
  }

  if (
    household.rulesRevision !==
      rulesRevision
  ) {
    throw new Error(
      "Rules changed. Review the current version."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_accept_household_rules",
      {
        p_household_id:
          household.id,

        p_rules_revision:
          requireRevision(
            rulesRevision
          ),

        p_accepted:
          accepted,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  await requireUser(userId);

  return data === true;
}

// ============================================
// 33. KENDİ EVDEN AYRILMA GÖREVLERİNİ YÖNET
// ============================================

export async function setHouseholdMoveOutTask(
  householdId: string,
  taskId: MoveOutId,
  completed: boolean,
  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(expectedUserId);

  const household =
    await requireEditableHousehold(
      householdId,
      userId
    );

  if (!moveOutIds.includes(taskId)) {
    throw new Error(
      "Invalid move-out task."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_set_household_move_out",
      {
        p_household_id:
          household.id,

        p_task_id:
          taskId,

        p_completed:
          completed,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  await requireUser(userId);

  return data === true;
}

// ============================================
// 34. HOUSEHOLD ARŞİVLE / YENİDEN AÇ
// ============================================

export async function archiveHousehold(
  householdId: string,
  archived: boolean,
  confirmed: boolean,
  expectedUserId?: string
): Promise<CloudHousehold> {
  if (!confirmed) {
    throw new Error(
      "Household archive requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const household =
    await getHousehold(
      householdId,
      userId
    );

  if (
    household.ownerId !== userId
  ) {
    throw new Error(
      "Household archive access denied."
    );
  }

  if (
    archived &&
    household.settlements.some(
      (payment) =>
        payment.status === "pending"
    )
  ) {
    throw new Error(
      "Resolve pending payments before archiving."
    );
  }

  await requireUser(userId);

  const { data, error } =
    await supabase.rpc(
      "rooma_archive_household",
      {
        p_household_id:
          household.id,

        p_archived:
          archived,
      }
    );

  if (error) {
    throw new Error(error.message);
  }

  if (data !== true) {
    throw new Error(
      "Household status could not be changed."
    );
  }

  return getHousehold(
    household.id,
    userId
  );
}

// ============================================
// 35. DEĞİŞİKLİK GEÇMİŞİNİ GETİR
// ============================================

export async function getHouseholdHistory(
  householdId: string,
  expectedUserId?: string
): Promise<HouseholdHistoryEntry[]> {
  const userId =
    await requireUser(expectedUserId);

  const id =
    requireUuid(householdId);

  const rows =
    await readAllPages<HistoryRow>(
      (from, to) =>
        supabase
          .from("household_history")
          .select(
            "id,household_id,entity_type,entity_id,snapshot,changed_by,created_at"
          )
          .eq("household_id", id)
          .order("created_at", {
            ascending: false,
          })
          .order("id")
          .range(from, to)
    );

  await requireUser(userId);

  return rows.map(fromHistoryRow);
}

// ============================================
// 36. ESKİ YEREL HOUSEHOLD VERİLERİ
// ============================================

export function getLegacyHouseholdRaw():
  string | null {
  if (
    typeof window === "undefined"
  ) {
    return null;
  }

  return window.localStorage.getItem(
    HOUSEHOLD_KEY
  );
}

export function getLegacyHousehold():
  Household | null {
  const raw =
    getLegacyHouseholdRaw();

  return raw
    ? readHousehold(raw)
    : null;
}

// ============================================
// 37. ORİJİNAL YEREL VERİYİ YEDEKLE
// ============================================

function preserveLegacyHousehold(
  raw: string,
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
    `${HOUSEHOLD_KEY}:backup:${userId}:${Date.now()}:${crypto.randomUUID()}`;

  window.localStorage.setItem(
    backupKey,
    raw
  );

  if (
    window.localStorage.getItem(
      backupKey
    ) !== raw
  ) {
    throw new Error(
      "Local household backup could not be verified."
    );
  }

  return backupKey;
}

// ============================================
// 38. ESKİ HOUSEHOLD ARŞİVLERİNİ GETİR
// ============================================

export async function getLegacyHouseholdArchives(
  expectedUserId?: string
): Promise<HouseholdLegacyArchive[]> {
  const userId =
    await requireUser(expectedUserId);

  const rows =
    await readAllPages<LegacyRow>(
      (from, to) =>
        supabase
          .from("household_legacy")
          .select(
            "id,raw_data,created_at"
          )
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
// 39. MİGRASYON DURUMU
// ============================================

function migrationKey(
  userId: string
): string {
  return (
    `${HOUSEHOLD_KEY}:migrated:${userId}`
  );
}

export function hasMigratedHousehold(
  userId: string
): boolean {
  if (
    typeof window === "undefined" ||
    !userId
  ) {
    return false;
  }

  try {
    const raw =
      getLegacyHouseholdRaw();

    if (!raw) {
      return false;
    }

    const marker =
      window.localStorage.getItem(
        migrationKey(userId)
      );

    if (!marker) {
      return false;
    }

    const parsed =
      JSON.parse(marker);

    if (
      parsed.version !== 1 ||

      typeof parsed.archiveId !==
        "string" ||

      typeof parsed.backupKey !==
        "string"
    ) {
      return false;
    }

    return (
      window.localStorage.getItem(
        parsed.backupKey
      ) === raw
    );
  } catch {
    return false;
  }
}

export function householdMigrationAvailable(
  userId: string
): boolean {
  try {
    return (
      Boolean(userId) &&

      Boolean(
        getLegacyHouseholdRaw()
      ) &&

      !hasMigratedHousehold(
        userId
      )
    );
  } catch {
    return false;
  }
}

// ============================================
// 40. ESKİ HOUSEHOLD VERİLERİNİ ARŞİVLE
// ============================================

// Önemli:
//
// Eski finansal kayıtları otomatik olarak
// gerçek kullanıcılara borç şeklinde yazma.
//
// Ham JSON metnini eksiksiz koru.
//
// Geçersiz veya eski formatta alanlar olsa
// bile bunları sessizce kaldırma.

export async function migrateLegacyHousehold(
  confirmed: boolean,
  expectedUserId: string
): Promise<HouseholdMigrationResult> {
  if (!confirmed) {
    throw new Error(
      "Legacy household import requires confirmation."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const raw =
    getLegacyHouseholdRaw();

  if (!raw) {
    throw new Error(
      "No legacy household data was found."
    );
  }

  // Önce yerel yedek oluştur.

  const backupKey =
    preserveLegacyHousehold(
      raw,
      userId
    );

  const bytes =
    new TextEncoder()
      .encode(raw)
      .length;

  if (
    bytes < 1 ||
    bytes > MAX_LEGACY_BYTES
  ) {
    throw new Error(
      "Legacy household exceeds the archive size limit. Original browser data has been retained."
    );
  }

  const archives =
    await getLegacyHouseholdArchives(
      userId
    );

  let archive =
    archives.find(
      (item) =>
        item.rawData === raw
    );

  // Aynı ham veri daha önce arşivlendiyse
  // yeni kayıt oluşturmadan mevcut arşivi kullan.

  if (!archive) {
    await requireUser(userId);

    const { data, error } =
      await supabase
        .from("household_legacy")
        .insert({
          user_id: userId,
          raw_data: raw,
        })
        .select(
          "id,raw_data,created_at"
        )
        .single();

    if (error) {
      throw new Error(error.message);
    }

    if (
      !data ||
      data.raw_data !== raw
    ) {
      throw new Error(
        "Legacy household archive could not be verified."
      );
    }

    archive =
      fromLegacyRow(
        data as LegacyRow
      );
  }

  // Supabase hesabının arşive erişebildiğini
  // yeniden doğrula.

  const { data, error } =
    await supabase
      .from("household_legacy")
      .select(
        "id,raw_data,created_at"
      )
      .eq("id", archive.id)
      .eq("user_id", userId)
      .single();

  if (
    error ||
    !data ||
    data.raw_data !== raw
  ) {
    throw new Error(
      "Household archive verification failed."
    );
  }

  await requireUser(userId);

  // Yerel migrasyon işareti ancak başarılı
  // veritabanı doğrulamasından sonra oluşturulur.

  window.localStorage.setItem(
    migrationKey(userId),

    JSON.stringify({
      version: 1,

      archiveId:
        archive.id,

      backupKey,

      completedAt:
        new Date().toISOString(),
    })
  );

  // Bu sayaçlar yalnızca arşiv önizlemesi
  // içindir. Finansal kayıt oluşturmaz.

  let expenseCount = 0;
  let settlementCount = 0;
  let itemCount = 0;

  try {
    const parsed =
      JSON.parse(raw);

    expenseCount =
      Array.isArray(parsed?.expenses)
        ? parsed.expenses.length
        : 0;

    settlementCount =
      Array.isArray(parsed?.settlements)
        ? parsed.settlements.length
        : 0;

    itemCount =
      Array.isArray(parsed?.items)
        ? parsed.items.length
        : 0;
  } catch {
    // Ham veri arşivde eksiksiz korunur.
  }

  // HOUSEHOLD_KEY hiçbir şekilde silinmez.

  return {
    archiveId:
      archive.id,

    backupKey,

    expenseCount,

    settlementCount,

    itemCount,

    status: "archived",
  };
}

// ============================================
// 41. ESKİ ARŞİVİ ÖNİZLE
// ============================================

export async function previewLegacyHousehold(
  archiveId: string,
  expectedUserId?: string
): Promise<{
  archive: HouseholdLegacyArchive;
  household: Household | null;
}> {
  const userId =
    await requireUser(expectedUserId);

  const { data, error } =
    await supabase
      .from("household_legacy")
      .select(
        "id,raw_data,created_at"
      )
      .eq(
        "id",
        requireUuid(archiveId)
      )
      .eq("user_id", userId)
      .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error(
      "Legacy household archive not found."
    );
  }

  const archive =
    fromLegacyRow(
      data as LegacyRow
    );

  await requireUser(userId);

  return {
    archive,

    household:
      readHousehold(
        archive.rawData
      ),
  };
}

// ============================================
// 42. HOUSEHOLD FİNANSAL KAYITLARINI
// DIŞA AKTARMA MODELİ
// ============================================

export function createHouseholdExport(
  household: CloudHousehold
): string {
  return JSON.stringify(
    {
      version: 1,

      exportedAt:
        new Date().toISOString(),

      household: {
        ...household,
      },
    },

    null,

    2
  );
}

// ============================================
// 43. ÖDEME DURUMU YARDIMCI FONKSİYONLARI
// ============================================

export function getPendingHouseholdPayments(
  household: CloudHousehold,
  userId: string
) {
  const pending =
    household.settlements.filter(
      (payment) =>
        payment.status === "pending"
    );

  return {
    incoming:
      pending.filter(
        (payment) =>
          payment.to === userId
      ),

    outgoing:
      pending.filter(
        (payment) =>
          payment.from === userId
      ),

    all: pending,
  };
}

export function canModifyHouseholdExpense(
  household: CloudHousehold,
  expense: CloudExpense,
  userId: string
): boolean {
  return (
    !household.archived &&

    !expense.voided &&

    household.members.some(
      (member) =>
        member.id === userId &&
        member.active
    ) &&

    (
      household.ownerId === userId ||
      expense.createdBy === userId
    ) &&

    !household.settlements.some(
      (payment) =>
        payment.status === "pending" ||
        payment.status === "confirmed"
    )
  );
}

export function canResolveHouseholdPayment(
  household: CloudHousehold,
  payment: CloudSettlement,
  userId: string
): boolean {
  return (
    !household.archived &&

    payment.status === "pending" &&

    payment.to === userId &&

    household.members.some(
      (member) =>
        member.id === userId &&
        member.active
    )
  );
}

export function canCancelHouseholdPayment(
  household: CloudHousehold,
  payment: CloudSettlement,
  userId: string
): boolean {
  return (
    !household.archived &&

    payment.status === "pending" &&

    payment.from === userId &&

    household.members.some(
      (member) =>
        member.id === userId &&
        member.active
    )
  );
}
