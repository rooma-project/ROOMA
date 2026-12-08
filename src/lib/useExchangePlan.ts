
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { supabase } from "@/lib/supabase/client";

import {
  EXCHANGE_KEY,
  blankExchangePlan,
  type ExchangePlan,
} from "@/lib/exchangePlan";

import {
  getCloudExchangePlan,
  saveCloudExchangePlan,
  resetCloudExchangePlan,

  getExchangeBackups,
  restoreExchangeBackup,

  getLocalExchangePlan,
  saveLocalExchangePlan,
  resetLocalExchangePlan,

  exchangeMigrationAvailable,
  migrateLegacyExchange,
  getLegacyExchangePlan,
  normalizeExchangePlan,

  type CloudExchangePlan,
  type ExchangeBackup,
  type ExchangeMigrationResult,
} from "@/lib/supabase/exchange";

// ============================================
// 1. EXCHANGE STORE VERİ MODELLERİ
// ============================================

export type ExchangeMode =
  | "loading"
  | "guest"
  | "cloud";

export type ExchangeAction =
  | "save"
  | "reset"
  | "import"
  | "restore"
  | null;

export type ExchangeSnapshot = {
  mode: ExchangeMode;

  userId: string | null;

  plan: ExchangePlan;

  cloudPlan: CloudExchangePlan | null;

  backups: ExchangeBackup[];

  legacyPlan: ExchangePlan | null;

  migrationAvailable: boolean;

  migrationStatus:
    ExchangeMigrationResult["status"] | null;

  loading: boolean;

  busy: boolean;

  action: ExchangeAction;

  error: string | null;

  notice: string | null;
};

type AuthContext = {
  generation: number;

  userId: string | null;
};

type ExchangePatch =
  Partial<ExchangeSnapshot>;

// ============================================
// 2. BAŞLANGIÇ DURUMU
// ============================================

function initialState():
  ExchangeSnapshot {
  return {
    mode: "loading",

    userId: null,

    plan: blankExchangePlan(),

    cloudPlan: null,

    backups: [],

    legacyPlan: null,

    migrationAvailable: false,

    migrationStatus: null,

    loading: true,

    busy: false,

    action: null,

    error: null,

    notice: null,
  };
}

function errorMessage(
  reason: unknown
): string {
  if (
    reason instanceof Error
  ) {
    return reason.message;
  }

  if (
    reason &&
    typeof reason === "object" &&
    "message" in reason
  ) {
    return String(
      reason.message
    );
  }

  return "Exchange operation failed.";
}

// Plan nesnesinin referanslarını ayır.
// Formdaki değişikliklerin kayıtlı planı
// yanlışlıkla değiştirmesini engelle.

function copyPlan(
  plan: ExchangePlan
): ExchangePlan {
  return {
    ...plan,

    dates: {
      ...plan.dates,
    },
  };
}

// ============================================
// 3. YEREL MİGRASYON DURUMU
// ============================================

function migrationInfo(
  userId: string
): Pick<
  ExchangeSnapshot,
  "legacyPlan" | "migrationAvailable"
> {
  try {
    const available =
      exchangeMigrationAvailable(
        userId
      );

    return {
      migrationAvailable:
        available,

      legacyPlan:
        available
          ? getLegacyExchangePlan()
          : null,
    };
  } catch {
    // Tarayıcı verileri okunamıyorsa
    // orijinal kayıt değiştirilmez.

    return {
      migrationAvailable: false,

      legacyPlan: null,
    };
  }
}

// ============================================
// 4. EXCHANGE REACT HOOK
// ============================================

