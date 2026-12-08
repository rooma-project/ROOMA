
"use client";

import { useSyncExternalStore } from "react";

import { supabase } from "@/lib/supabase/client";

import type {
  DiscoveryFilters,
} from "./roomDiscovery";

import {
  PLANNING_STORAGE_KEY,
  PLANNING_SEARCH_LIMIT,

  validatePlanningFilters,
  validatePlanningSearch,
  isPlanningTask,
  planningSearchKey,
  parseLegacyPlanning,

  getCloudPlanning,
  saveCloudSearch,
  removeCloudSearch,
  setCloudTask,
  clearCloudTasks,

  migrateLegacyPlanning,
  hasMigratedPlanning,

  type PlanningTaskId,
  type PlanningSearch,
  type CloudPlanningState,
} from "@/lib/supabase/planning";

// ============================================
// 1. VERİ MODELLERİ
// ============================================

export type TaskId = PlanningTaskId;

export type SavedSearch = PlanningSearch;

export type PlanningState = CloudPlanningState;

export type PlanningMode =
  | "loading"
  | "guest"
  | "cloud";

export type PlanningSnapshot =
  PlanningState & {
    mode: PlanningMode;

    userId: string | null;

    loading: boolean;

    busy: boolean;

    error: string | null;

    migrationAvailable: boolean;

    migrating: boolean;

    legacySearchCount: number;

    legacyTaskCount: number;
  };

const key = PLANNING_STORAGE_KEY;

const event = "rooma:planning-change";

const empty = '{"searches":[],"tasks":[]}';

const initialSnapshot: PlanningSnapshot = {
  searches: [],
  tasks: [],

  mode: "loading",

  userId: null,

  loading: true,

  busy: false,

  error: null,

  migrationAvailable: false,

  migrating: false,

  legacySearchCount: 0,

  legacyTaskCount: 0,
};

let current: PlanningSnapshot =
  initialSnapshot;

let generation = 0;

let started = false;

let authKnown = false;

let authUserId: string | null = null;

let stopAuth: (() => void) | null =
  null;

let authTimer: ReturnType<
  typeof setTimeout
> | null = null;

const listeners =
  new Set<() => void>();

// ============================================
// 2. MEVCUT FRONTEND API FONKSİYONLARI
// ============================================

// Frontend v2.2'nin mevcut veri doğrulama
// fonksiyonlarıyla uyumluluk korunur.

export function validFilters(
  value: unknown
): DiscoveryFilters | null {
  return validatePlanningFilters(value);
}

export function parsePlanning(
  raw: string
): PlanningState {
  try {
    return parseLegacyPlanning(raw);
  } catch {
    return {
      searches: [],
      tasks: [],
    };
  }
}

export function searchKey(
  item: SavedSearch
): string {
  return planningSearchKey(item);
}

// ============================================
// 3. REACT STORE YÖNETİMİ
// ============================================

function publish(
  patch: Partial<PlanningSnapshot>
) {
  current = {
    ...current,
    ...patch,
  };

  for (const listener of listeners) {
    listener();
  }
}

function snapshot(): PlanningSnapshot {
  return current;
}

function serverSnapshot(): PlanningSnapshot {
  return initialSnapshot;
}

function errorMessage(
  reason: unknown
): string {
  if (reason instanceof Error) {
    return reason.message;
  }

  if (
    reason &&
    typeof reason === "object" &&
    "message" in reason
  ) {
    return String(reason.message);
  }

  return "Planning operation failed.";
}

function isCurrent(
  token: number,
  userId: string | null
) {
  return (
    started &&
    generation === token &&
    authKnown &&
    authUserId === userId
  );
}

// ============================================
// 4. MEVCUT LOCALSTORAGE VERİLERİ
// ============================================

// Orijinal frontend v2.2 anahtarı
// değiştirilmiyor.

function readLocalPlanning(): PlanningState {
  if (
    typeof window === "undefined"
  ) {
    return {
      searches: [],
      tasks: [],
    };
  }

  const raw =
    window.localStorage.getItem(key);

  if (!raw) {
    return {
      searches: [],
      tasks: [],
    };
  }

  // Bozuk veri varsa sessizce
  // üzerine yazılmasını önle.

  return parseLegacyPlanning(raw);
}

// İlk yerel değişiklikten önce
// eski kaydın ayrı yedeğini koru.

function preserveLocalBackup(
  raw: string | null
) {
  if (
    typeof window === "undefined" ||
    raw === null
  ) {
    return;
  }

  const backupKey =
    `${key}:original-backup`;

  if (
    window.localStorage.getItem(
      backupKey
    ) !== null
  ) {
    return;
  }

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
      "Original planning backup could not be verified."
    );
  }
}

