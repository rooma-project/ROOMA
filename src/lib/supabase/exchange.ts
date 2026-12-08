
"use client";

import { supabase } from "@/lib/supabase/client";

import {
  EXCHANGE_KEY,
  blankExchangePlan,
  readExchangePlan,
  validExchangePlan,
  exchangePurposes,
  type ExchangePlan,
} from "@/lib/exchangePlan";

// ============================================
// 1. VERİ MODELLERİ
// ============================================

type ExchangePurpose =
  (typeof exchangePurposes)[number];

type BackupSource =
  | "legacy_import"
  | "before_update"
  | "before_reset";

type ExchangeRow = {
  id: string;
  user_id: string;

  purpose: ExchangePurpose;

  city: string;
  university: string;

  arrival_date: string;
  departure_date: string;

  budget: number | string;
  currency: string;

  languages: string;
  buddy: boolean;

  created_at: string;
  updated_at: string;
};

export type CloudExchangePlan = {
  id: string;
  userId: string;

  plan: ExchangePlan;

  createdAt: string;
  updatedAt: string;
};

export type ExchangeBackup = {
  id: string;

  plan: ExchangePlan;

  source: BackupSource;

  createdAt: string;
};

export type ExchangeMigrationResult = {
  status:
    | "empty"
    | "imported"
    | "already_exists"
    | "backed_up";

  current: CloudExchangePlan | null;

  backupKey: string | null;
};

const PLAN_COLUMNS =
  "id,user_id,purpose,city,university,arrival_date,departure_date,budget,currency,languages,buddy,created_at,updated_at";

// ============================================
// 2. KULLANICI OTURUMUNU DOĞRULA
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
      "Bu işlem için giriş yapmalısın."
    );
  }

  if (
    expectedUserId &&

    data.user.id !== expectedUserId
  ) {
    throw new Error(
      "Kullanıcı oturumu değişti. İşlemi tekrar başlat."
    );
  }

  return data.user.id;
}

// ============================================
// 3. EXCHANGE VERİLERİNİ DOĞRULA
// ============================================

export function normalizeExchangePlan(
  value: unknown
): ExchangePlan | null {
  if (
    !value ||

    typeof value !== "object" ||

    Array.isArray(value)
  ) {
    return null;
  }

  try {
    const parsed =
      readExchangePlan(
        JSON.stringify(value)
      );

    if (
      !validExchangePlan(parsed)
    ) {
      return null;
    }

    // Sayısal değeri standartlaştır.
    // Örneğin 500.00 ve 500 aynı bütçedir.

    return {
      ...parsed,

      budget: String(
        Number(parsed.budget)
      ),
    };
  } catch {
    return null;
  }
}

function requireValidPlan(
  value: unknown
): ExchangePlan {
  const plan =
    normalizeExchangePlan(value);

  if (!plan) {
    throw new Error(
      "Exchange planı geçersiz. Şehir, tarih ve bütçe bilgilerini kontrol et."
    );
  }

  return plan;
}

// İki planın aynı olup olmadığını
// alan sırasından bağımsız kontrol et.

export function exchangePlanKey(
  value: ExchangePlan
): string {
  const plan =
    requireValidPlan(value);

  return JSON.stringify([
    plan.purpose,

    plan.city,

    plan.university,

    plan.dates.start,

    plan.dates.end,

    Number(plan.budget),

    plan.currency,

    plan.languages,

    plan.buddy,
  ]);
}

export function sameExchangePlan(
  a: ExchangePlan,

  b: ExchangePlan
): boolean {
  try {
    return (
      exchangePlanKey(a) ===
      exchangePlanKey(b)
    );
  } catch {
    return false;
  }
}

// ============================================
// 4. SUPABASE SATIRINI FRONTEND MODELİNE ÇEVİR
// ============================================

function fromRow(
  row: ExchangeRow
): CloudExchangePlan {
  const plan =
    requireValidPlan({
      purpose: row.purpose,

      city: row.city,

      university: row.university,

      dates: {
        start: row.arrival_date,

        end: row.departure_date,
      },

      budget: String(row.budget),

      currency: row.currency,

      languages: row.languages,

      buddy: row.buddy,
    });

  return {
    id: row.id,

    userId: row.user_id,

    plan,

    createdAt: row.created_at,

    updatedAt: row.updated_at,
  };
}