export function useExchangePlan() {
  const [state, setState] =
    useState<ExchangeSnapshot>(
      initialState
    );

  const stateRef =
    useRef<ExchangeSnapshot>(
      state
    );

  const mounted =
    useRef(false);

  const authKnown =
    useRef(false);

  const generation =
    useRef(0);

  const userIdRef =
    useRef<string | null>(null);

  // React state ve güncel referansı
  // birlikte güncelle.

  const publish = useCallback(
    (patch: ExchangePatch) => {
      if (!mounted.current) {
        return;
      }

      const next = {
        ...stateRef.current,

        ...patch,
      };

      stateRef.current = next;

      setState(next);
    },

    []
  );

  // ==========================================
  // 5. OTURUM DEĞİŞİKLİĞİ KONTROLÜ
  // ==========================================

  const isCurrent = useCallback(
    (context: AuthContext) => {
      return (
        mounted.current &&

        authKnown.current &&

        generation.current ===
          context.generation &&

        userIdRef.current ===
          context.userId
      );
    },

    []
  );

  const getContext = useCallback(
    (): AuthContext => ({
      generation:
        generation.current,

      userId:
        userIdRef.current,
    }),

    []
  );

  // ==========================================
  // 6. EXCHANGE VERİLERİNİ YÜKLE
  // ==========================================

  const loadPlan = useCallback(
    async (
      context: AuthContext
    ): Promise<boolean> => {
      if (
        !isCurrent(context)
      ) {
        return false;
      }

      try {
        // ====================================
        // MİSAFİR KULLANICI
        // ====================================

        if (!context.userId) {
          const local =
            getLocalExchangePlan();

          if (
            !isCurrent(context)
          ) {
            return false;
          }

          publish({
            mode: "guest",

            userId: null,

            plan: copyPlan(local),

            cloudPlan: null,

            backups: [],

            legacyPlan: null,

            migrationAvailable: false,

            loading: false,

            error: null,
          });

          return true;
        }

        // ====================================
        // SUPABASE KULLANICISI
        // ====================================

        const cloud =
          await getCloudExchangePlan(
            context.userId
          );

        if (
          !isCurrent(context)
        ) {
          return false;
        }

        // Aktif plan yüklendiyse
        // ekranda göster.
        // Yedek sorgusunun başarısız olması
        // aktif planı gizlememeli.

        publish({
          mode: "cloud",

          userId:
            context.userId,

          cloudPlan: cloud,

          plan: copyPlan(
            cloud?.plan ??
              blankExchangePlan()
          ),

          ...migrationInfo(
            context.userId
          ),

          error: null,
        });

        const backups =
          await getExchangeBackups(
            context.userId
          );

        if (
          !isCurrent(context)
        ) {
          return false;
        }

        publish({
          backups,

          loading: false,

          error: null,
        });

        return true;
      } catch (reason) {
        if (
          isCurrent(context)
        ) {
          publish({
            loading: false,

            error:
              errorMessage(reason),
          });
        }

        return false;
      }
    },

    [
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 7. SUPABASE AUTH BAĞLANTISI
  // ==========================================

  useEffect(() => {
    mounted.current = true;

    authKnown.current = false;

    userIdRef.current = null;

    generation.current += 1;

    publish(
      initialState()
    );

    let timer:
      ReturnType<typeof setTimeout>
      | null = null;

    let active = true;

    function activateUser(
      userId: string | null
    ) {
      if (!active) {
        return;
      }

      // Token yenilemelerinde
      // gereksiz veri yüklemesi yapma.

      if (
        authKnown.current &&

        userIdRef.current === userId
      ) {
        return;
      }

      authKnown.current = true;

      userIdRef.current = userId;

      generation.current += 1;

      if (timer !== null) {
        clearTimeout(timer);

        timer = null;
      }

      const context =
        getContext();

      // Önceki hesaba ait planları
      // ve yedekleri ekrandan kaldır.

      publish({
        ...initialState(),

        mode:
          userId
            ? "cloud"
            : "guest",

        userId,

        loading: true,
      });

      // Auth callback'i içerisinde
      // doğrudan Supabase sorgusu yapma.

      timer = setTimeout(() => {
        timer = null;

        if (active) {
          void loadPlan(context);
        }
      }, 0);
    }

    const {
      data: { subscription },
    } =
      supabase.auth.onAuthStateChange(
        (_event, session) => {
          activateUser(
            session?.user.id ?? null
          );
        }
      );

    // ========================================
    // 8. LOCALSTORAGE DEĞİŞİKLİKLERİNİ DİNLE
    // ========================================

    function handleStorage(
      event: StorageEvent
    ) {
      if (
        event.key !== null &&

        event.key !== EXCHANGE_KEY &&

        !event.key.startsWith(
          `${EXCHANGE_KEY}:migrated:`
        )
      ) {
        return;
      }

      const current =
        stateRef.current;

      if (
        !active ||

        !authKnown.current ||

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
            plan: copyPlan(
              getLocalExchangePlan()
            ),

            error: null,
          });
        } catch (reason) {
          publish({
            error:
              errorMessage(reason),
          });
        }

        return;
      }

      if (
        current.mode === "cloud" &&

        current.userId
      ) {
        // Yerel değişiklikler aktif
        // Supabase planının üzerine yazılmaz.

        publish(
          migrationInfo(
            current.userId
          )
        );
      }
    }

    window.addEventListener(
      "storage",
      handleStorage
    );

    // React Strict Mode ve bileşen
    // kapanışı için kaynakları temizle.

    return () => {
      active = false;

      mounted.current = false;

      authKnown.current = false;

      generation.current += 1;

      if (timer !== null) {
        clearTimeout(timer);
      }

      subscription.unsubscribe();

      window.removeEventListener(
        "storage",

        handleStorage
      );
    };
  }, [
    getContext,
    loadPlan,
    publish,
  ]);

  // ==========================================
  // 9. MANUEL VERİ YENİLEME
  // ==========================================

  const refresh = useCallback(
    async (): Promise<boolean> => {
      const current =
        stateRef.current;

      if (
        !mounted.current ||

        !authKnown.current ||

        current.loading ||

        current.busy
      ) {
        return false;
      }

      const context =
        getContext();

      publish({
        loading: true,

        error: null,

        notice: null,
      });

      return loadPlan(context);
    },

    [
      getContext,
      loadPlan,
      publish,
    ]
  );

  // ==========================================
  // 10. ORTAK KAYIT İŞLEMİ MEKANİZMASI
  // ==========================================

  const runAction = useCallback(
    async (
      action: Exclude<
        ExchangeAction,
        null
      >,

      operation: (
        context: AuthContext,

        previous: ExchangeSnapshot
      ) => Promise<ExchangePatch>
    ): Promise<boolean> => {
      const previous =
        stateRef.current;

      if (
        !mounted.current ||

        !authKnown.current ||

        previous.loading ||

        previous.busy
      ) {
        return false;
      }

      const context =
        getContext();

      publish({
        busy: true,

        action,

        error: null,

        notice: null,
      });

      try {
        const patch =
          await operation(
            context,

            previous
          );

        if (
          !isCurrent(context)
        ) {
          return false;
        }

        publish(patch);

        return true;
      } catch (reason) {
        if (
          isCurrent(context)
        ) {
          publish({
            error:
              errorMessage(reason),
          });
        }

        return false;
      } finally {
        if (
          isCurrent(context)
        ) {
          publish({
            busy: false,

            action: null,
          });
        }
      }
    },

    [
      getContext,
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 11. YEDEKLERİ YENİDEN OKU
  // ==========================================

  const reloadBackups = useCallback(
    async (
      context: AuthContext
    ): Promise<ExchangePatch> => {
      if (!context.userId) {
        return {
          backups: [],
        };
      }

      try {
        const backups =
          await getExchangeBackups(
            context.userId
          );

        return {
          backups,
        };
      } catch (reason) {
        // Asıl kayıt başarıyla tamamlandıysa
        // yedek listesinin yüklenememesi
        // kayıt işlemini başarısız göstermesin.

        return {
          error:
            errorMessage(reason),
        };
      }
    },

    []
  );

  // ==========================================
  // 12. EXCHANGE PLANINI KAYDET
  // ==========================================

  const savePlan = useCallback(
    async (
      plan: ExchangePlan
    ): Promise<boolean> => {
      const checked =
        normalizeExchangePlan(
          plan
        );

      if (!checked) {
        publish({
          error:
            "Invalid Exchange plan.",
        });

        return false;
      }

      return runAction(
        "save",

        async (
          context,

          previous
        ) => {
          // ==================================
          // MİSAFİR KULLANICI
          // ==================================

          if (!context.userId) {
            const success =
              saveLocalExchangePlan(
                checked
              );

            if (!success) {
              throw new Error(
                "Local Exchange plan could not be saved."
              );
            }

            return {
              plan: copyPlan(
                checked
              ),

              notice: "saved",
            };
          }

          // ==================================
          // SUPABASE KULLANICISI
          // ==================================

          const saved =
            await saveCloudExchangePlan(
              checked,

              context.userId,

              previous.cloudPlan
                ?.updatedAt ?? null
            );

          if (
            !isCurrent(context)
          ) {
            return {};
          }

          // Kaydedilen planı önce
          // güncel store durumuna aktar.

          publish({
            plan: copyPlan(
              saved.plan
            ),

            cloudPlan: saved,

            ...migrationInfo(
              context.userId
            ),

            notice: "saved",
          });

          const backupPatch =
            await reloadBackups(
              context
            );

          return {
            ...backupPatch,
          };
        }
      );
    },

    [
      isCurrent,
      publish,
      reloadBackups,
      runAction,
    ]
  );

  // ==========================================
  // 13. EXCHANGE PLANINI SIFIRLA
  // ==========================================

  const resetPlan = useCallback(
    async (
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "reset",

        async (
          context,

          previous
        ) => {
          // Misafir kullanıcının
          // eski planı yerel olarak yedeklenir.

          if (!context.userId) {
            const success =
              resetLocalExchangePlan(
                confirmed
              );

            if (!success) {
              throw new Error(
                "Local Exchange plan could not be reset."
              );
            }

            return {
              plan:
                blankExchangePlan(),

              notice: "reset",
            };
          }

          // Aktif plan yoksa yeni oluşturulmuş
          // bir planı yanlışlıkla silme.

          if (!previous.cloudPlan) {
            const current =
              await getCloudExchangePlan(
                context.userId
              );

            if (current) {
              throw new Error(
                "Exchange plan changed. Refresh before resetting."
              );
            }

            return {
              plan:
                blankExchangePlan(),

              cloudPlan: null,

              notice: "reset",
            };
          }

          // Önceki aktif plan backend
          // fonksiyonunda yedeklenir.

          const success =
            await resetCloudExchangePlan(
              confirmed,

              context.userId,

              previous.cloudPlan.updatedAt
            );

          if (!success) {
            throw new Error(
              "Exchange plan could not be reset."
            );
          }

          if (
            !isCurrent(context)
          ) {
            return {};
          }

          publish({
            plan:
              blankExchangePlan(),

            cloudPlan: null,

            ...migrationInfo(
              context.userId
            ),

            notice: "reset",
          });

          const backupPatch =
            await reloadBackups(
              context
            );

          return {
            ...backupPatch,
          };
        }
      );
    },

    [
      isCurrent,
      publish,
      reloadBackups,
      runAction,
    ]
  );

  // ==========================================
  // 14. ESKİ EXCHANGE PLANINI AKTAR
  // ==========================================

  const importLegacy = useCallback(
    async (
      confirmed: boolean,

      confirmedUserId: string
    ): Promise<boolean> => {
      const current =
        stateRef.current;

      if (
        !confirmed ||

        current.mode !== "cloud" ||

        !current.userId ||

        current.userId !==
          confirmedUserId ||

        !current.migrationAvailable
      ) {
        return false;
      }

      return runAction(
        "import",

        async (context) => {
          if (
            !context.userId ||

            context.userId !==
              confirmedUserId
          ) {
            throw new Error(
              "Account changed. Confirm the import again."
            );
          }

          const result =
            await migrateLegacyExchange(
              confirmed,

              context.userId
            );

          if (
            !isCurrent(context)
          ) {
            return {};
          }

          // Mevcut aktif plan farklıysa
          // backend onun üzerine yazmaz.
          // Eski plan ayrı yedek olarak kalır.

          publish({
            cloudPlan:
              result.current,

            plan: copyPlan(
              result.current?.plan ??
                blankExchangePlan()
            ),

            migrationStatus:
              result.status,

            ...migrationInfo(
              context.userId
            ),

            notice:
              result.status,
          });

          const backupPatch =
            await reloadBackups(
              context
            );

          return {
            ...backupPatch,
          };
        }
      );
    },

    [
      isCurrent,
      publish,
      reloadBackups,
      runAction,
    ]
  );

  // ==========================================
  // 15. ESKİ YEDEĞİ GERİ YÜKLE
  // ==========================================

  const restoreBackup = useCallback(
    async (
      backupId: string,

      confirmed: boolean,

      confirmedUserId: string
    ): Promise<boolean> => {
      const current =
        stateRef.current;

      if (
        !confirmed ||

        current.mode !== "cloud" ||

        !current.userId ||

        current.userId !==
          confirmedUserId ||

        !current.backups.some(
          (backup) =>
            backup.id === backupId
        )
      ) {
        return false;
      }

      return runAction(
        "restore",

        async (
          context,

          previous
        ) => {
          if (
            !context.userId ||

            context.userId !==
              confirmedUserId
          ) {
            throw new Error(
              "Account changed. Confirm the restore again."
            );
          }

          // Geri yükleme sırasında mevcut
          // aktif plan ayrıca yedeklenir.

          const restored =
            await restoreExchangeBackup(
              backupId,

              confirmed,

              context.userId,

              previous.cloudPlan
                ?.updatedAt ?? null
            );

          if (
            !isCurrent(context)
          ) {
            return {};
          }

          publish({
            plan: copyPlan(
              restored.plan
            ),

            cloudPlan: restored,

            ...migrationInfo(
              context.userId
            ),

            notice: "restored",
          });

          const backupPatch =
            await reloadBackups(
              context
            );

          return {
            ...backupPatch,
          };
        }
      );
    },

    [
      isCurrent,
      publish,
      reloadBackups,
      runAction,
    ]
  );

  // ==========================================
  // 16. BİLDİRİMLERİ TEMİZLE
  // ==========================================

  const clearNotice = useCallback(
    () => {
      if (
        stateRef.current.busy
      ) {
        return;
      }

      publish({
        notice: null,

        migrationStatus: null,
      });
    },

    [publish]
  );

  const clearError = useCallback(
    () => {
      if (
        stateRef.current.busy
      ) {
        return;
      }

      publish({
        error: null,
      });
    },

    [publish]
  );

  // ==========================================
  // 17. FRONTEND İÇİN EXCHANGE API
  // ==========================================

  return {
    ...state,

    ready:
      state.mode !== "loading" &&
      !state.loading,

    authenticated:
      state.mode === "cloud" &&
      state.userId !== null,

    hasPlan:
      normalizeExchangePlan(
        state.plan
      ) !== null,

    saving:
      state.action === "save",

    resetting:
      state.action === "reset",

    migrating:
      state.action === "import",

    restoring:
      state.action === "restore",

    refresh,

    savePlan,

    resetPlan,

    importLegacy,

    restoreBackup,

    clearNotice,

    clearError,
  };
}