function changeLocal(
  transform: (
    state: PlanningState
  ) => PlanningState
): PlanningState {
  if (
    typeof window === "undefined"
  ) {
    throw new Error(
      "Local planning is unavailable."
    );
  }

  const raw =
    window.localStorage.getItem(key);

  const previous =
    parseLegacyPlanning(raw ?? empty);

  const next =
    transform(previous);

  preserveLocalBackup(raw);

  const serialized =
    JSON.stringify(next);

  window.localStorage.setItem(
    key,
    serialized
  );

  if (
    window.localStorage.getItem(
      key
    ) !== serialized
  ) {
    throw new Error(
      "Local planning data could not be saved."
    );
  }

  window.dispatchEvent(
    new Event(event)
  );

  return next;
}

// ============================================
// 5. ESKİ VERİ AKTARIMI DURUMU
// ============================================

function migrationInfo(
  userId: string
): Pick<
  PlanningSnapshot,
  | "migrationAvailable"
  | "legacySearchCount"
  | "legacyTaskCount"
> {
  try {
    const local =
      readLocalPlanning();

    const migrated =
      hasMigratedPlanning(userId);

    return {
      migrationAvailable:
        !migrated &&
        (
          local.searches.length > 0 ||
          local.tasks.length > 0
        ),

      legacySearchCount:
        local.searches.length,

      legacyTaskCount:
        local.tasks.length,
    };
  } catch {
    // Yerel veri okunamıyorsa
    // orijinal kayıt değiştirilmez.

    return {
      migrationAvailable: false,

      legacySearchCount: 0,

      legacyTaskCount: 0,
    };
  }
}

// ============================================
// 6. GÜNCEL OTURUMA AİT VERİLERİ YÜKLE
// ============================================

async function loadPlanning(
  token: number,
  userId: string | null
) {
  if (
    !isCurrent(token, userId)
  ) {
    return;
  }

  try {
    if (!userId) {
      // Misafir kullanıcı:
      // mevcut yerel kayıtları kullan.

      const local =
        readLocalPlanning();

      if (
        !isCurrent(token, null)
      ) {
        return;
      }

      publish({
        ...local,

        mode: "guest",

        userId: null,

        loading: false,

        error: null,

        migrationAvailable: false,

        legacySearchCount: 0,

        legacyTaskCount: 0,
      });

      return;
    }

    // Giriş yapmış kullanıcı:
    // sadece kendi Supabase kayıtlarını oku.

    const cloud =
      await getCloudPlanning(
        userId
      );

    if (
      !isCurrent(token, userId)
    ) {
      return;
    }

    publish({
      ...cloud,

      ...migrationInfo(userId),

      mode: "cloud",

      userId,

      loading: false,

      error: null,
    });
  } catch (reason) {
    if (
      !isCurrent(token, userId)
    ) {
      return;
    }

    publish({
      loading: false,

      error: errorMessage(reason),
    });
  }
}

// ============================================
// 7. SUPABASE OTURUM YÖNETİMİ
// ============================================

function activateUser(
  userId: string | null
) {
  if (
    authKnown &&
    authUserId === userId
  ) {
    return;
  }

  authKnown = true;

  authUserId = userId;

  const token = ++generation;

  if (authTimer !== null) {
    clearTimeout(authTimer);

    authTimer = null;
  }

  // Hesap değiştiğinde önceki hesaba
  // ait bilgiler ekrandan hemen kaldırılır.

  publish({
    ...initialSnapshot,

    mode:
      userId ? "cloud" : "guest",

    userId,

    loading: true,
  });

  // Supabase auth callback'i içinde
  // doğrudan asenkron Supabase çağrısı yapma.

  authTimer = setTimeout(() => {
    authTimer = null;

    void loadPlanning(
      token,
      userId
    );
  }, 0);
}

// ============================================
// 8. TARAYICI DEĞİŞİKLİKLERİNİ DİNLE
// ============================================

function syncLocalPlanning() {
  if (
    !authKnown ||
    current.loading ||
    current.busy
  ) {
    return;
  }

  if (
    current.mode === "guest"
  ) {
    try {
      publish({
        ...readLocalPlanning(),

        error: null,
      });
    } catch (reason) {
      publish({
        error: errorMessage(reason),
      });
    }

    return;
  }

  if (
    current.mode === "cloud" &&
    current.userId
  ) {
    // Yerel veriler cloud hesabına
    // otomatik olarak birleştirilmez.

    publish(
      migrationInfo(
        current.userId
      )
    );
  }
}

