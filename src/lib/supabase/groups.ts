
"use client";

import { supabase } from "@/lib/supabase/client";

import {
  GROUP_KEY,
  readGroup,
  validGroup,
  type GroupPlan,
} from "@/lib/groupPlan";

import {
  favoriteRoomDatabaseId,
  favoriteRoomDisplayId,
} from "@/lib/useFavorites";

import {
  FIRST_DATE,
  LAST_DATE,
  rangeAllowed,
  type CalendarRange,
} from "@/lib/calendarDate";

import {
  exchangeCurrencies,
} from "@/lib/exchangePlan";

// ============================================
// 1. BACKEND VERİ MODELLERİ
// ============================================

export type GroupRoomId = string | number;

export type GroupVoteChoice = "yes" | "no";

export type CloudGroupMember = {
  id: string;

  name: string;

  budget: number;

  joinedAt: string;
};

export type CloudGroupVote = {
  memberId: string;

  roomId: GroupRoomId;

  choice: GroupVoteChoice;

  updatedAt: string;
};

export type CloudGroupNote = {
  id: string;

  memberId: string | null;

  text: string;

  at: string;
};

export type CloudGroupRoom = {
  id: GroupRoomId;

  databaseId: string;

  addedBy: string | null;

  active: boolean;

  createdAt: string;
};

export type CloudGroupSettings = {
  name: string;

  city: string;

  currency: string;

  dates: CalendarRange;

  capacity: number;

  monthlyCost: number | null;
};

export type CloudGroupSummary =
  CloudGroupSettings & {
    id: string;

    ownerId: string;

    archived: boolean;

    createdAt: string;

    updatedAt: string;
  };

export type CloudHousingGroup =
  CloudGroupSummary & {
    members: CloudGroupMember[];

    rooms: CloudGroupRoom[];

    shortlist: GroupRoomId[];

    votes: CloudGroupVote[];

    notes: CloudGroupNote[];
  };

export type CloudGroupInvite = {
  id: string;

  groupId: string;

  token: string;

  expiresAt: string;

  usedBy: string | null;

  usedAt: string | null;

  revokedAt: string | null;

  createdAt: string;
};

export type GroupLegacyArchive = {
  id: string;

  rawData: string;

  importedGroupId: string | null;

  createdAt: string;
};

export type GroupMigrationResult = {
  archiveId: string;

  groupId: string | null;

  backupKey: string;

  skippedRooms: number[];

  status:
    | "archived"
    | "imported";
};

// ============================================
// 2. SUPABASE SATIR MODELLERİ
// ============================================

type GroupRow = {
  id: string;

  owner_id: string;

  name: string;

  city: string;

  currency: string;

  arrival_date: string;

  departure_date: string;

  capacity: number;

  monthly_cost: number | string | null;

  archived: boolean;

  created_at: string;

  updated_at: string;
};

type MemberRow = {
  user_id: string;

  display_name: string;

  budget: number | string;

  joined_at: string;
};

type RoomRow = {
  room_id: string;

  added_by: string | null;

  active: boolean;

  created_at: string;
};

type VoteRow = {
  user_id: string;

  room_id: string;

  choice: GroupVoteChoice;

  updated_at: string;
};

type NoteRow = {
  id: string;

  sender_id: string | null;

  body: string;

  created_at: string;
};

type InviteRow = {
  id: string;

  group_id: string;

  token: string;

  expires_at: string;

  used_by: string | null;

  used_at: string | null;

  revoked_at: string | null;

  created_at: string;
};

type LegacyRow = {
  id: string;

  raw_data: string;

  imported_group_id: string | null;

  created_at: string;
};

const GROUP_COLUMNS =
  "id,owner_id,name,city,currency,arrival_date,departure_date,capacity,monthly_cost,archived,created_at,updated_at";

const INVITE_COLUMNS =
  "id,group_id,token,expires_at,used_by,used_at,revoked_at,created_at";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_AMOUNT = 100_000_000;

const MAX_LEGACY_BYTES = 2_097_152;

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
// 4. VERİ DOĞRULAMA
// ============================================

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
  value: string,

  maxLength: number,

  label: string
): string {
  if (
    typeof value !== "string"
  ) {
    throw new Error(
      `Invalid ${label}.`
    );
  }

  const text =
    value.trim();

  if (
    !text ||

    text.length > maxLength
  ) {
    throw new Error(
      `Invalid ${label}.`
    );
  }

  return text;
}

function requireAmount(
  value: number
): number {
  if (
    !Number.isFinite(value) ||

    value < 0 ||

    value > MAX_AMOUNT ||

    Math.abs(
      value * 100 -
        Math.round(value * 100)
    ) > 0.0001
  ) {
    throw new Error(
      "Invalid monetary amount."
    );
  }

  return (
    Math.round(value * 100) / 100
  );
}