// Frontend modelini SQL tablo
// alanlarıyla uyumlu hale getir.

function toRow(
  plan: ExchangePlan
) {
  const checked =
    requireValidPlan(plan);

  return {
    purpose:
      checked.purpose,

    city:
      checked.city,

    university:
      checked.university,

    arrival_date:
      checked.dates.start,

    departure_date:
      checked.dates.end,

    budget:
      Number(checked.budget),

    currency:
      checked.currency,

    languages:
      checked.languages,

    buddy:
      checked.buddy,
  };
}

// ============================================
// 5. MEVCUT EXCHANGE PLANINI OKU
// ============================================

export async function getCloudExchangePlan(
  expectedUserId?: string
): Promise<CloudExchangePlan | null> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const {
    data,
    error,
  } = await supabase
    .from("exchange_plans")
    .select(PLAN_COLUMNS)
    .eq("user_id", userId)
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

  return fromRow(
    data as ExchangeRow
  );
}

// ============================================
// 6. EXCHANGE PLANINI YEDEKLE
// ============================================

async function backupExchangePlan(
  plan: ExchangePlan,

  source: BackupSource,

  expectedUserId: string
): Promise<void> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const checked =
    requireValidPlan(plan);

  // Aynı plan ve aynı kaynak için
  // tekrar yedek oluşturulmasını önle.

  const { error } =
    await supabase
      .from("exchange_plan_backups")
      .upsert(
        {
          user_id: userId,

          plan: checked,

          source,
        },
        {
          onConflict:
            "user_id,source,plan",

          ignoreDuplicates: true,
        }
      );

  if (error) {
    throw new Error(
      `Exchange planı yedeklenemedi: ${error.message}`
    );
  }

  // Yedekleme başarısını yeniden
  // sorgulayarak doğrula.

  const {
    data,
    error: verifyError,
  } = await supabase
    .from("exchange_plan_backups")
    .select("id")
    .eq("user_id", userId)
    .eq("source", source)
    .filter(
      "plan",

      "eq",

      JSON.stringify(checked)
    )
    .maybeSingle();

  if (
    verifyError ||

    !data
  ) {
    throw new Error(
      "Exchange planı yedeği doğrulanamadı. Mevcut plan değiştirilmedi."
    );
  }

  await requireUser(userId);
}

// ============================================
// 7. YENİ EXCHANGE PLANI OLUŞTUR
// ============================================

async function insertExchangePlan(
  plan: ExchangePlan,

  expectedUserId: string
): Promise<CloudExchangePlan> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const {
    data,
    error,
  } = await supabase
    .from("exchange_plans")
    .insert({
      user_id: userId,

      ...toRow(plan),
    })
    .select(PLAN_COLUMNS)
    .single();

  if (error) {
    throw new Error(
      error.message
    );
  }

  if (!data) {
    throw new Error(
      "Exchange planı oluşturulamadı."
    );
  }

  await requireUser(userId);

  return fromRow(
    data as ExchangeRow
  );
}

// ============================================
// 8. EXCHANGE PLANINI KAYDET VEYA GÜNCELLE
// ============================================

export async function saveCloudExchangePlan(
  plan: ExchangePlan,

  expectedUserId?: string,

  expectedUpdatedAt?: string | null
): Promise<CloudExchangePlan> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const checked =
    requireValidPlan(plan);

  const current =
    await getCloudExchangePlan(
      userId
    );

  // Başka bir cihazda veya sekmede
  // plan değiştirilmişse eski ekran
  // verilerinin üzerine yazılmasını önle.

  if (
    expectedUpdatedAt !== undefined &&

    (current?.updatedAt ?? null) !==
      expectedUpdatedAt
  ) {
    throw new Error(
      "Exchange planı başka bir yerde güncellenmiş. Önce güncel planı yeniden yükle."
    );
  }

  // Hesapta henüz plan yoksa
  // yalnızca yeni kayıt oluştur.

  if (!current) {
    return insertExchangePlan(
      checked,

      userId
    );
  }

  // Plan değişmediyse gereksiz
  // güncelleme veya yedek oluşturma.

  if (
    sameExchangePlan(
      current.plan,

      checked
    )
  ) {
    return current;
  }

  // Mevcut planı değiştirmeden önce
  // ayrı bir veritabanı yedeği oluştur.

  await backupExchangePlan(
    current.plan,

    "before_update",

    userId
  );

  await requireUser(userId);

  const {
    data,
    error,
  } = await supabase
    .from("exchange_plans")
    .update(
      toRow(checked)
    )
    .eq("id", current.id)
    .eq("user_id", userId)
    .eq(
      "updated_at",

      current.updatedAt
    )
    .select(PLAN_COLUMNS)
    .maybeSingle();

  if (error) {
    throw new Error(
      error.message
    );
  }

  if (!data) {
    throw new Error(
      "Plan başka bir cihazda değiştirilmiş olabilir. Eski planın yedeği korunuyor. Sayfayı yenileyip tekrar dene."
    );
  }

  await requireUser(userId);

  return fromRow(
    data as ExchangeRow
  );
}

