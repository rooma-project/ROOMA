
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { supabase } from "@/lib/supabase/client";

import {
  HOUSEHOLD_EVENT,
  type Expense,
  type HouseItem,
  type MoveOutId,
} from "@/lib/householdPlan";

import {
  getMyHousingGroups,
  type CloudGroupSummary,
} from "@/lib/supabase/groups";

import {
  getMyHouseholds,
  getHouseholdWorkspace,
  createHousehold,
  saveHouseholdExpense,
  voidHouseholdExpense,
  createHouseholdSettlement,
  resolveHouseholdSettlement,
  saveHouseholdItem,
  setHouseholdItemDone,
  setHouseholdItemArchived,
  saveHouseholdRules,
  acceptHouseholdRules,
  setHouseholdMoveOutTask,
  archiveHousehold,
  getHouseholdHistory,
  getLegacyHouseholdRaw,
  getLegacyHouseholdArchives,
  householdMigrationAvailable,
  migrateLegacyHousehold,
  createHouseholdExport,
  getAvailableSettlementAmount,
  getPendingHouseholdPayments,
  canModifyHouseholdExpense,
  canResolveHouseholdPayment,
  canCancelHouseholdPayment,
  calculateHouseholdBalance,
  getSuggestedHouseholdPayments,
  toHouseholdModel,
  type CloudHousehold,
  type CloudHouseholdSummary,
  type CloudExpense,
  type CloudSettlement,
  type CloudHouseItem,
  type HouseholdWorkspace,
  type HouseholdHistoryEntry,
  type HouseholdLegacyArchive,
  type SettlementDecision,
} from "@/lib/supabase/household";

// ============================================
// 1. STATE MODELLERİ
// ============================================

export type HouseholdMode =
  | "loading"
  | "guest"
  | "cloud";

export type HouseholdAction =
  | "select"
  | "create"
  | "expense"
  | "void_expense"
  | "settlement"
  | "resolve_settlement"
  | "item"
  | "rules"
  | "accept_rules"
  | "move_out"
  | "archive"
  | "history"
  | "migration"
  | null;

export type HouseholdState = {
  mode: HouseholdMode;
  userId: string | null;

  groups: CloudGroupSummary[];
  households: CloudHouseholdSummary[];

  selectedHouseholdId: string | null;

  workspace: HouseholdWorkspace | null;

  history: HouseholdHistoryEntry[];
  historyLoaded: boolean;

  archives: HouseholdLegacyArchive[];

  legacyAvailable: boolean;
  migrationAvailable: boolean;

  loading: boolean;
  busy: boolean;

  action: HouseholdAction;

  error: string | null;
  notice: string | null;
};

type Context = {
  generation: number;
  userId: string;
};

type Patch = Partial<HouseholdState>;

// ============================================
// 2. BAŞLANGIÇ STATE
// ============================================

function initialState(): HouseholdState {
  return {
    mode: "loading",
    userId: null,

    groups: [],
    households: [],

    selectedHouseholdId: null,
    workspace: null,

    history: [],
    historyLoaded: false,

    archives: [],

    legacyAvailable: false,
    migrationAvailable: false,

    loading: true,
    busy: false,

    action: null,

    error: null,
    notice: null,
  };
}

function errorMessage(reason: unknown): string {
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

  return "Household operation failed.";
}

// ============================================
// 3. ESKİ YEREL KAYIT KONTROLÜ
// ============================================

function legacyInfo(
  userId: string | null
): Pick<
  HouseholdState,
  "legacyAvailable" | "migrationAvailable"
> {
  try {
    const available =
      Boolean(getLegacyHouseholdRaw());

    return {
      legacyAvailable: available,

      migrationAvailable:
        userId !== null &&
        available &&
        householdMigrationAvailable(userId),
    };
  } catch {
    return {
      legacyAvailable: false,
      migrationAvailable: false,
    };
  }
}

// ============================================
// 4. HOUSEHOLD ÖZET MODELİ
// ============================================

function summarize(
  household: CloudHousehold
): CloudHouseholdSummary {
  return {
    id: household.id,
    groupId: household.groupId,
    ownerId: household.ownerId,
    name: household.name,
    city: household.city,
    currency: household.currency,
    dates: { ...household.dates },
    rules: household.rules,
    rulesRevision: household.rulesRevision,
    archived: household.archived,
    createdAt: household.createdAt,
    updatedAt: household.updatedAt,
  };
}

// ============================================
// 5. HOUSEHOLD HESAPLAMALARINI YENİLE
// ============================================