export function validateCloudGroupSettings(
  settings: CloudGroupSettings
): CloudGroupSettings {
  const name =
    requireText(
      settings.name,
      80,
      "group name"
    );

  const city =
    requireText(
      settings.city,
      120,
      "city"
    );

  if (
    !exchangeCurrencies.some(
      (currency) =>
        currency === settings.currency
    )
  ) {
    throw new Error(
      "Invalid currency."
    );
  }

  if (
    !Number.isInteger(
      settings.capacity
    ) ||

    settings.capacity < 2 ||

    settings.capacity > 8
  ) {
    throw new Error(
      "Group capacity must be between 2 and 8."
    );
  }

  if (
    !rangeAllowed(
      settings.dates,

      FIRST_DATE,

      LAST_DATE,

      [],

      false
    )
  ) {
    throw new Error(
      "Invalid accommodation dates."
    );
  }

  return {
    name,

    city,

    currency:
      settings.currency,

    dates: {
      ...settings.dates,
    },

    capacity:
      settings.capacity,

    monthlyCost:
      settings.monthlyCost === null

        ? null

        : requireAmount(
            settings.monthlyCost
          ),
  };
}

function requireRoomId(
  roomId: GroupRoomId
): string {
  const databaseId =
    favoriteRoomDatabaseId(
      roomId
    );

  if (!databaseId) {
    throw new Error(
      "This listing has no database mapping."
    );
  }

  return databaseId;
}

// ============================================
// 5. SUPABASE VERİLERİNİ FRONTEND MODELİNE ÇEVİR
// ============================================

function fromGroupRow(
  row: GroupRow
): CloudGroupSummary {
  return {
    id: row.id,

    ownerId:
      row.owner_id,

    name:
      row.name,

    city:
      row.city,

    currency:
      row.currency,

    dates: {
      start:
        row.arrival_date,

      end:
        row.departure_date,
    },

    capacity:
      row.capacity,

    monthlyCost:
      row.monthly_cost === null

        ? null

        : Number(
            row.monthly_cost
          ),

    archived:
      row.archived,

    createdAt:
      row.created_at,

    updatedAt:
      row.updated_at,
  };
}

function fromMemberRow(
  row: MemberRow
): CloudGroupMember {
  return {
    id:
      row.user_id,

    name:
      row.display_name,

    budget:
      Number(row.budget),

    joinedAt:
      row.joined_at,
  };
}

function fromRoomRow(
  row: RoomRow
): CloudGroupRoom {
  return {
    id:
      favoriteRoomDisplayId(
        row.room_id
      ),

    databaseId:
      row.room_id,

    addedBy:
      row.added_by,

    active:
      row.active,

    createdAt:
      row.created_at,
  };
}

function fromVoteRow(
  row: VoteRow
): CloudGroupVote {
  return {
    memberId:
      row.user_id,

    roomId:
      favoriteRoomDisplayId(
        row.room_id
      ),

    choice:
      row.choice,

    updatedAt:
      row.updated_at,
  };
}

function fromNoteRow(
  row: NoteRow
): CloudGroupNote {
  return {
    id:
      row.id,

    memberId:
      row.sender_id,

    text:
      row.body,

    at:
      row.created_at,
  };
}

function fromInviteRow(
  row: InviteRow
): CloudGroupInvite {
  return {
    id:
      row.id,

    groupId:
      row.group_id,

    token:
      row.token,

    expiresAt:
      row.expires_at,

    usedBy:
      row.used_by,

    usedAt:
      row.used_at,

    revokedAt:
      row.revoked_at,

    createdAt:
      row.created_at,
  };
}

function fromLegacyRow(
  row: LegacyRow
): GroupLegacyArchive {
  return {
    id:
      row.id,

    rawData:
      row.raw_data,

    importedGroupId:
      row.imported_group_id,

    createdAt:
      row.created_at,
  };
}

// ============================================
// 6. KULLANICININ GRUPLARINI GETİR
// ============================================

