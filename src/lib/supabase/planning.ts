
"use client";

import { supabase } from "@/lib/supabase/client";

import {
  defaultFilters,
  invalidDiscovery,
  type DiscoveryFilters,
} from "@/lib/roomDiscovery";

export const PLANNING_STORAGE_KEY =
  "rooma:planning:v1";

export const PLANNING_SEARCH_LIMIT = 20;

export const PLANNING_TASK_IDS = [
  "rules",
  "cleaning",
  "bills",
  "keys",
  "verify",
  "visit",
  "terms",
] as const;

export type PlanningTaskId =
  (typeof PLANNING_TASK_IDS)[number];

export type PlanningSearch = {
  market: string;
  filters: DiscoveryFilters;
};

export type CloudPlanningState = {
  searches: PlanningSearch[];
  tasks: PlanningTaskId[];
};

export type PlanningMigrationResult = {
  searchesImported: number;
  tasksImported: number;
  backupKey: string | null;
  state: CloudPlanningState;
};

// ============================================
// 1. KULLANICI OTURUMU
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
// 2. VERİ DOĞRULAMA
// ============================================

export function validatePlanningFilters(
  value: unknown
): DiscoveryFilters | null {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  ) {
    return null;
  }

  const raw =
    value as Record<string, unknown>;

  const filters: DiscoveryFilters = {
    ...defaultFilters,
  };

  for (
    const key of Object.keys(
      defaultFilters
    ) as (keyof DiscoveryFilters)[]
  ) {
    const current = raw[key];

    if (
      typeof current !== "string" ||
      current.length > 120
    ) {
      return null;
    }

    filters[key] = current;
  }

  if (
    !["all", "yes", "no"].includes(
      filters.furnished
    ) ||

    !["rent", "total"].includes(
      filters.budgetMode
    ) ||

    ![
      "default",
      "price-asc",
      "price-desc",
      "size-asc",
      "size-desc",
    ].includes(filters.sort) ||

    invalidDiscovery(filters)
  ) {
    return null;
  }

  return filters;
}

export function validatePlanningSearch(
  value: unknown
): PlanningSearch | null {
  if (
    !value ||
    typeof value !== "object"
  ) {
    return null;
  }

  const raw =
    value as Record<string, unknown>;

  if (
    typeof raw.market !== "string" ||
    !raw.market.trim() ||
    raw.market.length > 80
  ) {
    return null;
  }

  const filters =
    validatePlanningFilters(
      raw.filters
    );

  if (!filters) {
    return null;
  }

  return {
    market: raw.market,
    filters,
  };
}

export function isPlanningTask(
  value: unknown
): value is PlanningTaskId {
  return (
    typeof value === "string" &&
    (
      PLANNING_TASK_IDS as readonly string[]
    ).includes(value)
  );
}

// Filtre alanlarının sırası farklı olsa
// bile aynı aramayı tanıyabilmek için
// standart bir anahtar oluştur.

export function planningSearchKey(
  search: PlanningSearch
): string {
  const filters =
    validatePlanningFilters(
      search.filters
    );

  return JSON.stringify({
    market: search.market,
    filters:
      filters ?? search.filters,
  });
}

// ============================================
// 3. SUPABASE VERİLERİNİ OKU
// ============================================