function buildWorkspace(
  household: CloudHousehold,
  userId: string
): HouseholdWorkspace {
  const model =
    toHouseholdModel(household, userId);

  const isMember =
    household.members.some(
      (member) =>
        member.id === userId &&
        member.active
    );

  return {
    household,
    model,

    isOwner:
      household.ownerId === userId,

    isMember,

    canEdit:
      isMember &&
      !household.archived,

    balance:
      calculateHouseholdBalance(
        household,
        userId
      ),

    suggestedPayments:
      getSuggestedHouseholdPayments(
        household,
        userId
      ),
  };
}

function upsertById<T extends { id: string }>(
  entries: T[],
  saved: T
): T[] {
  if (
    entries.some(
      (entry) => entry.id === saved.id
    )
  ) {
    return entries.map(
      (entry) =>
        entry.id === saved.id
          ? saved
          : entry
    );
  }

  return [...entries, saved];
}

// ============================================
// 6. JSON DOSYASI DIŞA AKTARMA
// ============================================

function downloadJson(
  text: string,
  filename: string
): void {
  const blob = new Blob(
    [text],
    {
      type: "application/json;charset=utf-8",
    }
  );

  const url =
    URL.createObjectURL(blob);

  const link =
    document.createElement("a");

  try {
    link.href = url;
    link.download = filename;

    document.body.appendChild(link);

    link.click();
  } finally {
    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }
}

// ============================================
// 7. ANA REACT HOOK
// ============================================