export async function getMyHousingGroups(
  expectedUserId?: string
): Promise<CloudGroupSummary[]> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const groups: CloudGroupSummary[] =
    [];

  const pageSize = 100;

  let offset = 0;

  // RLS sayesinde kullanıcı yalnızca
  // üyesi veya sahibi olduğu grupları görür.

  while (true) {
    const {
      data,
      error,
    } = await supabase
      .from("housing_groups")
      .select(GROUP_COLUMNS)
      .order("updated_at", {
        ascending: false,
      })
      .order("id", {
        ascending: false,
      })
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
      (data ?? []) as GroupRow[];

    groups.push(
      ...rows.map(
        fromGroupRow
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

  return groups;
}

// ============================================
// 7. GRUP MESAJLARINI GETİR
// ============================================

export async function getHousingGroupNotes(
  groupId: string,

  expectedUserId?: string
): Promise<CloudGroupNote[]> {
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
    .from("housing_group_notes")
    .select(
      "id,sender_id,body,created_at"
    )
    .eq("group_id", id)
    .order("created_at", {
      ascending: false,
    })
    .order("id", {
      ascending: false,
    })
    .limit(100);

  if (error) {
    throw new Error(
      error.message
    );
  }

  await requireUser(userId);

  return (
    (data ?? []) as NoteRow[]
  )
    .map(fromNoteRow)
    .reverse();
}

// ============================================
// 8. TAM GRUP VERİLERİNİ GETİR
// ============================================

export async function getHousingGroup(
  groupId: string,

  expectedUserId?: string
): Promise<CloudHousingGroup> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const id =
    requireUuid(groupId);

  const {
    data: group,
    error: groupError,
  } = await supabase
    .from("housing_groups")
    .select(GROUP_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (groupError) {
    throw new Error(
      groupError.message
    );
  }

  if (!group) {
    throw new Error(
      "Group not found or access denied."
    );
  }

  const [
    membersResult,

    roomsResult,

    votesResult,

    notes,
  ] = await Promise.all([
    supabase
      .from("housing_group_members")
      .select(
        "user_id,display_name,budget,joined_at"
      )
      .eq("group_id", id)
      .order("joined_at", {
        ascending: true,
      })
      .order("user_id"),

    supabase
      .from("housing_group_rooms")
      .select(
        "room_id,added_by,active,created_at"
      )
      .eq("group_id", id)
      .eq("active", true)
      .order("created_at", {
        ascending: true,
      })
      .order("room_id"),

    supabase
      .from("housing_group_votes")
      .select(
        "user_id,room_id,choice,updated_at,housing_group_rooms!inner(active)"
      )
      .eq("group_id", id)
      .eq(
        "housing_group_rooms.active",

        true
      ),

    getHousingGroupNotes(
      id,

      userId
    ),
  ]);

  if (membersResult.error) {
    throw new Error(
      membersResult.error.message
    );
  }

  if (roomsResult.error) {
    throw new Error(
      roomsResult.error.message
    );
  }

  if (votesResult.error) {
    throw new Error(
      votesResult.error.message
    );
  }

  const members = (
    (membersResult.data ?? []) as MemberRow[]
  ).map(fromMemberRow);

  const rooms = (
    (roomsResult.data ?? []) as RoomRow[]
  ).map(fromRoomRow);

  const activeRoomIds =
    new Set(
      rooms.map(
        (room) =>
          room.databaseId
      )
    );

  const votes = (
    (votesResult.data ?? []) as VoteRow[]
  )
    .filter(
      (vote) =>
        activeRoomIds.has(
          vote.room_id
        )
    )
    .map(fromVoteRow);

  await requireUser(userId);

  return {
    ...fromGroupRow(
      group as GroupRow
    ),

    members,

    rooms,

    shortlist:
      rooms.map(
        (room) => room.id
      ),

    votes,

    notes,
  };
}

// ============================================
// 9. YENİ GRUP OLUŞTUR
// ============================================

export async function createHousingGroup(
  settings: CloudGroupSettings,

  displayName: string,

  budget = 0,

  expectedUserId?: string
): Promise<CloudHousingGroup> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const checked =
    validateCloudGroupSettings(
      settings
    );

  const name =
    requireText(
      displayName,
      60,
      "member name"
    );

  const memberBudget =
    requireAmount(budget);

  // Grup ve ilk üyelik kaydı
  // veritabanında atomik oluşturulur.

  const {
    data,
    error,
  } = await supabase.rpc(
    "rooma_create_housing_group",
    {
      p_name:
        checked.name,

      p_city:
        checked.city,

      p_currency:
        checked.currency,

      p_arrival_date:
        checked.dates.start,

      p_departure_date:
        checked.dates.end,

      p_capacity:
        checked.capacity,

      p_display_name:
        name,

      p_budget:
        memberBudget,

      p_monthly_cost:
        checked.monthlyCost,
    }
  );

  if (error) {
    throw new Error(
      error.message
    );
  }

  if (
    typeof data !== "string"
  ) {
    throw new Error(
      "Group creation could not be verified."
    );
  }

  return getHousingGroup(
    data,

    userId
  );
}

// ============================================
// 10. GRUP AYARLARINI GÜNCELLE
// ============================================

export async function updateHousingGroup(
  groupId: string,

  settings: CloudGroupSettings,

  expectedUpdatedAt: string,

  expectedUserId?: string
): Promise<CloudHousingGroup> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const id =
    requireUuid(groupId);

  const checked =
    validateCloudGroupSettings(
      settings
    );

  const current =
    await getHousingGroup(
      id,

      userId
    );

  if (
    current.ownerId !== userId
  ) {
    throw new Error(
      "Only the group owner can edit group settings."
    );
  }

  if (current.archived) {
    throw new Error(
      "Archived groups cannot be edited."
    );
  }

  if (
    current.updatedAt !==
      expectedUpdatedAt
  ) {
    throw new Error(
      "Group settings changed. Reload the group."
    );
  }

  if (
    checked.capacity <
      current.members.length
  ) {
    throw new Error(
      "Capacity cannot be below the current member count."
    );
  }

  // Para birimini değiştirmek mevcut
  // üye bütçelerinin anlamını değiştirir.
  // Bu nedenle şimdilik engellenir.

  if (
    checked.currency !==
      current.currency &&

    (
      current.members.some(
        (member) =>
          member.budget > 0
      ) ||

      (
        current.monthlyCost !== null &&
        current.monthlyCost > 0
      )
    )
  ) {
    throw new Error(
      "Currency cannot be changed while existing budgets or monthly costs are recorded."
    );
  }

  const {
    data,
    error,
  } = await supabase
    .from("housing_groups")
    .update({
      name:
        checked.name,

      city:
        checked.city,

      currency:
        checked.currency,

      arrival_date:
        checked.dates.start,

      departure_date:
        checked.dates.end,

      capacity:
        checked.capacity,

      monthly_cost:
        checked.monthlyCost,
    })
    .eq("id", id)
    .eq("owner_id", userId)
    .eq("archived", false)
    .eq(
      "updated_at",

      expectedUpdatedAt
    )
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(
      error.message
    );
  }

  if (!data) {
    throw new Error(
      "Group settings could not be updated. Reload and retry."
    );
  }

  return getHousingGroup(
    id,

    userId
  );
}