export async function getCloudPlanning(
  expectedUserId?: string
): Promise<CloudPlanningState> {
  const userId =
    await requireUser(expectedUserId);

  const searches: PlanningSearch[] = [];
  const tasks: PlanningTaskId[] = [];

  // Sayfalama kullanarak Supabase'in
  // satır döndürme sınırı nedeniyle
  // eski kayıtların atlanmasını önle.

  const pageSize = 100;
  let offset = 0;

  while (true) {
    const {
      data,
      error,
    } = await supabase
      .from("saved_searches")
      .select(
        "market,filters,created_at,id"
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

    const rows = data ?? [];

    for (const row of rows) {
      const search =
        validatePlanningSearch(row);

      if (search) {
        searches.push(search);
      }
    }

    if (
      rows.length < pageSize
    ) {
      break;
    }

    offset += pageSize;
  }

  const {
    data: taskRows,
    error: taskError,
  } = await supabase
    .from("planning_tasks")
    .select("task_id")
    .eq("user_id", userId);

  if (taskError) {
    throw new Error(
      taskError.message
    );
  }

  for (
    const row of taskRows ?? []
  ) {
    if (
      isPlanningTask(row.task_id) &&
      !tasks.includes(row.task_id)
    ) {
      tasks.push(row.task_id);
    }
  }

  await requireUser(userId);

  return {
    searches,
    tasks,
  };
}

// ============================================
// 4. ARAMA KAYDET
// ============================================

export async function saveCloudSearch(
  market: string,
  filters: DiscoveryFilters,
  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(expectedUserId);

  const search =
    validatePlanningSearch({
      market,
      filters,
    });

  if (!search) {
    throw new Error(
      "Arama filtreleri geçersiz."
    );
  }

  const current =
    await getCloudPlanning(userId);

  const exists =
    current.searches.some(
      (item) =>
        planningSearchKey(item) ===
        planningSearchKey(search)
    );

  // Aynı arama zaten mevcutsa
  // yeniden kayıt oluşturma.

  if (exists) {
    return true;
  }

  // Yeni kayıt için limit uygula.
  // Eski kayıtları otomatik olarak silme.

  if (
    current.searches.length >=
    PLANNING_SEARCH_LIMIT
  ) {
    throw new Error(
      "Kayıtlı arama sınırına ulaşıldı. Yeni arama eklemek için mevcut aramalardan birini kaldırmalısın."
    );
  }

  await requireUser(userId);

  const { error } =
    await supabase
      .from("saved_searches")
      .upsert(
        {
          user_id: userId,
          market: search.market,
          filters: search.filters,
        },
        {
          onConflict:
            "user_id,market,filters",

          ignoreDuplicates: true,
        }
      );

  if (error) {
    throw new Error(
      error.message
    );
  }

  return true;
}

// ============================================
// 5. BELİRLİ BİR ARAMAYI SİL
// ============================================

export async function removeCloudSearch(
  item: PlanningSearch,
  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(expectedUserId);

  const search =
    validatePlanningSearch(item);

  if (!search) {
    throw new Error(
      "Geçersiz arama kaydı."
    );
  }

  const { error } =
    await supabase
      .from("saved_searches")
      .delete()
      .eq("user_id", userId)
      .eq("market", search.market)
      .filter(
        "filters",
        "eq",
        JSON.stringify(search.filters)
      );

  if (error) {
    throw new Error(
      error.message
    );
  }

  return true;
}

// ============================================
// 6. TAŞINMA GÖREVLERİ
// ============================================

export async function setCloudTask(
  taskId: PlanningTaskId,
  completed: boolean,
  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(expectedUserId);

  if (!isPlanningTask(taskId)) {
    throw new Error(
      "Geçersiz görev."
    );
  }

  if (completed) {
    const { error } =
      await supabase
        .from("planning_tasks")
        .upsert(
          {
            user_id: userId,
            task_id: taskId,
          },
          {
            onConflict:
              "user_id,task_id",

            ignoreDuplicates: true,
          }
        );

    if (error) {
      throw new Error(
        error.message
      );
    }
  } else {
    const { error } =
      await supabase
        .from("planning_tasks")
        .delete()
        .eq("user_id", userId)
        .eq("task_id", taskId);

    if (error) {
      throw new Error(
        error.message
      );
    }
  }

  return true;
}

export async function toggleCloudTask(
  taskId: PlanningTaskId,
  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(expectedUserId);

  if (!isPlanningTask(taskId)) {
    throw new Error(
      "Geçersiz görev."
    );
  }

  const {
    data,
    error,
  } = await supabase
    .from("planning_tasks")
    .select("task_id")
    .eq("user_id", userId)
    .eq("task_id", taskId)
    .maybeSingle();

  if (error) {
    throw new Error(
      error.message
    );
  }

  return setCloudTask(
    taskId,
    !data,
    userId
  );
}

// Sadece mevcut kullanıcının
// taşınma kontrol listesini temizler.
// Diğer kullanıcıları veya tabloları etkilemez.

export async function clearCloudTasks(
  expectedUserId?: string
): Promise<boolean> {
  const userId =
    await requireUser(expectedUserId);

  const { error } =
    await supabase
      .from("planning_tasks")
      .delete()
      .eq("user_id", userId);

  if (error) {
    throw new Error(
      error.message
    );
  }

  return true;
}

// ============================================
// 7. ESKİ TARAYICI VERİLERİNİ OKU
// ============================================

export function parseLegacyPlanning(
  raw: string
): CloudPlanningState {
  const state: CloudPlanningState = {
    searches: [],
    tasks: [],
  };

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(
      "Eski planlama verisi okunamadı. Orijinal kayıt korunuyor."
    );
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error(
      "Eski planlama veri biçimi geçersiz."
    );
  }

  const value =
    parsed as Record<string, unknown>;

  const seen =
    new Set<string>();

  if (
    Array.isArray(value.searches)
  ) {
    // Migrasyon sırasında 20 kayıt
    // sınırını uygulama.
    // Hiçbir geçerli eski kaydı atlama.

    for (
      const item of value.searches
    ) {
      const search =
        validatePlanningSearch(
          item
        );

      if (!search) {
        continue;
      }

      const key =
        planningSearchKey(search);

      if (!seen.has(key)) {
        seen.add(key);

        state.searches.push(
          search
        );
      }
    }
  }

  if (
    Array.isArray(value.tasks)
  ) {
    for (
      const task of value.tasks
    ) {
      if (
        isPlanningTask(task) &&
        !state.tasks.includes(task)
      ) {
        state.tasks.push(task);
      }
    }
  }

  return state;
}