function handleStorage(
  storageEvent: StorageEvent
) {
  if (
    storageEvent.key === key ||

    storageEvent.key === null ||

    storageEvent.key?.startsWith(
      `${key}:migrated:`
    )
  ) {
    syncLocalPlanning();
  }
}

function handleFocus() {
  if (
    current.mode === "cloud" &&
    !current.busy &&
    !current.loading &&
    current.userId
  ) {
    void refreshPlanning();

    return;
  }

  syncLocalPlanning();
}

// ============================================
// 9. STORE BAŞLATMA VE TEMİZLEME
// ============================================

function start() {
  if (
    started ||
    typeof window === "undefined"
  ) {
    return;
  }

  started = true;

  authKnown = false;

  authUserId = null;

  window.addEventListener(
    "storage",
    handleStorage
  );

  window.addEventListener(
    event,
    syncLocalPlanning
  );

  window.addEventListener(
    "focus",
    handleFocus
  );

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(
    (_authEvent, session) => {
      if (!started) {
        return;
      }

      activateUser(
        session?.user.id ?? null
      );
    }
  );

  stopAuth = () => {
    subscription.unsubscribe();
  };
}

function stop() {
  if (!started) {
    return;
  }

  started = false;

  generation += 1;

  authKnown = false;

  authUserId = null;

  if (authTimer !== null) {
    clearTimeout(authTimer);

    authTimer = null;
  }

  stopAuth?.();

  stopAuth = null;

  window.removeEventListener(
    "storage",
    handleStorage
  );

  window.removeEventListener(
    event,
    syncLocalPlanning
  );

  window.removeEventListener(
    "focus",
    handleFocus
  );

  current = initialSnapshot;
}

function subscribe(
  notify: () => void
) {
  listeners.add(notify);

  start();

  return () => {
    listeners.delete(notify);

    if (
      listeners.size === 0
    ) {
      stop();
    }
  };
}

export function usePlanning():
  PlanningSnapshot {
  return useSyncExternalStore(
    subscribe,
    snapshot,
    serverSnapshot
  );
}

// ============================================
// 10. VERİLERİ YENİDEN YÜKLE
// ============================================

export async function refreshPlanning():
  Promise<boolean> {
  if (
    !started ||
    !authKnown ||
    current.busy ||
    current.loading
  ) {
    return false;
  }

  const token = generation;

  const userId = authUserId;

  publish({
    loading: true,

    error: null,
  });

  await loadPlanning(
    token,
    userId
  );

  return (
    isCurrent(token, userId) &&
    !current.error
  );
}

// ============================================
// 11. GÜVENLİ KAYIT İŞLEMİ
// ============================================

// Bütün kayıt işlemlerini tek
// mekanizma üzerinden yönet.

async function mutatePlanning(
  localOperation: (
    state: PlanningState
  ) => PlanningState,

  cloudOperation: (
    userId: string
  ) => Promise<boolean>
): Promise<boolean> {
  if (
    !started ||
    !authKnown ||
    current.loading ||
    current.busy
  ) {
    return false;
  }

  const token = generation;

  const userId = authUserId;

  publish({
    busy: true,

    error: null,
  });

  try {
    if (!userId) {
      const next =
        changeLocal(
          localOperation
        );

      if (
        !isCurrent(token, null)
      ) {
        return false;
      }

      publish(next);

      return true;
    }

    const success =
      await cloudOperation(
        userId
      );

    if (!success) {
      throw new Error(
        "Planning data could not be saved."
      );
    }

    if (
      !isCurrent(token, userId)
    ) {
      return false;
    }

    // Supabase kayıt işlemi sonrasında
    // verileri yeniden okuyarak doğrula.

    const cloud =
      await getCloudPlanning(
        userId
      );

    if (
      !isCurrent(token, userId)
    ) {
      return false;
    }

    publish({
      ...cloud,

      ...migrationInfo(userId),
    });

    return true;
  } catch (reason) {
    if (
      isCurrent(token, userId)
    ) {
      publish({
        error:
          errorMessage(reason),
      });
    }

    return false;
  } finally {
    if (
      isCurrent(token, userId)
    ) {
      publish({
        busy: false,
      });
    }
  }
}

// ============================================
// 12. KAYITLI ARAMA OLUŞTUR
// ============================================