// ============================================
// 11. GRUBU ARŞİVLE VEYA GERİ AÇ
// ============================================

// Grup fiziksel olarak silinmez.
// Üyelikler, notlar ve oylar korunur.

export async function setHousingGroupArchived(
  groupId: string,

  archived: boolean,

  confirmed: boolean,

  expectedUpdatedAt: string,

  expectedUserId?: string
): Promise<CloudHousingGroup> {
  if (!confirmed) {
    throw new Error(
      "Confirmation required."
    );
  }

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
    .from("housing_groups")
    .update({
      archived,
    })
    .eq("id", id)
    .eq("owner_id", userId)
    .eq(
      "updated_at",

      expectedUpdatedAt
    )
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(
      error.message
    );
  }

  if (!data) {
    throw new Error(
      "Group status could not be changed."
    );
  }

  return getHousingGroup(
    id,

    userId
  );
}

// ============================================
// 12. GRUP DAVETİ OLUŞTUR
// ============================================

export async function createHousingInvite(
  groupId: string,

  expectedUserId?: string
): Promise<string> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const id =
    requireUuid(groupId);

  const {
    data,
    error,
  } = await supabase.rpc(
    "rooma_create_housing_invite",
    {
      p_group_id: id,
    }
  );

  if (error) {
    throw new Error(
      error.message
    );
  }

  if (
    typeof data !== "string"
  ) {
    throw new Error(
      "Invitation creation could not be verified."
    );
  }

  await requireUser(userId);

  return requireUuid(data);
}

// ============================================
// 13. MEVCUT DAVETLERİ GETİR
// ============================================