export function getLegacyPlanning():
  CloudPlanningState {
  if (
    typeof window === "undefined"
  ) {
    return {
      searches: [],
      tasks: [],
    };
  }

  const raw =
    window.localStorage.getItem(
      PLANNING_STORAGE_KEY
    );

  if (!raw) {
    return {
      searches: [],
      tasks: [],
    };
  }

  return parseLegacyPlanning(raw);
}

// ============================================
// 8. GÜVENLİ VERİ MİGRASYONU
// ============================================

export async function migrateLegacyPlanning(
  confirmed: boolean,
  expectedUserId: string
): Promise<PlanningMigrationResult> {
  if (
    typeof window === "undefined"
  ) {
    throw new Error(
      "Migrasyon tarayıcı üzerinden yapılmalıdır."
    );
  }

  // Ortak bilgisayarlarda başka bir
  // kullanıcıya ait kayıtların yanlış
  // hesaba taşınmasını önle.

  if (!confirmed) {
    throw new Error(
      "Veri aktarımı için kullanıcı onayı gerekiyor."
    );
  }

  const userId =
    await requireUser(expectedUserId);

  const raw =
    window.localStorage.getItem(
      PLANNING_STORAGE_KEY
    );

  if (!raw) {
    return {
      searchesImported: 0,
      tasksImported: 0,
      backupKey: null,

      state:
        await getCloudPlanning(
          userId
        ),
    };
  }

  // Her migrasyondan önce orijinal
  // verinin değişmeden yedeğini oluştur.

  const backupKey =
    `${PLANNING_STORAGE_KEY}:backup:${userId}:${Date.now()}`;

  window.localStorage.setItem(
    backupKey,
    raw
  );

  // Yedek oluşturulamadıysa
  // Supabase aktarımını başlatma.

  if (
    window.localStorage.getItem(
      backupKey
    ) !== raw
  ) {
    throw new Error(
      "Yerel yedek doğrulanamadı. Veri aktarımı durduruldu."
    );
  }

  const legacy =
    parseLegacyPlanning(raw);

  const before =
    await getCloudPlanning(userId);

  const existingSearches =
    new Set(
      before.searches.map(
        planningSearchKey
      )
    );

  const existingTasks =
    new Set(before.tasks);

  const searchesToImport =
    legacy.searches.filter(
      (search) =>
        !existingSearches.has(
          planningSearchKey(search)
        )
    );

  const tasksToImport =
    legacy.tasks.filter(
      (task) =>
        !existingTasks.has(task)
    );

  // ==========================================
  // Kayıtlı aramaları birleştir.
  // Eski Supabase kayıtlarını değiştirme.
  // ==========================================

  const batchSize = 50;

  for (
    let offset = 0;
    offset < searchesToImport.length;
    offset += batchSize
  ) {
    await requireUser(userId);

    const batch =
      searchesToImport.slice(
        offset,
        offset + batchSize
      );

    const { error } =
      await supabase
        .from("saved_searches")
        .upsert(
          batch.map((search) => ({
            user_id: userId,
            market: search.market,
            filters: search.filters,
          })),
          {
            onConflict:
              "user_id,market,filters",

            ignoreDuplicates: true,
          }
        );

    if (error) {
      throw new Error(
        `Arama aktarımı tamamlanamadı: ${error.message}`
      );
    }
  }

  // ==========================================
  // Taşınma görevlerini birleştir.
  // Mevcut tamamlanmış görevleri koru.
  // ==========================================

  if (
    tasksToImport.length > 0
  ) {
    await requireUser(userId);

    const { error } =
      await supabase
        .from("planning_tasks")
        .upsert(
          tasksToImport.map(
            (taskId) => ({
              user_id: userId,
              task_id: taskId,
            })
          ),
          {
            onConflict:
              "user_id,task_id",

            ignoreDuplicates: true,
          }
        );

    if (error) {
      throw new Error(
        `Görev aktarımı tamamlanamadı: ${error.message}`
      );
    }
  }

  // ==========================================
  // 9. AKTARILAN VERİLERİ DOĞRULA
  // ==========================================

  const after =
    await getCloudPlanning(
      userId
    );

  const cloudSearchKeys =
    new Set(
      after.searches.map(
        planningSearchKey
      )
    );

  const allSearchesSaved =
    legacy.searches.every(
      (search) =>
        cloudSearchKeys.has(
          planningSearchKey(search)
        )
    );

  const allTasksSaved =
    legacy.tasks.every(
      (task) =>
        after.tasks.includes(task)
    );

  if (
    !allSearchesSaved ||
    !allTasksSaved
  ) {
    throw new Error(
      "Aktarım doğrulanamadı. Orijinal veriler ve yerel yedek korunuyor."
    );
  }

  await requireUser(userId);

  // Başarılı aktarımı hesaba özel
  // bir kayıtla işaretle.

  const migrationKey =
    `${PLANNING_STORAGE_KEY}:migrated:${userId}`;

  window.localStorage.setItem(
    migrationKey,

    JSON.stringify({
      version: 1,

      completedAt:
        new Date().toISOString(),

      backupKey,

      searchesImported:
        searchesToImport.length,

      tasksImported:
        tasksToImport.length,
    })
  );

  // ÖNEMLİ:
  // Orijinal localStorage verisini silme.
  // Yedek veriyi silme.
  // Mevcut Supabase kayıtlarını silme.

  return {
    searchesImported:
      searchesToImport.length,

    tasksImported:
      tasksToImport.length,

    backupKey,

    state: after,
  };
}

// ============================================
// 10. MİGRASYON DURUMUNU KONTROL ET
// ============================================

export function hasMigratedPlanning(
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
        `${PLANNING_STORAGE_KEY}:migrated:${userId}`
      );

    if (!raw) {
      return false;
    }

    const value =
      JSON.parse(raw);

    return (
      value.version === 1 &&
      typeof value.completedAt ===
        "string"
    );
  } catch {
    return false;
  }
}