export async function saveSearch(
  market: string,

  filters: DiscoveryFilters
): Promise<boolean> {
  const checked =
    validatePlanningSearch({
      market,
      filters,
    });

  if (!checked) {
    return false;
  }

  return mutatePlanning(
    (state) => {
      const exists =
        state.searches.some(
          (item) =>
            searchKey(item) ===
            searchKey(checked)
        );

      // Mevcut kayıtları silme.
      // Limit doluysa yalnızca yeni
      // aramanın eklenmesini engelle.

      if (
        !exists &&
        state.searches.length >=
          PLANNING_SEARCH_LIMIT
      ) {
        throw new Error(
          "Saved search limit reached."
        );
      }

      return {
        ...state,

        searches: [
          checked,

          ...state.searches.filter(
            (item) =>
              searchKey(item) !==
              searchKey(checked)
          ),
        ],
      };
    },

    (userId) =>
      saveCloudSearch(
        checked.market,

        checked.filters,

        userId
      )
  );
}

// ============================================
// 13. KAYITLI ARAMAYI KALDIR
// ============================================

export async function removeSearch(
  item: SavedSearch
): Promise<boolean> {
  const checked =
    validatePlanningSearch(item);

  if (!checked) {
    return false;
  }

  return mutatePlanning(
    (state) => ({
      ...state,

      searches:
        state.searches.filter(
          (search) =>
            searchKey(search) !==
            searchKey(checked)
        ),
    }),

    (userId) =>
      removeCloudSearch(
        checked,

        userId
      )
  );
}

// ============================================
// 14. TAŞINMA GÖREV DURUMUNU DEĞİŞTİR
// ============================================

export async function toggleTask(
  id: TaskId
): Promise<boolean> {
  if (
    !isPlanningTask(id)
  ) {
    return false;
  }

  // Kullanıcının ekranda gördüğü
  // durumun tersini kaydet.

  const completed =
    !current.tasks.includes(id);

  return mutatePlanning(
    (state) => ({
      ...state,

      tasks: completed
        ? [
            ...state.tasks.filter(
              (task) =>
                task !== id
            ),

            id,
          ]

        : state.tasks.filter(
            (task) =>
              task !== id
          ),
    }),

    (userId) =>
      setCloudTask(
        id,

        completed,

        userId
      )
  );
}

// ============================================
// 15. TAŞINMA KONTROL LİSTESİNİ TEMİZLE
// ============================================

export async function clearTasks():
  Promise<boolean> {
  // Yalnızca kullanıcı tarafından
  // açıkça çağrıldığında çalışır.

  return mutatePlanning(
    (state) => ({
      ...state,

      tasks: [],
    }),

    (userId) =>
      clearCloudTasks(
        userId
      )
  );
}

// ============================================
// 16. ESKİ VERİLERİ HESABA AKTAR
// ============================================

export async function importLegacyPlanning(
  confirmed: boolean
): Promise<boolean> {
  if (
    !confirmed ||

    current.mode !== "cloud" ||

    !current.userId ||

    !current.migrationAvailable ||

    current.loading ||

    current.busy ||

    current.migrating
  ) {
    return false;
  }

  const token = generation;

  const userId = current.userId;

  publish({
    busy: true,

    migrating: true,

    error: null,
  });

  try {
    // Önceki dosyada hazırladığımız
    // güvenli migrasyon fonksiyonunu kullan.

    const result =
      await migrateLegacyPlanning(
        confirmed,

        userId
      );

    if (
      !isCurrent(token, userId)
    ) {
      return false;
    }

    publish({
      ...result.state,

      ...migrationInfo(userId),
    });

    return true;
  } catch (reason) {
    if (
      isCurrent(token, userId)
    ) {
      publish({
        error:
          errorMessage(reason),

        ...migrationInfo(userId),
      });
    }

    return false;
  } finally {
    if (
      isCurrent(token, userId)
    ) {
      publish({
        busy: false,

        migrating: false,
      });
    }
  }
}

// ============================================
// 17. KİRA PAYLAŞIMI HESAPLAMA
// ============================================

// Frontend v2.2'nin orijinal
// hesaplama fonksiyonu korunuyor.
//
// Bu işlem kişisel kayıt oluşturmadığı
// için Supabase sorgusu gerektirmez.

export function splitCosts(
  rent: number,

  utilities: number,

  people: number,

  months: number
) {
  if (
    ![rent, utilities].every(
      (value) =>
        Number.isFinite(value) &&
        value >= 0
    ) ||

    !Number.isInteger(people) ||

    people < 1 ||

    people > 8 ||

    !Number.isInteger(months) ||

    months < 1 ||

    months > 12
  ) {
    return null;
  }

  const monthly =
    rent + utilities;

  return {
    monthly,

    perPerson:
      monthly / people,

    stay:
      monthly * months,
  };
}