export async function getHousingInvites(
  groupId: string,

  expectedUserId?: string
): Promise<CloudGroupInvite[]> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const id =
    requireUuid(groupId);

  const invites: CloudGroupInvite[] =
    [];

  let offset = 0;

  const pageSize = 100;

  while (true) {
    const {
      data,
      error,
    } = await supabase
      .from("housing_group_invites")
      .select(INVITE_COLUMNS)
      .eq("group_id", id)
      .order("created_at", {
        ascending: false,
      })
      .order("id", {
        ascending: false,
      })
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
      (data ?? []) as InviteRow[];

    invites.push(
      ...rows.map(
        fromInviteRow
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

  return invites;
}

export function isHousingInviteActive(
  invite: CloudGroupInvite
): boolean {
  return (
    invite.usedAt === null &&

    invite.revokedAt === null &&

    Date.parse(
      invite.expiresAt
    ) > Date.now()
  );
}

// ============================================
// 14. DAVETİ İPTAL ET
// ============================================

export async function revokeHousingInvite(
  inviteId: string,

  groupId: string,

  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const {
    data,
    error,
  } = await supabase
    .from("housing_group_invites")
    .update({
      revoked_at:
        new Date().toISOString(),
    })
    .eq(
      "id",

      requireUuid(inviteId)
    )
    .eq(
      "group_id",

      requireUuid(groupId)
    )
    .is("used_at", null)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(
      error.message
    );
  }

  if (!data) {
    throw new Error(
      "Invitation is unavailable or already used."
    );
  }

  await requireUser(userId);

  return true;
}

// ============================================
// 15. DAVET KODUYLA GRUBA KATIL
// ============================================

export async function joinHousingGroup(
  token: string,

  displayName: string,

  budget = 0,

  expectedUserId?: string
): Promise<CloudHousingGroup> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const inviteToken =
    requireUuid(
      token.trim()
    );

  const name =
    requireText(
      displayName,

      60,

      "member name"
    );

  const memberBudget =
    requireAmount(budget);

  const {
    data,
    error,
  } = await supabase.rpc(
    "rooma_join_housing_group",
    {
      p_token:
        inviteToken,

      p_display_name:
        name,

      p_budget:
        memberBudget,
    }
  );

  if (error) {
    throw new Error(
      error.message
    );
  }

  if (
    typeof data !== "string"
  ) {
    throw new Error(
      "Group membership could not be verified."
    );
  }

  return getHousingGroup(
    data,

    userId
  );
}

// ============================================
// 16. KULLANICININ KENDİ ÜYELİĞİNİ GÜNCELLE
// ============================================

// Kullanıcı başka üyelerin bütçelerini
// veya isimlerini değiştiremez.

export async function updateMyGroupMembership(
  groupId: string,

  displayName: string,

  budget: number,

  expectedUserId?: string
): Promise<CloudGroupMember> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const id =
    requireUuid(groupId);

  const name =
    requireText(
      displayName,

      60,

      "member name"
    );

  const checkedBudget =
    requireAmount(budget);

  const {
    data,
    error,
  } = await supabase
    .from("housing_group_members")
    .update({
      display_name:
        name,

      budget:
        checkedBudget,
    })
    .eq("group_id", id)
    .eq("user_id", userId)
    .select(
      "user_id,display_name,budget,joined_at"
    )
    .maybeSingle();

  if (error) {
    throw new Error(
      error.message
    );
  }

  if (!data) {
    throw new Error(
      "Membership could not be updated."
    );
  }

  await requireUser(userId);

  return fromMemberRow(
    data as MemberRow
  );
}

// ============================================
// 17. ORTAK İLAN LİSTESİ
// ============================================

// Sayısal örnek ilan ID'leri mevcut
// favoriteRoomDatabaseId ile UUID'ye çevrilir.

export async function setHousingGroupRoom(
  groupId: string,

  roomId: GroupRoomId,

  active: boolean,

  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const id =
    requireUuid(groupId);

  const databaseId =
    requireRoomId(roomId);

  const {
    data,
    error,
  } = await supabase.rpc(
    "rooma_set_housing_room",
    {
      p_group_id:
        id,

      p_room_id:
        databaseId,

      p_active:
        active,
    }
  );

  if (error) {
    throw new Error(
      error.message
    );
  }

  await requireUser(userId);

  return data === true;
}

export async function addHousingGroupRoom(
  groupId: string,

  roomId: GroupRoomId,

  expectedUserId?: string
): Promise<boolean> {
  return setHousingGroupRoom(
    groupId,

    roomId,

    true,

    expectedUserId
  );
}

export async function removeHousingGroupRoom(
  groupId: string,

  roomId: GroupRoomId,

  expectedUserId?: string
): Promise<boolean> {
  return setHousingGroupRoom(
    groupId,

    roomId,

    false,

    expectedUserId
  );
}

// ============================================
// 18. GERÇEK KULLANICI OYLAMASI
// ============================================

// Oy veren kişi parametre olarak alınmaz.
// Her zaman aktif Supabase hesabı kullanılır.
//
// null: Kullanıcının kendi oyunu geri alması.