export function useHousehold(
  preferredGroupId?: string | null
) {
  const [state, setState] =
    useState<HouseholdState>(initialState);

  const stateRef =
    useRef<HouseholdState>(state);

  const mounted =
    useRef(false);

  const generation =
    useRef(0);

  const authKnown =
    useRef(false);

  const userIdRef =
    useRef<string | null>(null);

  // ==========================================
  // 8. STATE YÖNETİMİ
  // ==========================================

  const publish = useCallback(
    (patch: Patch) => {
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

  const isCurrent = useCallback(
    (context: Context): boolean => {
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
    (): Context | null => {
      if (
        !mounted.current ||
        !authKnown.current ||
        !userIdRef.current
      ) {
        return null;
      }

      return {
        generation: generation.current,
        userId: userIdRef.current,
      };
    },
    []
  );

  // ==========================================
  // 9. HESABA AİT EVLERİ YÜKLE
  // ==========================================

  const readAccount = useCallback(
    async (
      context: Context,
      selectedId?: string | null
    ): Promise<Patch> => {
      const [
        groups,
        households,
        archives,
      ] = await Promise.all([
        getMyHousingGroups(
          context.userId
        ),

        getMyHouseholds(
          context.userId
        ),

        getLegacyHouseholdArchives(
          context.userId
        ),
      ]);

      if (!isCurrent(context)) {
        return {};
      }

      const selected =
        households.find(
          (household) =>
            household.id === selectedId
        ) ??

        households.find(
          (household) =>
            household.groupId ===
              preferredGroupId
        ) ??

        households.find(
          (household) =>
            !household.archived
        ) ??

        households[0];

      const base: Patch = {
        groups,
        households,
        archives,

        ...legacyInfo(
          context.userId
        ),
      };

      if (!selected) {
        return {
          ...base,

          selectedHouseholdId: null,
          workspace: null,

          history: [],
          historyLoaded: false,
        };
      }

      const workspace =
        await getHouseholdWorkspace(
          selected.id,
          context.userId
        );

      if (!isCurrent(context)) {
        return {};
      }

      return {
        ...base,

        selectedHouseholdId:
          selected.id,

        workspace,

        history: [],
        historyLoaded: false,
      };
    },

    [
      preferredGroupId,
      isCurrent,
    ]
  );

  // ==========================================
  // 10. SUPABASE OTURUM YÖNETİMİ
  // ==========================================

  useEffect(() => {
    mounted.current = true;

    authKnown.current = false;
    userIdRef.current = null;

    generation.current += 1;

    publish(initialState());

    let active = true;

    let timer:
      ReturnType<typeof setTimeout>
      | null = null;

    function activateUser(
      userId: string | null
    ) {
      if (!active) {
        return;
      }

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

      // Eski hesaba ait finansal kayıtları
      // yeni hesabın ekranında gösterme.

      publish({
        ...initialState(),

        mode: userId
          ? "cloud"
          : "guest",

        userId,

        loading: Boolean(userId),

        ...legacyInfo(userId),
      });

      if (!userId) {
        return;
      }

      const context: Context = {
        generation: generation.current,
        userId,
      };

      // Auth callback içerisinde doğrudan
      // Supabase sorgusu çalıştırma.

      timer = setTimeout(() => {
        timer = null;

        void (async () => {
          try {
            const patch =
              await readAccount(context);

            if (isCurrent(context)) {
              publish({
                ...patch,
                loading: false,
                error: null,
              });
            }
          } catch (reason) {
            if (isCurrent(context)) {
              publish({
                loading: false,
                error: errorMessage(reason),
              });
            }
          }
        })();
      }, 0);
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        activateUser(
          session?.user.id ?? null
        );
      }
    );

    function handleStorage() {
      if (
        !active ||
        !authKnown.current ||
        stateRef.current.busy
      ) {
        return;
      }

      publish(
        legacyInfo(
          userIdRef.current
        )
      );
    }

    window.addEventListener(
      "storage",
      handleStorage
    );

    window.addEventListener(
      HOUSEHOLD_EVENT,
      handleStorage
    );

    window.addEventListener(
      "focus",
      handleStorage
    );

    return () => {
      active = false;

      mounted.current = false;

      authKnown.current = false;
      userIdRef.current = null;

      generation.current += 1;

      if (timer !== null) {
        clearTimeout(timer);
      }

      subscription.unsubscribe();

      window.removeEventListener(
        "storage",
        handleStorage
      );

      window.removeEventListener(
        HOUSEHOLD_EVENT,
        handleStorage
      );

      window.removeEventListener(
        "focus",
        handleStorage
      );
    };
  }, [
    isCurrent,
    publish,
    readAccount,
  ]);

  // ==========================================
  // 11. ORTAK İŞLEM YÖNETİMİ
  // ==========================================

  const runAction = useCallback(
    async (
      action: Exclude<
        HouseholdAction,
        null
      >,

      operation: (
        context: Context,
        previous: HouseholdState
      ) => Promise<Patch>
    ): Promise<boolean> => {
      const context =
        getContext();

      const previous =
        stateRef.current;

      if (
        !context ||
        previous.loading ||
        previous.busy
      ) {
        return false;
      }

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

        if (!isCurrent(context)) {
          return false;
        }

        publish(patch);

        return true;
      } catch (reason) {
        if (isCurrent(context)) {
          publish({
            error: errorMessage(reason),
          });
        }

        return false;
      } finally {
        if (isCurrent(context)) {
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
  // 12. DÜZENLENEBİLİR EV KONTROLÜ
  // ==========================================

  function requireEditable(
    previous: HouseholdState
  ): CloudHousehold {
    if (
      !previous.workspace ||
      !previous.workspace.canEdit
    ) {
      throw new Error(
        "Household modification denied."
      );
    }

    return previous.workspace.household;
  }

  // ==========================================
  // 13. KAYIT SONRASI STATE GÜNCELLEME
  // ==========================================

  const reloadAfterWrite = useCallback(
    async (
      context: Context,
      household: CloudHousehold,
      notice: string
    ): Promise<Patch> => {
      if (!isCurrent(context)) {
        return {};
      }

      const current =
        stateRef.current;

      // Başarılı RPC sonucu önce ekrana
      // aktarılır. Sonraki okuma başarısız
      // olsa bile işlem yok sayılmaz.

      publish({
        workspace:
          buildWorkspace(
            household,
            context.userId
          ),

        households:
          upsertById(
            current.households,
            summarize(household)
          ),

        selectedHouseholdId:
          household.id,

        history: [],
        historyLoaded: false,

        notice,
      });

      try {
        const workspace =
          await getHouseholdWorkspace(
            household.id,
            context.userId
          );

        if (!isCurrent(context)) {
          return {};
        }

        return {
          workspace,

          households:
            upsertById(
              stateRef.current.households,
              summarize(workspace.household)
            ),

          notice,
        };
      } catch (reason) {
        return {
          notice,

          error:
            `Saved, but refresh failed: ${errorMessage(reason)}`,
        };
      }
    },

    [
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 14. MANUEL YENİLEME
  // ==========================================

  const refresh = useCallback(
    async (): Promise<boolean> => {
      const context =
        getContext();

      const current =
        stateRef.current;

      if (
        !context ||
        current.loading ||
        current.busy
      ) {
        return false;
      }

      publish({
        loading: true,
        error: null,
        notice: null,
      });

      try {
        const patch =
          await readAccount(
            context,
            current.selectedHouseholdId
          );

        if (!isCurrent(context)) {
          return false;
        }

        publish({
          ...patch,
          notice: "refreshed",
        });

        return true;
      } catch (reason) {
        if (isCurrent(context)) {
          publish({
            error: errorMessage(reason),
          });
        }

        return false;
      } finally {
        if (isCurrent(context)) {
          publish({
            loading: false,
          });
        }
      }
    },

    [
      getContext,
      isCurrent,
      publish,
      readAccount,
    ]
  );

  // ==========================================
  // 15. HOUSEHOLD SEÇİMİ
  // ==========================================

  const selectHousehold = useCallback(
    async (
      householdId: string
    ): Promise<boolean> => {
      return runAction(
        "select",

        async (context, previous) => {
          if (
            !previous.households.some(
              (household) =>
                household.id === householdId
            )
          ) {
            throw new Error(
              "Household unavailable."
            );
          }

          const workspace =
            await getHouseholdWorkspace(
              householdId,
              context.userId
            );

          return {
            workspace,

            selectedHouseholdId:
              householdId,

            history: [],
            historyLoaded: false,
          };
        }
      );
    },

    [runAction]
  );

  // ==========================================
  // 16. FIND TOGETHER GRUBUNDAN EV OLUŞTUR
  // ==========================================

  const createFromGroup = useCallback(
    async (
      groupId: string,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "create",

        async (context, previous) => {
          const group =
            previous.groups.find(
              (item) =>
                item.id === groupId
            );

          if (
            !group ||
            group.archived ||
            group.ownerId !==
              context.userId
          ) {
            throw new Error(
              "Household creation denied."
            );
          }

          const household =
            await createHousehold(
              groupId,
              true,
              context.userId
            );

          return reloadAfterWrite(
            context,
            household,
            "household_created"
          );
        }
      );
    },

    [
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 17. ORTAK GİDER EKLE / DÜZENLE
  // ==========================================

  const saveExpense = useCallback(
    async (
      expense: Expense,
      expectedRevision = 0
    ): Promise<boolean> => {
      return runAction(
        "expense",

        async (context, previous) => {
          const household =
            requireEditable(previous);

          // Yenileme hatası varsa eski
          // finansal state üzerinden yazma.

          if (previous.error) {
            throw new Error(
              "Refresh financial data before saving."
            );
          }

          const saved =
            await saveHouseholdExpense(
              household.id,
              expense,
              expectedRevision,
              context.userId
            );

          return reloadAfterWrite(
            context,

            {
              ...household,

              expenses:
                upsertById(
                  household.expenses,
                  saved
                ),
            },

            "expense_saved"
          );
        }
      );
    },

    [
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 18. ORTAK GİDERİ KALDIR
  // ==========================================

  // Kayıt fiziksel olarak silinmez.
  // Önceki sürüm SQL geçmişinde tutulur.

  const removeExpense = useCallback(
    async (
      expenseId: string,
      expectedRevision: number,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "void_expense",

        async (context, previous) => {
          const household =
            requireEditable(previous);

          const expense =
            household.expenses.find(
              (item) =>
                item.id === expenseId
            );

          if (
            !expense ||
            !canModifyHouseholdExpense(
              household,
              expense,
              context.userId
            )
          ) {
            throw new Error(
              "Expense removal denied."
            );
          }

          const success =
            await voidHouseholdExpense(
              household.id,
              expense.id,
              expectedRevision,
              true,
              context.userId
            );

          if (!success) {
            throw new Error(
              "Expense removal could not be verified."
            );
          }

          return reloadAfterWrite(
            context,

            {
              ...household,

              expenses:
                household.expenses.map(
                  (item) =>
                    item.id === expenseId
                      ? {
                          ...item,
                          voided: true,
                          revision:
                            item.revision + 1,
                        }
                      : item
                ),
            },

            "expense_voided"
          );
        }
      );
    },

    [
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 19. BORÇ ÖDEME BİLDİRİMİ
  // ==========================================

  // Para transferi gerçekleştirmez.
  // Kendi hesabından ödeme bildirimi oluşturur.
  // Alıcı onaylamadan bakiyeye yansımaz.

  const reportPayment = useCallback(
    async (
      toUserId: string,
      cents: number,
      date: string,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "settlement",

        async (context, previous) => {
          const household =
            requireEditable(previous);

          if (previous.error) {
            throw new Error(
              "Refresh financial data before reporting a payment."
            );
          }

          const available =
            getAvailableSettlementAmount(
              household,
              context.userId,
              toUserId
            );

          if (
            !Number.isSafeInteger(cents) ||
            cents <= 0 ||
            cents > available
          ) {
            throw new Error(
              "Payment exceeds available debt or receivable."
            );
          }

          const payment =
            await createHouseholdSettlement(
              household.id,
              toUserId,
              cents,
              date,
              context.userId
            );

          return reloadAfterWrite(
            context,

            {
              ...household,

              settlements:
                upsertById(
                  household.settlements,
                  payment
                ),
            },

            "payment_reported"
          );
        }
      );
    },

    [
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 20. ÖDEME ONAYLA / REDDET / İPTAL ET
  // ==========================================

  const resolvePayment = useCallback(
    async (
      settlementId: string,
      decision: SettlementDecision,
      expectedRevision: number,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "resolve_settlement",

        async (context, previous) => {
          const household =
            requireEditable(previous);

          const payment =
            household.settlements.find(
              (item) =>
                item.id === settlementId
            );

          if (!payment) {
            throw new Error(
              "Payment unavailable."
            );
          }

          const allowed =
            decision === "cancelled"

              ? canCancelHouseholdPayment(
                  household,
                  payment,
                  context.userId
                )

              : canResolveHouseholdPayment(
                  household,
                  payment,
                  context.userId
                );

          if (!allowed) {
            throw new Error(
              "Payment decision denied."
            );
          }

          const updated =
            await resolveHouseholdSettlement(
              household.id,
              payment.id,
              decision,
              expectedRevision,
              true,
              context.userId
            );

          return reloadAfterWrite(
            context,

            {
              ...household,

              settlements:
                upsertById(
                  household.settlements,
                  updated
                ),
            },

            `payment_${decision}`
          );
        }
      );
    },

    [
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 21. EV GÖREVİ VE PANO KAYDI
  // ==========================================

  const saveItem = useCallback(
    async (
      item: HouseItem,
      expectedRevision = 0
    ): Promise<boolean> => {
      return runAction(
        "item",

        async (context, previous) => {
          const household =
            requireEditable(previous);

          const saved =
            await saveHouseholdItem(
              household.id,
              item,
              expectedRevision,
              false,
              context.userId
            );

          return reloadAfterWrite(
            context,

            {
              ...household,

              items:
                upsertById(
                  household.items,
                  saved
                ),
            },

            "item_saved"
          );
        }
      );
    },

    [
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 22. GÖREV TAMAMLANDI DURUMU
  // ==========================================

  const setItemDone = useCallback(
    async (
      itemId: string,
      done: boolean,
      expectedRevision: number
    ): Promise<boolean> => {
      return runAction(
        "item",

        async (context, previous) => {
          const household =
            requireEditable(previous);

          const updated =
            await setHouseholdItemDone(
              household.id,
              itemId,
              done,
              expectedRevision,
              context.userId
            );

          return reloadAfterWrite(
            context,

            {
              ...household,

              items:
                upsertById(
                  household.items,
                  updated
                ),
            },

            "item_updated"
          );
        }
      );
    },

    [
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 23. GÖREVİ ARŞİVLE / YENİDEN AÇ
  // ==========================================

  const archiveItem = useCallback(
    async (
      itemId: string,
      archived: boolean,
      expectedRevision: number,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "item",

        async (context, previous) => {
          const household =
            requireEditable(previous);

          const updated =
            await setHouseholdItemArchived(
              household.id,
              itemId,
              archived,
              expectedRevision,
              true,
              context.userId
            );

          return reloadAfterWrite(
            context,

            {
              ...household,

              items:
                upsertById(
                  household.items,
                  updated
                ),
            },

            archived
              ? "item_archived"
              : "item_restored"
          );
        }
      );
    },

    [
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 24. EV KURALLARINI KAYDET
  // ==========================================

  const saveRules = useCallback(
    async (
      rules: string,
      expectedRulesRevision: number
    ): Promise<boolean> => {
      return runAction(
        "rules",

        async (context, previous) => {
          const household =
            requireEditable(previous);

          if (
            household.ownerId !==
              context.userId
          ) {
            throw new Error(
              "Household rules modification denied."
            );
          }

          const updated =
            await saveHouseholdRules(
              household.id,
              rules,
              expectedRulesRevision,
              context.userId
            );

          return reloadAfterWrite(
            context,

            {
              ...household,
              ...updated,
            },

            "rules_saved"
          );
        }
      );
    },

    [
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 25. KENDİ KURAL ONAYINI VER
  // ==========================================

  const acceptRules = useCallback(
    async (
      accepted: boolean,
      rulesRevision: number
    ): Promise<boolean> => {
      return runAction(
        "accept_rules",

        async (context, previous) => {
          const household =
            requireEditable(previous);

          const success =
            await acceptHouseholdRules(
              household.id,
              rulesRevision,
              accepted,
              context.userId
            );

          if (!success) {
            throw new Error(
              "Rules acceptance could not be verified."
            );
          }

          const now =
            new Date().toISOString();

          const existing =
            household.acceptances.find(
              (item) =>
                item.userId ===
                  context.userId &&
                item.rulesRevision ===
                  rulesRevision
            );

          const otherAcceptances =
            household.acceptances.filter(
              (item) =>
                !(
                  item.userId ===
                    context.userId &&
                  item.rulesRevision ===
                    rulesRevision
                )
            );

          const acceptances =
            accepted

              ? [
                  ...otherAcceptances,

                  {
                    userId:
                      context.userId,

                    rulesRevision,

                    acceptedAt:
                      existing &&
                      !existing.revokedAt

                        ? existing.acceptedAt
                        : now,

                    revokedAt: null,
                  },
                ]

              : existing

                ? [
                    ...otherAcceptances,

                    {
                      ...existing,
                      revokedAt:
                        existing.revokedAt ??
                        now,
                    },
                  ]

                : otherAcceptances;

          return reloadAfterWrite(
            context,

            {
              ...household,
              acceptances,
            },

            accepted
              ? "rules_accepted"
              : "rules_revoked"
          );
        }
      );
    },

    [
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 26. MOVE-OUT GÖREVLERİ
  // ==========================================

  const setMoveOutTask = useCallback(
    async (
      taskId: MoveOutId,
      completed: boolean
    ): Promise<boolean> => {
      return runAction(
        "move_out",

        async (context, previous) => {
          const household =
            requireEditable(previous);

          const success =
            await setHouseholdMoveOutTask(
              household.id,
              taskId,
              completed,
              context.userId
            );

          if (!success) {
            throw new Error(
              "Move-out task could not be updated."
            );
          }

          const moveOut = [
            ...household.moveOut.filter(
              (item) =>
                !(
                  item.userId ===
                    context.userId &&
                  item.taskId === taskId
                )
            ),

            {
              userId: context.userId,
              taskId,
              completed,

              updatedAt:
                new Date().toISOString(),
            },
          ];

          return reloadAfterWrite(
            context,

            {
              ...household,
              moveOut,
            },

            "move_out_updated"
          );
        }
      );
    },

    [
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 27. EVİ ARŞİVLE / YENİDEN AÇ
  // ==========================================

  const setArchived = useCallback(
    async (
      archived: boolean,
      confirmed: boolean,
      confirmedHouseholdId: string
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "archive",

        async (context, previous) => {
          const household =
            previous.workspace?.household;

          if (
            !household ||

            household.id !==
              confirmedHouseholdId ||

            household.ownerId !==
              context.userId
          ) {
            throw new Error(
              "Household archive access denied."
            );
          }

          const updated =
            await archiveHousehold(
              household.id,
              archived,
              true,
              context.userId
            );

          return reloadAfterWrite(
            context,
            updated,

            archived
              ? "household_archived"
              : "household_reopened"
          );
        }
      );
    },

    [
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 28. DEĞİŞİKLİK GEÇMİŞİNİ YÜKLE
  // ==========================================

  const loadHistory = useCallback(
    async (): Promise<boolean> => {
      return runAction(
        "history",

        async (context, previous) => {
          const household =
            previous.workspace?.household;

          if (!household) {
            throw new Error(
              "Household unavailable."
            );
          }

          const history =
            await getHouseholdHistory(
              household.id,
              context.userId
            );

          return {
            history,
            historyLoaded: true,
          };
        }
      );
    },

    [runAction]
  );

  // ==========================================
  // 29. ESKİ YEREL VERİLERİ ARŞİVLE
  // ==========================================

  const importLegacy = useCallback(
    async (
      confirmed: boolean,
      confirmedUserId: string
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "migration",

        async (context, previous) => {
          if (
            context.userId !==
              confirmedUserId ||

            !previous.migrationAvailable
          ) {
            throw new Error(
              "Confirm migration for your current account."
            );
          }

          await migrateLegacyHousehold(
            true,
            context.userId
          );

          const archives =
            await getLegacyHouseholdArchives(
              context.userId
            );

          return {
            archives,

            ...legacyInfo(
              context.userId
            ),

            notice:
              "legacy_archived",
          };
        }
      );
    },

    [runAction]
  );

  // ==========================================
  // 30. ESKİ ARŞİVİ JSON OLARAK DIŞA AKTAR
  // ==========================================

  const exportLegacyArchive = useCallback(
    (
      archiveId: string
    ): boolean => {
      const current =
        stateRef.current;

      const context =
        getContext();

      if (
        !context ||

        current.mode !== "cloud" ||

        current.userId !==
          context.userId ||

        current.loading ||

        current.busy
      ) {
        return false;
      }

      const archive =
        current.archives.find(
          (item) =>
            item.id === archiveId
        );

      if (!archive) {
        return false;
      }

      try {
        downloadJson(
          archive.rawData,

          `rooma-household-backup-${archive.id}.json`
        );

        return true;
      } catch (reason) {
        publish({
          error: errorMessage(reason),
        });

        return false;
      }
    },

    [
      getContext,
      publish,
    ]
  );

  // ==========================================
  // 31. GÜNCEL HOUSEHOLD VERİLERİNİ DIŞA AKTAR
  // ==========================================

  const exportHousehold = useCallback(
    (): boolean => {
      const current =
        stateRef.current;

      const context =
        getContext();

      const household =
        current.workspace?.household;

      if (
        !context ||
        !household ||
        current.loading ||
        current.busy ||

        current.userId !==
          context.userId ||

        !current.workspace?.isMember
      ) {
        return false;
      }

      try {
        downloadJson(
          createHouseholdExport(
            household
          ),

          `rooma-household-${household.id}.json`
        );

        return true;
      } catch (reason) {
        publish({
          error: errorMessage(reason),
        });

        return false;
      }
    },

    [
      getContext,
      publish,
    ]
  );

  // ==========================================
  // 32. OTOMATİK SENKRONİZASYON
  // ==========================================

  // Aktif ev 20 saniyede bir güncellenir.
  // Yazma işlemi sırasında eski sorgu
  // sonuçları yeni state üzerine yazılmaz.

  useEffect(() => {
    if (
      state.mode !== "cloud" ||
      !state.userId ||
      !state.selectedHouseholdId
    ) {
      return;
    }

    const householdId =
      state.selectedHouseholdId;

    let active = true;
    let fetching = false;

    async function syncHousehold() {
      const context =
        getContext();

      const previous =
        stateRef.current;

      if (
        !active ||
        fetching ||
        !context ||
        previous.loading ||
        previous.busy ||
        previous.error ||

        previous.selectedHouseholdId !==
          householdId ||

        document.visibilityState !==
          "visible"
      ) {
        return;
      }

      fetching = true;

      try {
        const workspace =
          await getHouseholdWorkspace(
            householdId,
            context.userId
          );

        const current =
          stateRef.current;

        if (
          !active ||

          !isCurrent(context) ||

          current.busy ||
          current.loading ||

          current.selectedHouseholdId !==
            householdId ||

          current.workspace !==
            previous.workspace
        ) {
          return;
        }

        const changed =
          JSON.stringify(
            workspace.household
          ) !==

          JSON.stringify(
            previous.workspace?.household
          );

        publish({
          workspace,

          households:
            upsertById(
              current.households,

              summarize(
                workspace.household
              )
            ),

          ...(changed
            ? {
                history: [],
                historyLoaded: false,
              }
            : {}),
        });
      } catch (reason) {
        if (
          active &&
          isCurrent(context) &&

          !stateRef.current.busy &&
          !stateRef.current.loading &&

          stateRef.current.workspace ===
            previous.workspace &&

          stateRef.current.selectedHouseholdId ===
            householdId
        ) {
          publish({
            error: errorMessage(reason),
          });
        }
      } finally {
        fetching = false;
      }
    }

    const timer =
      window.setInterval(
        () => {
          void syncHousehold();
        },
        20000
      );

    function handleFocus() {
      void syncHousehold();
    }

    window.addEventListener(
      "focus",
      handleFocus
    );

    return () => {
      active = false;

      window.clearInterval(timer);

      window.removeEventListener(
        "focus",
        handleFocus
      );
    };
  }, [
    state.mode,
    state.userId,
    state.selectedHouseholdId,
    getContext,
    isCurrent,
    publish,
  ]);

  // ==========================================
  // 33. BİLDİRİM YÖNETİMİ
  // ==========================================

  const clearNotice = useCallback(
    () => {
      if (!stateRef.current.busy) {
        publish({
          notice: null,
        });
      }
    },
    [publish]
  );

  const clearError = useCallback(
    () => {
      if (
        !stateRef.current.busy &&
        !stateRef.current.loading
      ) {
        publish({
          error: null,
        });
      }
    },
    [publish]
  );

  // ==========================================
  // 34. GÜNCEL HOUSEHOLD BİLGİLERİ
  // ==========================================

  const household =
    state.workspace?.household ?? null;

  const model =
    state.workspace?.model ?? null;

  const isOwner =
    state.workspace?.isOwner ?? false;

  const isMember =
    state.workspace?.isMember ?? false;

  const canEdit =
    Boolean(
      state.workspace?.canEdit &&

      state.mode === "cloud" &&

      !state.loading &&
      !state.busy &&
      !state.error
    );

  const activeMembers =
    household?.members.filter(
      (member) => member.active
    ) ?? [];

  const activeExpenses =
    household?.expenses.filter(
      (expense) => !expense.voided
    ) ?? [];

  const voidedExpenses =
    household?.expenses.filter(
      (expense) => expense.voided
    ) ?? [];

  const activeItems =
    household?.items.filter(
      (item) => !item.archived
    ) ?? [];

  const archivedItems =
    household?.items.filter(
      (item) => item.archived
    ) ?? [];

  const confirmedPayments =
    household?.settlements.filter(
      (payment) =>
        payment.status === "confirmed"
    ) ?? [];

  const pendingPayments =
    household && state.userId

      ? getPendingHouseholdPayments(
          household,
          state.userId
        )

      : {
          incoming: [] as CloudSettlement[],
          outgoing: [] as CloudSettlement[],
          all: [] as CloudSettlement[],
        };

  const balance =
    state.workspace?.balance ?? {
      total: 0,
      balances: [],
    };

  const myBalance =
    balance.balances.find(
      (item) =>
        item.id === state.userId
    )?.cents ?? 0;

  const suggestedPayments =
    state.workspace?.suggestedPayments ?? [];

  const mySuggestedPayments =
    suggestedPayments.filter(
      (payment) =>
        payment.from === state.userId
    );

  const eligibleGroups =
    state.groups.filter(
      (group) =>
        group.ownerId === state.userId &&

        !group.archived &&

        !state.households.some(
          (item) =>
            item.groupId === group.id
        )
    );

  const myAcceptedRules =
    Boolean(
      household &&

      household.rules.trim() &&

      household.acceptances.some(
        (item) =>
          item.userId === state.userId &&

          item.rulesRevision ===
            household.rulesRevision &&

          item.revokedAt === null
      )
    );

  const acceptedMemberIds =
    household?.rules.trim()

      ? household.acceptances
          .filter(
            (item) =>
              item.rulesRevision ===
                household.rulesRevision &&
              item.revokedAt === null
          )
          .map(
            (item) => item.userId
          )

      : [];

  const myMoveOut =
    household?.moveOut
      .filter(
        (item) =>
          item.userId === state.userId &&
          item.completed
      )
      .map(
        (item) => item.taskId
      ) ?? [];

  // ==========================================
  // 35. ARAYÜZ YETKİ FONKSİYONLARI
  // ==========================================

  function availablePayment(
    toUserId: string
  ): number {
    if (
      !household ||
      !state.userId
    ) {
      return 0;
    }

    return getAvailableSettlementAmount(
      household,
      state.userId,
      toUserId
    );
  }

  function canEditExpense(
    expense: CloudExpense
  ): boolean {
    return Boolean(
      canEdit &&
      household &&
      state.userId &&

      canModifyHouseholdExpense(
        household,
        expense,
        state.userId
      )
    );
  }

  function canConfirmPayment(
    payment: CloudSettlement
  ): boolean {
    return Boolean(
      canEdit &&
      household &&
      state.userId &&

      canResolveHouseholdPayment(
        household,
        payment,
        state.userId
      )
    );
  }

  function canCancelPayment(
    payment: CloudSettlement
  ): boolean {
    return Boolean(
      canEdit &&
      household &&
      state.userId &&

      canCancelHouseholdPayment(
        household,
        payment,
        state.userId
      )
    );
  }

  function canEditItem(
    item: CloudHouseItem
  ): boolean {
    return (
      canEdit &&

      (
        isOwner ||

        item.createdBy ===
          state.userId
      )
    );
  }

  function canCompleteItem(
    item: CloudHouseItem
  ): boolean {
    return (
      canEdit &&

      !item.archived &&

      (
        canEditItem(item) ||

        item.assignee ===
          state.userId
      )
    );
  }

  // ==========================================
  // 36. FRONTEND API
  // ==========================================

  return {
    ...state,

    household,
    model,

    ready:
      state.mode !== "loading" &&
      !state.loading,

    authenticated:
      state.mode === "cloud" &&
      state.userId !== null,

    isOwner,
    isMember,
    canEdit,

    archived:
      household?.archived ?? false,

    activeHouseholds:
      state.households.filter(
        (item) => !item.archived
      ),

    archivedHouseholds:
      state.households.filter(
        (item) => item.archived
      ),

    eligibleGroups,

    activeMembers,
    activeExpenses,
    voidedExpenses,

    activeItems,
    archivedItems,

    confirmedPayments,
    pendingPayments,

    balance,
    myBalance,

    suggestedPayments,
    mySuggestedPayments,

    myAcceptedRules,
    acceptedMemberIds,
    myMoveOut,

    creating:
      state.action === "create",

    savingExpense:
      state.action === "expense",

    removingExpense:
      state.action === "void_expense",

    reportingPayment:
      state.action === "settlement",

    resolvingPayment:
      state.action ===
        "resolve_settlement",

    savingItem:
      state.action === "item",

    savingRules:
      state.action === "rules",

    archiving:
      state.action === "archive",

    loadingHistory:
      state.action === "history",

    migrating:
      state.action === "migration",

    refresh,
    selectHousehold,
    createFromGroup,

    saveExpense,
    removeExpense,

    reportPayment,
    resolvePayment,

    saveItem,
    setItemDone,
    archiveItem,

    saveRules,
    acceptRules,

    setMoveOutTask,
    setArchived,

    loadHistory,

    importLegacy,
    exportLegacyArchive,
    exportHousehold,

    availablePayment,

    canEditExpense,
    canConfirmPayment,
    canCancelPayment,
    canEditItem,
    canCompleteItem,

    clearNotice,
    clearError,
  };
}