// ============================================
// 9. EXCHANGE PLANINI SIFIRLA
// ============================================

export async function resetCloudExchangePlan(
  confirmed: boolean,

  expectedUserId: string,

  expectedUpdatedAt?: string
): Promise<boolean> {
  if (!confirmed) {
    return false;
  }

  const userId =
    await requireUser(
      expectedUserId
    );

  const current =
    await getCloudExchangePlan(
      userId
    );

  if (!current) {
    return true;
  }

  if (
    expectedUpdatedAt !== undefined &&

    current.updatedAt !==
      expectedUpdatedAt
  ) {
    throw new Error(
      "Plan güncellenmiş. Sıfırlamadan önce güncel planı kontrol et."
    );
  }

  // Aktif plan kaldırılmadan önce
  // tüm bilgilerini yedekle.

  await backupExchangePlan(
    current.plan,

    "before_reset",

    userId
  );

  await requireUser(userId);

  // Yalnızca mevcut kullanıcıya ait
  // ve doğrulanan aktif planı kaldır.

  const {
    data,
    error,
  } = await supabase
    .from("exchange_plans")
    .delete()
    .eq("id", current.id)
    .eq("user_id", userId)
    .eq(
      "updated_at",

      current.updatedAt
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
      "Plan sıfırlanamadı. Güncel planı yeniden yükle."
    );
  }

  await requireUser(userId);

  return true;
}

// ============================================
// 10. ESKİ EXCHANGE YEDEKLERİNİ OKU
// ============================================