export async function setHousingGroupVote(
  groupId: string,

  roomId: GroupRoomId,

  choice: GroupVoteChoice | null,

  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const id =
    requireUuid(groupId);

  const databaseId =
    requireRoomId(roomId);

  if (
    choice !== null &&

    choice !== "yes" &&

    choice !== "no"
  ) {
    throw new Error(
      "Invalid vote."
    );
  }

  if (choice === null) {
    const {
      error,
    } = await supabase
      .from("housing_group_votes")
      .delete()
      .eq("group_id", id)
      .eq("room_id", databaseId)
      .eq("user_id", userId);

    if (error) {
      throw new Error(
        error.message
      );
    }

    // RLS nedeniyle silme gerçekleşmediyse
    // yanlış başarılı sonucu döndürme.

    const {
      data,
      error: verifyError,
    } = await supabase
      .from("housing_group_votes")
      .select("choice")
      .eq("group_id", id)
      .eq("room_id", databaseId)
      .eq("user_id", userId)
      .maybeSingle();

    if (
      verifyError ||

      data
    ) {
      throw new Error(
        "Vote removal could not be verified."
      );
    }
  } else {
    const {
      data,
      error,
    } = await supabase
      .from("housing_group_votes")
      .upsert(
        {
          group_id:
            id,

          room_id:
            databaseId,

          user_id:
            userId,

          choice,
        },
        {
          onConflict:
            "group_id,room_id,user_id",
        }
      )
      .select("choice")
      .single();

    if (error) {
      throw new Error(
        error.message
      );
    }

    if (
      data?.choice !== choice
    ) {
      throw new Error(
        "Vote could not be verified."
      );
    }
  }

  await requireUser(userId);

  return true;
}

export async function toggleHousingGroupVote(
  groupId: string,

  roomId: GroupRoomId,

  choice: GroupVoteChoice,

  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const id =
    requireUuid(groupId);

  const databaseId =
    requireRoomId(roomId);

  const {
    data,
    error,
  } = await supabase
    .from("housing_group_votes")
    .select("choice")
    .eq("group_id", id)
    .eq("room_id", databaseId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(
      error.message
    );
  }

  return setHousingGroupVote(
    id,

    roomId,

    data?.choice === choice

      ? null

      : choice,

    userId
  );
}

// ============================================
// 19. GRUP MESAJI GÖNDER
// ============================================

export async function sendHousingGroupNote(
  groupId: string,

  text: string,

  expectedUserId?: string
): Promise<CloudGroupNote> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const id =
    requireUuid(groupId);

  const body =
    requireText(
      text,

      1000,

      "message"
    );

  const {
    data,
    error,
  } = await supabase
    .from("housing_group_notes")
    .insert({
      group_id:
        id,

      sender_id:
        userId,

      body,
    })
    .select(
      "id,sender_id,body,created_at"
    )
    .single();

  if (error) {
    throw new Error(
      error.message
    );
  }

  if (!data) {
    throw new Error(
      "Message could not be saved."
    );
  }

  await requireUser(userId);

  return fromNoteRow(
    data as NoteRow
  );
}

// ============================================
// 20. GRUP BÜTÇE HESAPLAMASI
// ============================================

export function calculateCloudGroupBudget(
  group: CloudHousingGroup
) {
  const total =
    group.members.reduce(
      (sum, member) =>
        sum + member.budget,

      0
    );

  const perPerson =
    group.monthlyCost !== null &&

    group.members.length > 0

      ? group.monthlyCost /
          group.members.length

      : null;

  return {
    total,

    open:
      Math.max(
        0,

        group.capacity -
          group.members.length
      ),

    perPerson,

    affordable:
      perPerson === null

        ? null

        : group.members.every(
            (member) =>
              member.budget + 1e-8 >=
                perPerson
          ),
  };
}

// ============================================
// 21. OYLAMA SONUÇLARINI HESAPLA
// ============================================

export function getHousingGroupRoomVotes(
  group: CloudHousingGroup,

  roomId: GroupRoomId,

  userId?: string
) {
  const votes =
    group.votes.filter(
      (vote) =>
        String(vote.roomId) ===
        String(roomId)
    );

  return {
    yes:
      votes.filter(
        (vote) =>
          vote.choice === "yes"
      ).length,

    no:
      votes.filter(
        (vote) =>
          vote.choice === "no"
      ).length,

    pending:
      Math.max(
        0,

        group.members.length -
          votes.length
      ),

    myVote:
      votes.find(
        (vote) =>
          vote.memberId === userId
      )?.choice ?? null,
  };
}

// ============================================
// 22. ORİJİNAL YEREL GRUP VERİLERİ
// ============================================

export function getLegacyGroupRaw():
  string | null {
  if (
    typeof window === "undefined"
  ) {
    return null;
  }

  return window.localStorage.getItem(
    GROUP_KEY
  );
}

export function getLegacyGroup():
  GroupPlan | null {
  const raw =
    getLegacyGroupRaw();

  if (!raw) {
    return null;
  }

  return readGroup(raw);
}

function preserveLegacyGroup(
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

  const key =
    `${GROUP_KEY}:backup:${userId}:${Date.now()}:${crypto.randomUUID()}`;

  // JSON metnini olduğu gibi sakla.
  // Eski üyeler, oylar, notlar ve
  // Backup Plan dahil tüm alanlar korunur.

  window.localStorage.setItem(
    key,

    raw
  );

  if (
    window.localStorage.getItem(
      key
    ) !== raw
  ) {
    throw new Error(
      "Legacy group backup could not be verified."
    );
  }

  return key;
}

// ============================================
// 23. ESKİ GRUP ARŞİVLERİNİ GETİR
// ============================================

export async function getLegacyGroupArchives(
  expectedUserId?: string
): Promise<GroupLegacyArchive[]> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const archives: GroupLegacyArchive[] =
    [];

  let offset = 0;

  const pageSize = 25;

  while (true) {
    const {
      data,
      error,
    } = await supabase
      .from("housing_group_legacy")
      .select(
        "id,raw_data,imported_group_id,created_at"
      )
      .eq("user_id", userId)
      .order("created_at", {
        ascending: false,
      })
      .order("id", {
        ascending: false,
      })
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
      (data ?? []) as LegacyRow[];

    archives.push(
      ...rows.map(
        fromLegacyRow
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

  return archives;
}

// ============================================
// 24. ORİJİNAL GRUP VERİLERİNİ ARŞİVLE
// ============================================

async function archiveLegacyGroup(
  raw: string,

  userId: string,

  importedGroupId: string | null
): Promise<GroupLegacyArchive> {
  await requireUser(userId);

  const bytes =
    new TextEncoder().encode(
      raw
    ).length;

  if (
    bytes < 1 ||

    bytes > MAX_LEGACY_BYTES
  ) {
    throw new Error(
      "Legacy group exceeds the archive size limit. Original browser data has been retained."
    );
  }

  const existing =
    await getLegacyGroupArchives(
      userId
    );

  // Aynı arşivi gereksiz yere
  // tekrar oluşturma.

  const found =
    existing.find(
      (archive) =>
        archive.rawData === raw &&

        archive.importedGroupId ===
          importedGroupId
    );

  if (found) {
    return found;
  }

  const {
    data,
    error,
  } = await supabase
    .from("housing_group_legacy")
    .insert({
      user_id:
        userId,

      raw_data:
        raw,

      imported_group_id:
        importedGroupId,
    })
    .select(
      "id,raw_data,imported_group_id,created_at"
    )
    .single();

  if (error) {
    throw new Error(
      error.message
    );
  }

  if (
    !data ||

    data.raw_data !== raw
  ) {
    throw new Error(
      "Legacy group archive could not be verified."
    );
  }

  await requireUser(userId);

  return fromLegacyRow(
    data as LegacyRow
  );
}

// ============================================
// 25. MİGRASYON DURUMU
// ============================================

function groupMigrationKey(
  userId: string
): string {
  return (
    `${GROUP_KEY}:migrated:${userId}`
  );
}

export function hasMigratedGroup(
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
      getLegacyGroupRaw();

    if (!raw) {
      return false;
    }

    const marker =
      window.localStorage.getItem(
        groupMigrationKey(
          userId
        )
      );

    if (!marker) {
      return false;
    }

    const value =
      JSON.parse(marker);

    const backup =
      typeof value.backupKey === "string"

        ? window.localStorage.getItem(
            value.backupKey
          )

        : null;

    return (
      value.version === 1 &&

      typeof value.archiveId === "string" &&

      backup === raw
    );
  } catch {
    return false;
  }
}

export function groupMigrationAvailable(
  userId: string
): boolean {
  try {
    return (
      Boolean(
        getLegacyGroupRaw()
      ) &&

      !hasMigratedGroup(
        userId
      )
    );
  } catch {
    return false;
  }
}

// ============================================
// 26. ESKİ GRUP VERİLERİNİ KAYIPSIZ ARŞİVLE
// ============================================

export async function migrateLegacyGroup(
  confirmed: boolean,

  expectedUserId: string
): Promise<GroupMigrationResult> {
  if (!confirmed) {
    throw new Error(
      "Legacy group import requires confirmation."
    );
  }

  const userId =
    await requireUser(
      expectedUserId
    );

  const raw =
    getLegacyGroupRaw();

  if (!raw) {
    throw new Error(
      "No legacy group data was found."
    );
  }

  // Her şeyden önce ham verinin
  // eksiksiz kopyasını oluştur.

  const backupKey =
    preserveLegacyGroup(
      raw,

      userId
    );

  // Yerel grup üyeleri gerçek Supabase
  // hesapları olarak oluşturulmaz.
  //
  // Sahte üyelikler veya başkası adına
  // verilmiş oylar üretilmez.

  const archive =
    await archiveLegacyGroup(
      raw,

      userId,

      null
    );

  await requireUser(userId);

  window.localStorage.setItem(
    groupMigrationKey(userId),

    JSON.stringify({
      version: 1,

      archiveId:
        archive.id,

      groupId: null,

      backupKey,

      completedAt:
        new Date().toISOString(),
    })
  );

  // Orijinal GROUP_KEY değiştirilmez.

  return {
    archiveId:
      archive.id,

    groupId: null,

    backupKey,

    skippedRooms: [],

    status:
      "archived",
  };
}

// ============================================
// 27. ARŞİVDEKİ ESKİ GRUPTAN YENİ GRUP OLUŞTUR
// ============================================

// Bu işlem ayrı bir kullanıcı onayı gerektirir.
//
// Eski üyelikler, oylar ve mesajlar
// arşivde kalır.
//
// Yeni grup yalnızca giriş yapmış gerçek
// kullanıcı ve eşleştirilebilen ilanlarla kurulur.

export async function createGroupFromLegacyArchive(
  archiveId: string,

  displayName: string,

  budget: number,

  confirmed: boolean,

  expectedUserId: string
): Promise<{
  group: CloudHousingGroup;

  archive: GroupLegacyArchive;

  skippedRooms: number[];
}> {
  if (!confirmed) {
    throw new Error(
      "Group conversion requires confirmation."
    );
  }

  const userId =
    await requireUser(
      expectedUserId
    );

  const {
    data,
    error,
  } = await supabase
    .from("housing_group_legacy")
    .select(
      "id,raw_data,imported_group_id,created_at"
    )
    .eq(
      "id",

      requireUuid(archiveId)
    )
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(
      error.message
    );
  }

  if (!data) {
    throw new Error(
      "Legacy group archive not found."
    );
  }

  const archive =
    fromLegacyRow(
      data as LegacyRow
    );

  const legacy =
    readGroup(
      archive.rawData
    );

  if (
    !validGroup(legacy)
  ) {
    throw new Error(
      "The legacy group settings are incomplete or invalid. The original archive remains available."
    );
  }

  const archives =
    await getLegacyGroupArchives(
      userId
    );

  const previousImport =
    archives.find(
      (item) =>
        item.rawData ===
          archive.rawData &&

        item.importedGroupId !== null
    );

  // Daha önce dönüştürülen bir
  // arşivden tekrar grup oluşturma.

  if (
    previousImport?.importedGroupId
  ) {
    const group =
      await getHousingGroup(
        previousImport.importedGroupId,

        userId
      );

    return {
      group,

      archive:
        previousImport,

      skippedRooms:
        legacy.shortlist.filter(
          (roomId) =>
            !group.shortlist.some(
              (id) =>
                String(id) ===
                String(roomId)
            )
        ),
    };
  }

  const settings: CloudGroupSettings = {
    name:
      legacy.name,

    city:
      legacy.city,

    currency:
      legacy.currency,

    dates: {
      ...legacy.dates,
    },

    capacity:
      legacy.capacity,

    monthlyCost:
      legacy.monthlyCost,
  };

  // Yeni grup oluşturulurken yalnızca
  // mevcut hesabın gerçek üyeliği eklenir.

  const group =
    await createHousingGroup(
      settings,

      displayName,

      budget,

      userId
    );

  // Yeni grubun eski arşivle ilişkisini
  // ilan aktarımından önce sakla.

  const linkedArchive =
    await archiveLegacyGroup(
      archive.rawData,

      userId,

      group.id
    );

  const skippedRooms: number[] =
    [];

  for (
    const roomId of legacy.shortlist
  ) {
    await requireUser(userId);

    const databaseId =
      favoriteRoomDatabaseId(
        roomId
      );

    // UUID karşılığı bulunmayan
    // eski ilanlar arşivde korunur.

    if (!databaseId) {
      skippedRooms.push(
        roomId
      );

      continue;
    }

    try {
      const success =
        await addHousingGroupRoom(
          group.id,

          roomId,

          userId
        );

      if (!success) {
        skippedRooms.push(
          roomId
        );
      }
    } catch {
      // Yayından kaldırılmış veya
      // erişilemeyen ilanlar nedeniyle
      // orijinal arşivi silme.

      skippedRooms.push(
        roomId
      );
    }
  }

  const verifiedGroup =
    await getHousingGroup(
      group.id,

      userId
    );

  await requireUser(userId);

  return {
    group:
      verifiedGroup,

    archive:
      linkedArchive,

    skippedRooms,
  };
}