export async function getExchangeBackups(
  expectedUserId?: string
): Promise<ExchangeBackup[]> {
  const userId =
    await requireUser(
      expectedUserId
    );

  const backups: ExchangeBackup[] =
    [];

  const pageSize = 100;

  let offset = 0;

  while (true) {
    const {
      data,
      error,
    } = await supabase
      .from("exchange_plan_backups")
      .select(
        "id,plan,source,created_at"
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
      data ?? [];

    for (const row of rows) {
      const plan =
        normalizeExchangePlan(
          row.plan
        );

      if (!plan) {
        throw new Error(
          "Bir Exchange yedeği mevcut veri modeliyle uyumlu değil. Veritabanındaki kayıt korunuyor."
        );
      }

      const source =
        row.source as BackupSource;

      backups.push({
        id: row.id,

        plan,

        source,

        createdAt:
          row.created_at,
      });
    }

    if (
      rows.length < pageSize
    ) {
      break;
    }

    offset += pageSize;
  }

  await requireUser(userId);

  return backups;
}

// ============================================
// 11. YEDEKTEKİ EXCHANGE PLANINI GERİ YÜKLE
// ============================================

export async function restoreExchangeBackup(
  backupId: string,

  confirmed: boolean,

  expectedUserId: string,

  expectedUpdatedAt: string | null
): Promise<CloudExchangePlan> {
  if (!confirmed) {
    throw new Error(
      "Yedeği geri yüklemek için onay gerekiyor."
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
    .from("exchange_plan_backups")
    .select("id,plan")
    .eq("id", backupId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(
      error.message
    );
  }

  if (!data) {
    throw new Error(
      "Exchange planı yedeği bulunamadı."
    );
  }

  const plan =
    requireValidPlan(
      data.plan
    );

  // Geri yükleme sırasında mevcut
  // aktif plan da ayrıca yedeklenir.

  return saveCloudExchangePlan(
    plan,

    userId,

    expectedUpdatedAt
  );
}

// ============================================
// 12. ORİJİNAL LOCALSTORAGE VERİSİNİ OKU
// ============================================

export function getLegacyExchangeRaw():
  string | null {
  if (
    typeof window === "undefined"
  ) {
    return null;
  }

  return window.localStorage.getItem(
    EXCHANGE_KEY
  );
}

export function getLegacyExchangePlan():
  ExchangePlan | null {
  const raw =
    getLegacyExchangeRaw();

  if (!raw) {
    return null;
  }

  const parsed =
    readExchangePlan(raw);

  return normalizeExchangePlan(
    parsed
  );
}

// ============================================
// 13. MİSAFİR KULLANICI PLANINI OKU
// ============================================

export function getLocalExchangePlan():
  ExchangePlan {
  return (
    getLegacyExchangePlan() ??

    blankExchangePlan()
  );
}

// ============================================
// 14. ESKİ YEREL VERİYİ YEDEKLE
// ============================================

function preserveLocalExchange(
  raw: string,

  owner: string
): string {
  if (
    typeof window === "undefined"
  ) {
    throw new Error(
      "Yerel Exchange yedeği oluşturulamadı."
    );
  }

  const backupKey =
    `${EXCHANGE_KEY}:backup:${owner}:${Date.now()}:${crypto.randomUUID()}`;

  window.localStorage.setItem(
    backupKey,

    raw
  );

  const verified =
    window.localStorage.getItem(
      backupKey
    );

  if (
    verified !== raw
  ) {
    throw new Error(
      "Yerel Exchange yedeği doğrulanamadı. Orijinal kayıt değiştirilmedi."
    );
  }

  return backupKey;
}

// ============================================
// 15. MİSAFİR KULLANICI PLANINI KAYDET
// ============================================

export function saveLocalExchangePlan(
  plan: ExchangePlan
): boolean {
  if (
    typeof window === "undefined"
  ) {
    return false;
  }

  const checked =
    requireValidPlan(plan);

  const previous =
    window.localStorage.getItem(
      EXCHANGE_KEY
    );

  const next =
    JSON.stringify(checked);

  if (
    previous === next
  ) {
    return true;
  }

  // Önceki yerel planı
  // değiştirmeden önce koru.

  if (
    previous !== null
  ) {
    preserveLocalExchange(
      previous,

      "guest"
    );
  }

  window.localStorage.setItem(
    EXCHANGE_KEY,

    next
  );

  if (
    window.localStorage.getItem(
      EXCHANGE_KEY
    ) !== next
  ) {
    throw new Error(
      "Exchange planı tarayıcıya kaydedilemedi."
    );
  }

  return true;
}

// ============================================
// 16. MİSAFİR KULLANICI PLANINI SIFIRLA
// ============================================

export function resetLocalExchangePlan(
  confirmed: boolean
): boolean {
  if (
    !confirmed ||

    typeof window === "undefined"
  ) {
    return false;
  }

  const previous =
    window.localStorage.getItem(
      EXCHANGE_KEY
    );

  if (
    previous !== null
  ) {
    // Sıfırlama işlemi öncesinde
    // eski planın tam kopyasını koru.

    preserveLocalExchange(
      previous,

      "guest"
    );
  }

  // Yalnızca aktif yerel Exchange
  // kaydı sıfırlanır.
  // Diğer localStorage kayıtları korunur.

  window.localStorage.removeItem(
    EXCHANGE_KEY
  );

  return (
    window.localStorage.getItem(
      EXCHANGE_KEY
    ) === null
  );
}

// ============================================
// 17. MİGRASYON DURUMU
// ============================================

function migrationKey(
  userId: string
) {
  return (
    `${EXCHANGE_KEY}:migrated:${userId}`
  );
}

export function hasMigratedExchange(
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
      window.localStorage.getItem(
        migrationKey(userId)
      );

    if (!raw) {
      return false;
    }

    const record =
      JSON.parse(raw);

    const legacy =
      getLegacyExchangePlan();

    if (!legacy) {
      return false;
    }

    // Önceden aktarım yapılmış olsa bile
    // yerel plan sonradan değişmişse
    // yeniden aktarım seçeneği sun.

    return (
      record.version === 1 &&

      record.planKey ===
        exchangePlanKey(legacy)
    );
  } catch {
    return false;
  }
}

export function exchangeMigrationAvailable(
  userId: string
): boolean {
  try {
    return (
      Boolean(
        getLegacyExchangePlan()
      ) &&

      !hasMigratedExchange(userId)
    );
  } catch {
    return false;
  }
}

// ============================================
// 18. GÜVENLİ EXCHANGE MİGRASYONU
// ============================================

export async function migrateLegacyExchange(
  confirmed: boolean,

  expectedUserId: string
): Promise<ExchangeMigrationResult> {
  if (
    typeof window === "undefined"
  ) {
    throw new Error(
      "Veri aktarımı tarayıcı üzerinden yapılmalıdır."
    );
  }

  if (!confirmed) {
    throw new Error(
      "Exchange verilerini aktarmak için kullanıcı onayı gerekiyor."
    );
  }

  const userId =
    await requireUser(
      expectedUserId
    );

  const raw =
    getLegacyExchangeRaw();

  if (!raw) {
    return {
      status: "empty",

      current:
        await getCloudExchangePlan(
          userId
        ),

      backupKey: null,
    };
  }

  // ==========================================
  // A. Orijinal veriyi değiştirmeden
  // ayrı bir yerel yedek oluştur.
  // ==========================================

  const backupKey =
    preserveLocalExchange(
      raw,

      userId
    );

  const legacy =
    normalizeExchangePlan(
      readExchangePlan(raw)
    );

  if (!legacy) {
    throw new Error(
      "Eski Exchange planı geçerli değil. Orijinal kayıt ve yerel yedek korunuyor."
    );
  }

  // ==========================================
  // B. Mevcut Supabase planını kontrol et.
  // ==========================================

  let current =
    await getCloudExchangePlan(
      userId
    );

  let status:
    ExchangeMigrationResult["status"];

  // ==========================================
  // C. Hesapta aktif plan yoksa ekle.
  // Mevcut planın üzerine yazma.
  // ==========================================

  if (!current) {
    await requireUser(userId);

    const { error } =
      await supabase
        .from("exchange_plans")
        .upsert(
          {
            user_id: userId,

            ...toRow(legacy),
          },
          {
            onConflict: "user_id",

            ignoreDuplicates: true,
          }
        );

    if (error) {
      throw new Error(
        `Exchange aktarımı tamamlanamadı: ${error.message}`
      );
    }

    current =
      await getCloudExchangePlan(
        userId
      );

    if (!current) {
      throw new Error(
        "Aktarılan Exchange planı doğrulanamadı. Yerel kayıtlar korunuyor."
      );
    }

    if (
      sameExchangePlan(
        current.plan,

        legacy
      )
    ) {
      status = "imported";
    } else {
      // Aktarım esnasında başka cihazda
      // plan oluşturulmuşsa onu koru.
      // Yerel planı ayrı yedek olarak sakla.

      await backupExchangePlan(
        legacy,

        "legacy_import",

        userId
      );

      status = "backed_up";
    }

  // ==========================================
  // D. Aynı plan zaten varsa yeniden ekleme.
  // ==========================================

  } else if (
    sameExchangePlan(
      current.plan,

      legacy
    )
  ) {
    status = "already_exists";

  // ==========================================
  // E. Hesaptaki plan farklıysa
  // eski planı ayrı olarak yedekle.
  // ==========================================

  } else {
    await backupExchangePlan(
      legacy,

      "legacy_import",

      userId
    );

    status = "backed_up";
  }

  // ==========================================
  // F. Son doğrulama
  // ==========================================

  const verified =
    await getCloudExchangePlan(
      userId
    );

  // Aktif plan bu sırada değişmişse
  // yerel planı ayrıca yedekle.

  if (
    status !== "backed_up" &&

    (
      !verified ||

      !sameExchangePlan(
        verified.plan,

        legacy
      )
    )
  ) {
    await backupExchangePlan(
      legacy,

      "legacy_import",

      userId
    );

    status = "backed_up";
  }

  await requireUser(userId);

  // ==========================================
  // G. Başarılı aktarımı işaretle
  // ==========================================

  window.localStorage.setItem(
    migrationKey(userId),

    JSON.stringify({
      version: 1,

      planKey:
        exchangePlanKey(legacy),

      completedAt:
        new Date().toISOString(),

      status,

      backupKey,
    })
  );

  // ÖNEMLİ:
  // Orijinal EXCHANGE_KEY silinmez.
  // Yerel yedek silinmez.
  // Mevcut Supabase planı üzerine yazılmaz.
  // Diğer kullanıcı kayıtlarına dokunulmaz.

  return {
    status,

    current: verified,

    backupKey,
  };
}
