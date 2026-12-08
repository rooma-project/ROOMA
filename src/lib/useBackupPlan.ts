
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { supabase } from "@/lib/supabase/client";

import {
  backupScope,
  blankBackup,
  validBackup,
  addCandidate,
  type BackupPlan,
  type BackupKind,
  type BackupCandidate,
} from "@/lib/backupPlan";

import {
  type CalendarRange,
} from "@/lib/calendarDate";

import {
  getBackupWorkspace,
  saveCloudBackupPlan,
  resetCloudBackupPlan,
  restoreCloudBackupHistory,
  previewLegacyBackup,
  importLegacyBackupPlan,
  getBackupAlternatives,
  calculateBackupImpact,
  rankCloudBackupCandidates,
  toBackupGroup,
  sameBackupPlan,
  rebaseBackupPlan,
  type BackupWorkspace,
  type LegacyBackupPreview,
} from "@/lib/supabase/backup";

import {
  type PublishedRoom,
} from "@/lib/supabase/rooms";

// ============================================
// 1. BACKUP STORE VERİ MODELLERİ
// ============================================

export type BackupMode =
  | "loading"
  | "guest"
  | "cloud";

export type BackupAction =
  | "save"
  | "reset"
  | "restore"
  | "preview"
  | "import"
  | null;

export type BackupState = {
  mode: BackupMode;

  userId: string | null;

  groupId: string | null;

  workspace: BackupWorkspace | null;

  draft: BackupPlan | null;

  draftRevision: number | null;

  legacyPreview: LegacyBackupPreview | null;

  alternatives: PublishedRoom[];

  alternativesLoading: boolean;

  alternativesError: string | null;

  loading: boolean;

  busy: boolean;

  action: BackupAction;

  error: string | null;

  notice: string | null;
};

type BackupContext = {
  generation: number;

  userId: string;

  groupId: string;
};

type BackupPatch =
  Partial<BackupState>;

// ============================================
// 2. BAŞLANGIÇ DURUMU
// ============================================

function initialState(
  groupId: string | null
): BackupState {
  return {
    mode: "loading",

    userId: null,

    groupId,

    workspace: null,

    draft: null,

    draftRevision: null,

    legacyPreview: null,

    alternatives: [],

    alternativesLoading: false,

    alternativesError: null,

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

  return "Backup plan operation failed.";
}

// Plan ve aday nesnelerinin
// referanslarını birbirinden ayır.

function copyPlan(
  plan: BackupPlan
): BackupPlan {
  return {
    ...plan,

    dates: {
      ...plan.dates,
    },

    candidates:
      plan.candidates.map(
        (candidate) => ({
          ...candidate,

          dates: {
            ...candidate.dates,
          },
        })
      ),
  };
}

// ============================================
// 3. BACKUP PLAN REACT HOOK
// ============================================

export function useBackupPlan(
  groupId: string | null
) {
  const [state, setState] =
    useState<BackupState>(
      () => initialState(groupId)
    );

  const stateRef =
    useRef<BackupState>(state);

  const mounted =
    useRef(false);

  const generation =
    useRef(0);

  const authKnown =
    useRef(false);

  const userIdRef =
    useRef<string | null>(null);

  const groupIdRef =
    useRef<string | null>(groupId);

  const alternativeRequest =
    useRef(0);

  // ==========================================
  // 4. STATE YÖNETİMİ
  // ==========================================

  const publish = useCallback(
    (patch: BackupPatch) => {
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

  // Hesap veya grup değiştiğinde
  // önceki sorguların sonuçlarını reddet.

  const isCurrent = useCallback(
    (context: BackupContext) => {
      return (
        mounted.current &&

        authKnown.current &&

        generation.current ===
          context.generation &&

        userIdRef.current ===
          context.userId &&

        groupIdRef.current ===
          context.groupId
      );
    },

    []
  );

  const getContext = useCallback(
    (): BackupContext | null => {
      if (
        !mounted.current ||

        !authKnown.current ||

        !userIdRef.current ||

        !groupIdRef.current
      ) {
        return null;
      }

      return {
        generation:
          generation.current,

        userId:
          userIdRef.current,

        groupId:
          groupIdRef.current,
      };
    },

    []
  );

  // ==========================================
  // 5. BACKUP PLAN VERİLERİNİ YÜKLE
  // ==========================================

  const loadWorkspace = useCallback(
    async (
      context: BackupContext
    ): Promise<boolean> => {
      try {
        const workspace =
          await getBackupWorkspace(
            context.groupId,

            context.userId
          );

        if (!isCurrent(context)) {
          return false;
        }

        publish({
          workspace,

          loading: false,

          error: null,
        });

        return true;
      } catch (reason) {
        if (isCurrent(context)) {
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
  // 6. SUPABASE AUTH VE GRUP DEĞİŞİKLİĞİ
  // ==========================================

  useEffect(() => {
    mounted.current = true;

    authKnown.current = false;

    userIdRef.current = null;

    groupIdRef.current = groupId;

    generation.current += 1;

    alternativeRequest.current += 1;

    publish(
      initialState(groupId)
    );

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

      alternativeRequest.current += 1;

      if (timer !== null) {
        clearTimeout(timer);

        timer = null;
      }

      // Önceki hesaba veya gruba ait
      // plan, aday ve geçmiş bilgilerini
      // yeni ekrana taşımıyoruz.

      publish({
        ...initialState(groupId),

        mode:
          userId
            ? "cloud"
            : "guest",

        userId,

        loading:
          Boolean(userId && groupId),
      });

      if (
        !userId ||

        !groupId
      ) {
        return;
      }

      const context: BackupContext = {
        generation:
          generation.current,

        userId,

        groupId,
      };

      // Supabase auth callback içerisinde
      // doğrudan veritabanı sorgusu yapma.

      timer = setTimeout(() => {
        timer = null;

        if (active) {
          void loadWorkspace(context);
        }
      }, 0);
    }

    const {
      data: {
        subscription,
      },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        activateUser(
          session?.user.id ?? null
        );
      }
    );

    return () => {
      active = false;

      mounted.current = false;

      authKnown.current = false;

      userIdRef.current = null;

      groupIdRef.current = null;

      generation.current += 1;

      alternativeRequest.current += 1;

      if (timer !== null) {
        clearTimeout(timer);
      }

      subscription.unsubscribe();
    };
  }, [
    groupId,
    loadWorkspace,
    publish,
  ]);

  // ==========================================
  // 7. GÜNCEL PLAN TASLAĞINI AL
  // ==========================================

  const getEditablePlan = useCallback(
    () => {
      const current =
        stateRef.current;

      if (
        !current.workspace ||

        current.mode !== "cloud" ||

        current.groupId !== groupId ||

        !current.workspace.canEdit ||

        current.loading ||

        current.busy ||

        current.error
      ) {
        return null;
      }

      const plan =
        current.draft ??
        current.workspace.plan;

      return {
        state: current,

        workspace:
          current.workspace,

        plan:
          copyPlan(plan),

        revision:
          current.draftRevision ??
          current.workspace.revision,
      };
    },

    [groupId]
  );

  // ==========================================
  // 8. FORM TASLAĞINI GÜNCELLE
  // ==========================================

  const setDraft = useCallback(
    (
      next: BackupPlan
    ): boolean => {
      const current =
        getEditablePlan();

      if (!current) {
        return false;
      }

      const localGroup =
        toBackupGroup(
          current.workspace.group
        );

      if (
        next.scope !==
          backupScope(localGroup)
      ) {
        publish({
          error:
            "Group context changed. Review the backup plan.",
        });

        return false;
      }

      // Eski alternatif ilan sorgusunun
      // yeni taslağı etkilemesini önle.

      alternativeRequest.current += 1;

      publish({
        draft:
          copyPlan(next),

        draftRevision:
          current.revision,

        alternatives: [],

        alternativesLoading: false,

        alternativesError: null,

        legacyPreview: null,

        notice: null,

        error: null,
      });

      return true;
    },

    [
      getEditablePlan,
      publish,
    ]
  );

  // ==========================================
  // 9. BACKUP SENARYOSUNU DEĞİŞTİR
  // ==========================================

  const setKind = useCallback(
    (
      kind: BackupKind
    ): boolean => {
      const current =
        getEditablePlan();

      if (!current) {
        return false;
      }

      if (
        !current.workspace.contextMatches &&

        !current.state.draft
      ) {
        publish({
          error:
            "Review the previous group context before editing.",
        });

        return false;
      }

      const group =
        current.workspace.group;

      const requiresMember =
        kind === "departure" ||
        kind === "takeover";

      const existingMember =
        group.members.find(
          (member) =>
            member.id ===
              current.plan.memberId
        );

      const next: BackupPlan = {
        ...current.plan,

        kind,

        memberId:
          requiresMember
            ? existingMember?.id ?? ""
            : "",

        dates:
          kind === "vacancy" ||
          kind === "cancel"

            ? {
                ...group.dates,
              }

            : requiresMember

              ? {
                  start:
                    current.plan.dates.start >=
                      group.dates.start &&

                    current.plan.dates.start <
                      group.dates.end

                      ? current.plan.dates.start

                      : group.dates.start,

                  end:
                    group.dates.end,
                }

              : {
                  ...current.plan.dates,
                },
      };

      return setDraft(next);
    },

    [
      getEditablePlan,
      publish,
      setDraft,
    ]
  );

  // ==========================================
  // 10. AYRILAN VEYA DEVRALINAN ÜYE
  // ==========================================

  const setMember = useCallback(
    (
      memberId: string
    ): boolean => {
      const current =
        getEditablePlan();

      if (!current) {
        return false;
      }

      const requiresMember =
        current.plan.kind === "departure" ||

        current.plan.kind === "takeover";

      if (!requiresMember) {
        return false;
      }

      if (
        memberId !== "" &&

        !current.workspace.group.members.some(
          (member) =>
            member.id === memberId
        )
      ) {
        return false;
      }

      return setDraft({
        ...current.plan,

        memberId,
      });
    },

    [
      getEditablePlan,
      setDraft,
    ]
  );

  // ==========================================
  // 11. ALTERNATİF KONAKLAMA TARİHLERİ
  // ==========================================

  const setDates = useCallback(
    (
      dates: CalendarRange
    ): boolean => {
      const current =
        getEditablePlan();

      if (!current) {
        return false;
      }

      const group =
        current.workspace.group;

      const kind =
        current.plan.kind;

      const nextDates =
        kind === "vacancy" ||
        kind === "cancel"

          ? {
              ...group.dates,
            }

          : kind === "departure" ||
            kind === "takeover"

            ? {
                start:
                  dates.start,

                end:
                  group.dates.end,
              }

            : {
                ...dates,
              };

      return setDraft({
        ...current.plan,

        dates: nextDates,
      });
    },

    [
      getEditablePlan,
      setDraft,
    ]
  );

  // ==========================================
  // 12. YEDEK ADAY EKLE
  // ==========================================

  // Aday önce taslağa eklenir.
  // Kullanıcı planı kaydettiğinde
  // Supabase'e aktarılır.

  const addBackupCandidate = useCallback(
    (
      candidate: BackupCandidate
    ): boolean => {
      const current =
        getEditablePlan();

      if (!current) {
        return false;
      }

      const next =
        addCandidate(
          current.plan,

          candidate
        );

      if (!next) {
        publish({
          notice:
            "invalid_candidate",
        });

        return false;
      }

      return setDraft(next);
    },

    [
      getEditablePlan,
      publish,
      setDraft,
    ]
  );

  // ==========================================
  // 13. YEDEK ADAY DÜZENLE
  // ==========================================

  const updateBackupCandidate = useCallback(
    (
      candidateId: string,

      candidate: BackupCandidate
    ): boolean => {
      const current =
        getEditablePlan();

      if (!current) {
        return false;
      }

      const index =
        current.plan.candidates.findIndex(
          (item) =>
            item.id === candidateId
        );

      if (index < 0) {
        return false;
      }

      const withoutCandidate: BackupPlan = {
        ...current.plan,

        candidates:
          current.plan.candidates.filter(
            (item) =>
              item.id !== candidateId
          ),
      };

      // Orijinal aday doğrulama
      // fonksiyonunu kullan.

      const checked =
        addCandidate(
          withoutCandidate,

          {
            ...candidate,

            id: candidateId,
          }
        );

      if (!checked) {
        publish({
          notice:
            "invalid_candidate",
        });

        return false;
      }

      const validated =
        checked.candidates[
          checked.candidates.length - 1
        ];

      return setDraft({
        ...current.plan,

        candidates:
          current.plan.candidates.map(
            (item) =>
              item.id === candidateId
                ? validated
                : item
          ),
      });
    },

    [
      getEditablePlan,
      publish,
      setDraft,
    ]
  );

  // ==========================================
  // 14. YEDEK ADAY KALDIR
  // ==========================================

  const removeBackupCandidate = useCallback(
    (
      candidateId: string,

      confirmed: boolean
    ): boolean => {
      if (!confirmed) {
        return false;
      }

      const current =
        getEditablePlan();

      if (!current) {
        return false;
      }

      if (
        !current.plan.candidates.some(
          (candidate) =>
            candidate.id === candidateId
        )
      ) {
        return false;
      }

      return setDraft({
        ...current.plan,

        candidates:
          current.plan.candidates.filter(
            (candidate) =>
              candidate.id !== candidateId
          ),
      });
    },

    [
      getEditablePlan,
      setDraft,
    ]
  );

  // ==========================================
  // 15. KAYDEDİLMEMİŞ TASLAĞI İPTAL ET
  // ==========================================

  const discardDraft = useCallback(
    (
      confirmed: boolean
    ): boolean => {
      const current =
        stateRef.current;

      if (
        current.busy ||

        current.loading
      ) {
        return false;
      }

      if (
        current.draft &&

        !confirmed
      ) {
        return false;
      }

      alternativeRequest.current += 1;

      publish({
        draft: null,

        draftRevision: null,

        alternatives: [],

        alternativesLoading: false,

        alternativesError: null,

        legacyPreview: null,

        notice: null,
      });

      return true;
    },

    [publish]
  );

  // ==========================================
  // 16. ORTAK ASENKRON İŞLEM YÖNETİMİ
  // ==========================================

  const runAction = useCallback(
    async (
      action: Exclude<
        BackupAction,
        null
      >,

      operation: (
        context: BackupContext,

        previous: BackupState
      ) => Promise<BackupPatch>
    ): Promise<boolean> => {
      const context =
        getContext();

      const previous =
        stateRef.current;

      if (
        !context ||

        context.groupId !== groupId ||

        previous.loading ||

        previous.busy ||

        !previous.workspace
      ) {
        return false;
      }

      alternativeRequest.current += 1;

      publish({
        busy: true,

        action,

        error: null,

        notice: null,

        alternativesLoading: false,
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
            error:
              errorMessage(reason),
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
      groupId,
      getContext,
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 17. VERİLERİ MANUEL YENİLE
  // ==========================================

  const refresh = useCallback(
    async (
      discardChanges = false
    ): Promise<boolean> => {
      const current =
        stateRef.current;

      const context =
        getContext();

      if (
        !context ||

        context.groupId !== groupId ||

        current.loading ||

        current.busy
      ) {
        return false;
      }

      // Taslak varsa açık onay olmadan
      // yeniden yükleyerek kaybetme.

      if (
        current.draft &&

        !discardChanges
      ) {
        publish({
          notice:
            "unsaved_changes",
        });

        return false;
      }

      alternativeRequest.current += 1;

      publish({
        loading: true,

        error: null,

        notice: null,

        alternativesLoading: false,
      });

      try {
        const workspace =
          await getBackupWorkspace(
            context.groupId,

            context.userId
          );

        if (!isCurrent(context)) {
          return false;
        }

        publish({
          workspace,

          draft: null,

          draftRevision: null,

          legacyPreview: null,

          alternatives: [],

          alternativesError: null,

          notice:
            "refreshed",
        });

        return true;
      } catch (reason) {
        if (isCurrent(context)) {
          // Yeni veri yüklenemezse
          // mevcut taslak korunur.

          publish({
            error:
              errorMessage(reason),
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
      groupId,
      getContext,
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 18. KAYIT SONRASI GÜNCEL STATE
  // ==========================================

  const reloadAfterWrite = useCallback(
    async (
      context: BackupContext,

      saved: NonNullable<
        BackupWorkspace["saved"]
      >,

      notice: string
    ): Promise<BackupPatch> => {
      if (!isCurrent(context)) {
        return {};
      }

      const current =
        stateRef.current.workspace;

      // SQL RPC başarılı olmuşsa
      // kaydı hemen state'e aktar.
      //
      // Sonraki sorgu başarısız olsa bile
      // kullanıcı aynı kaydı yanlışlıkla
      // tekrar göndermesin.

      if (current) {
        const localGroup =
          toBackupGroup(current.group);

        const contextMatches =
          saved.plan.scope ===
            backupScope(localGroup);

        publish({
          workspace: {
            ...current,

            saved,

            plan:
              copyPlan(saved.plan),

            revision:
              saved.revision,

            contextMatches,

            valid:
              contextMatches &&

              validBackup(
                localGroup,

                saved.plan
              ),
          },

          draft: null,

          draftRevision: null,

          alternatives: [],

          alternativesError: null,

          legacyPreview: null,

          notice,
        });
      }

      try {
        const workspace =
          await getBackupWorkspace(
            context.groupId,

            context.userId
          );

        if (!isCurrent(context)) {
          return {};
        }

        return {
          workspace,

          draft: null,

          draftRevision: null,

          notice,
        };
      } catch (reason) {
        return {
          notice,

          error:
            errorMessage(reason),
        };
      }
    },

    [
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 19. BACKUP PLANINI KAYDET
  // ==========================================

  const savePlan = useCallback(
    async (): Promise<boolean> => {
      return runAction(
        "save",

        async (
          context,

          previous
        ) => {
          const workspace =
            previous.workspace;

          if (
            !workspace ||

            !workspace.canEdit
          ) {
            throw new Error(
              "Backup plan modification denied."
            );
          }

          const plan =
            previous.draft ??
            workspace.plan;

          const revision =
            previous.draftRevision ??
            workspace.revision;

          const localGroup =
            toBackupGroup(
              workspace.group
            );

          if (
            !validBackup(
              localGroup,

              plan
            )
          ) {
            throw new Error(
              "Invalid backup scenario or accommodation dates."
            );
          }

          const saved =
            await saveCloudBackupPlan(
              context.groupId,

              plan,

              revision,

              context.userId
            );

          return reloadAfterWrite(
            context,

            saved,

            "saved"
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
  // 20. BACKUP PLANINI SIFIRLA
  // ==========================================

  const resetPlan = useCallback(
    async (
      confirmed: boolean,

      discardChanges = false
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
          const workspace =
            previous.workspace;

          if (
            !workspace ||

            !workspace.canEdit
          ) {
            throw new Error(
              "Backup reset access denied."
            );
          }

          if (
            previous.draft &&

            !discardChanges
          ) {
            throw new Error(
              "Confirm discarding the unsaved draft first."
            );
          }

          // Aktif plan fiziksel olarak
          // silinmez.
          //
          // Önceki sürüm SQL RPC tarafından
          // geçmiş tablosuna aktarılır.

          const saved =
            await resetCloudBackupPlan(
              context.groupId,

              previous.draftRevision ??
                workspace.revision,

              true,

              context.userId
            );

          return reloadAfterWrite(
            context,

            saved,

            "reset"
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
  // 21. ESKİ SÜRÜMÜ GERİ YÜKLE
  // ==========================================

  const restoreHistory = useCallback(
    async (
      historyId: string,

      confirmed: boolean,

      discardChanges = false
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "restore",

        async (
          context,

          previous
        ) => {
          const workspace =
            previous.workspace;

          if (
            !workspace ||

            !workspace.canEdit ||

            !workspace.isOwner
          ) {
            throw new Error(
              "Backup history restore denied."
            );
          }

          if (
            previous.draft &&

            !discardChanges
          ) {
            throw new Error(
              "Unsaved backup changes must be reviewed first."
            );
          }

          if (
            !workspace.history.some(
              (item) =>
                item.id === historyId
            )
          ) {
            throw new Error(
              "Backup history entry not found."
            );
          }

          const saved =
            await restoreCloudBackupHistory(
              context.groupId,

              historyId,

              previous.draftRevision ??
                workspace.revision,

              true,

              context.userId
            );

          return reloadAfterWrite(
            context,

            saved,

            "restored"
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
  // 22. DEĞİŞEN GRUP BAĞLAMINI UYARLA
  // ==========================================

  // Grup adı veya tarihi değiştiğinde
  // eski planı otomatik sıfırlama.

  const adaptToCurrentGroup = useCallback(
    (
      dates: CalendarRange,

      memberId: string,

      confirmed: boolean
    ): boolean => {
      if (!confirmed) {
        return false;
      }

      const current =
        getEditablePlan();

      if (
        !current ||

        !current.workspace.saved ||

        current.state.draft
      ) {
        return false;
      }

      try {
        const adapted =
          rebaseBackupPlan(
            current.workspace.group,

            current.workspace.saved,

            dates,

            memberId,

            true
          );

        return setDraft(adapted);
      } catch (reason) {
        publish({
          error:
            errorMessage(reason),
        });

        return false;
      }
    },

    [
      getEditablePlan,
      publish,
      setDraft,
    ]
  );

  // ==========================================
  // 23. ESKİ BACKUP PLANINI ÖNİZLE
  // ==========================================

  const previewLegacy = useCallback(
    async (
      archiveId: string
    ): Promise<boolean> => {
      return runAction(
        "preview",

        async (
          context,

          previous
        ) => {
          if (
            !previous.workspace?.canEdit
          ) {
            throw new Error(
              "Legacy backup access denied."
            );
          }

          if (previous.draft) {
            throw new Error(
              "Save or discard the current draft before importing."
            );
          }

          // Burada yalnızca okuma yapılır.
          // Aktif plan değiştirilmez.

          const preview =
            await previewLegacyBackup(
              archiveId,

              context.groupId,

              context.userId
            );

          return {
            legacyPreview:
              preview,

            notice:
              "legacy_preview_ready",
          };
        }
      );
    },

    [runAction]
  );

  // ==========================================
  // 24. ESKİ BACKUP PLANINI İÇE AKTAR
  // ==========================================

  const importLegacy = useCallback(
    async (
      options: {
        archiveId: string;

        confirmed: boolean;

        replaceExisting: boolean;

        mappedMemberId?: string;

        confirmedUserId: string;

        confirmedGroupId: string;
      }
    ): Promise<boolean> => {
      if (!options.confirmed) {
        return false;
      }

      return runAction(
        "import",

        async (
          context,

          previous
        ) => {
          const workspace =
            previous.workspace;

          if (
            !workspace ||

            !workspace.canEdit ||

            context.userId !==
              options.confirmedUserId ||

            context.groupId !==
              options.confirmedGroupId
          ) {
            throw new Error(
              "Account or group changed. Confirm the import again."
            );
          }

          if (previous.draft) {
            throw new Error(
              "Review unsaved changes before importing."
            );
          }

          const preview =
            previous.legacyPreview;

          if (
            !preview ||

            preview.archiveId !==
              options.archiveId
          ) {
            throw new Error(
              "Preview the legacy backup before importing."
            );
          }

          if (
            workspace.saved &&

            !options.replaceExisting
          ) {
            throw new Error(
              "Explicit confirmation is required to replace the active backup."
            );
          }

          if (
            preview.requiresMemberMapping &&

            !options.mappedMemberId
          ) {
            throw new Error(
              "Select the corresponding real group member."
            );
          }

          // Eski arşivdeki manuel üyeler
          // gerçek hesap olarak oluşturulmaz.
          //
          // Orijinal arşiv silinmez.

          const result =
            await importLegacyBackupPlan({
              archiveId:
                options.archiveId,

              groupId:
                context.groupId,

              expectedRevision:
                workspace.revision,

              confirmed: true,

              replaceExisting:
                options.replaceExisting,

              mappedMemberId:
                options.mappedMemberId,

              expectedUserId:
                context.userId,
            });

          return reloadAfterWrite(
            context,

            result.saved,

            "legacy_imported"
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
  // 25. ESKİ PLAN ÖNİZLEMESİNİ KAPAT
  // ==========================================

  const clearLegacyPreview = useCallback(
    () => {
      if (stateRef.current.busy) {
        return;
      }

      publish({
        legacyPreview: null,

        notice: null,
      });
    },

    [publish]
  );

  // ==========================================
  // 26. GERÇEK ALTERNATİF İLANLARI YÜKLE
  // ==========================================

  const loadAlternatives = useCallback(
    async (): Promise<boolean> => {
      const context =
        getContext();

      const current =
        stateRef.current;

      if (
        !context ||

        context.groupId !== groupId ||

        !current.workspace ||

        current.loading ||

        current.busy ||

        current.alternativesLoading
      ) {
        return false;
      }

      const plan =
        copyPlan(
          current.draft ??
          current.workspace.plan
        );

      const localGroup =
        toBackupGroup(
          current.workspace.group
        );

      if (
        !validBackup(
          localGroup,

          plan
        )
      ) {
        publish({
          alternativesError:
            "Complete the backup scenario before searching for alternatives.",
        });

        return false;
      }

      const request =
        ++alternativeRequest.current;

      publish({
        alternativesLoading: true,

        alternativesError: null,

        alternatives: [],
      });

      try {
        const alternatives =
          await getBackupAlternatives(
            context.groupId,

            plan,

            context.userId
          );

        if (
          !isCurrent(context) ||

          request !==
            alternativeRequest.current
        ) {
          return false;
        }

        const latest =
          stateRef.current;

        const latestPlan =
          latest.draft ??
          latest.workspace?.plan;

        if (
          !latestPlan ||

          !sameBackupPlan(
            latestPlan,

            plan
          )
        ) {
          return false;
        }

        publish({
          alternatives,

          alternativesError: null,
        });

        return true;
      } catch (reason) {
        if (
          isCurrent(context) &&

          request ===
            alternativeRequest.current
        ) {
          publish({
            alternativesError:
              errorMessage(reason),
          });
        }

        return false;
      } finally {
        if (
          isCurrent(context) &&

          request ===
            alternativeRequest.current
        ) {
          publish({
            alternativesLoading: false,
          });
        }
      }
    },

    [
      groupId,
      getContext,
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 27. BİLDİRİMLERİ TEMİZLE
  // ==========================================

  const clearNotice = useCallback(
    () => {
      if (stateRef.current.busy) {
        return;
      }

      publish({
        notice: null,
      });
    },

    [publish]
  );

  const clearError = useCallback(
    () => {
      if (
        stateRef.current.busy ||

        stateRef.current.loading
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
  // 28. PERİYODİK BACKUP SENKRONİZASYONU
  // ==========================================

  // Kullanıcı formu düzenlerken
  // uzaktaki kayıt taslağın üzerine yazılmaz.
  //
  // Taslak yoksa 30 saniyede bir
  // mevcut plan kontrol edilir.

  useEffect(() => {
    if (
      state.mode !== "cloud" ||

      !state.userId ||

      !state.groupId ||

      state.groupId !== groupId
    ) {
      return;
    }

    let active = true;

    let fetching = false;

    async function syncWorkspace() {
      const context =
        getContext();

      const previous =
        stateRef.current;

      if (
        !active ||

        fetching ||

        !context ||

        previous.busy ||

        previous.loading ||

        previous.draft ||

        previous.legacyPreview ||

        previous.alternativesLoading ||

        previous.error ||

        document.visibilityState !==
          "visible"
      ) {
        return;
      }

      fetching = true;

      try {
        const workspace =
          await getBackupWorkspace(
            context.groupId,

            context.userId
          );

        const latest =
          stateRef.current;

        // Sorgu devam ederken kullanıcı
        // yeni bir taslak oluşturduysa
        // onu koru.

        if (
          !active ||

          !isCurrent(context) ||

          latest.busy ||

          latest.loading ||

          latest.draft ||

          latest.legacyPreview ||

          latest.alternativesLoading ||

          latest.workspace !==
            previous.workspace
        ) {
          return;
        }

        const changed =
          workspace.revision !==
            previous.workspace?.revision ||

          JSON.stringify(
            workspace.group
          ) !==

          JSON.stringify(
            previous.workspace?.group
          );

        if (changed) {
          alternativeRequest.current += 1;
        }

        publish({
          workspace,

          ...(changed
            ? {
                alternatives: [],

                alternativesLoading: false,

                alternativesError: null,
              }
            : {}),
        });
      } catch (reason) {
        if (
          active &&

          isCurrent(context) &&

          !stateRef.current.busy &&

          !stateRef.current.loading &&

          !stateRef.current.draft &&

          !stateRef.current.legacyPreview &&

          stateRef.current.workspace ===
            previous.workspace
        ) {
          publish({
            error:
              errorMessage(reason),
          });
        }
      } finally {
        fetching = false;
      }
    }

    const interval =
      window.setInterval(
        () => {
          void syncWorkspace();
        },

        30000
      );

    function handleFocus() {
      void syncWorkspace();
    }

    window.addEventListener(
      "focus",

      handleFocus
    );

    return () => {
      active = false;

      window.clearInterval(
        interval
      );

      window.removeEventListener(
        "focus",

        handleFocus
      );
    };
  }, [
    groupId,

    state.mode,

    state.userId,

    state.groupId,

    getContext,

    isCurrent,

    publish,
  ]);

  // ==========================================
  // 29. GÜNCEL PLAN VE HESAPLAMALAR
  // ==========================================

  // Grup değiştiği ilk render sırasında
  // önceki grubun bilgilerini gösterme.

  const visible =
    state.groupId === groupId

      ? state

      : initialState(groupId);

  const workspace =
    visible.workspace;

  const plan =
    visible.draft ??
    workspace?.plan ??
    null;

  const group =
    workspace?.group ??
    null;

  const localGroup =
    group

      ? toBackupGroup(group)

      : null;

  const valid =
    Boolean(
      plan &&

      localGroup &&

      validBackup(
        localGroup,

        plan
      )
    );

  const dirty =
    Boolean(
      visible.draft &&

      workspace &&

      !sameBackupPlan(
        visible.draft,

        workspace.plan
      )
    );

  const contextMatches =
    Boolean(
      plan &&

      localGroup &&

      plan.scope ===
        backupScope(localGroup)
    );

  const impact =
    group && plan && valid

      ? calculateBackupImpact(
          group,

          plan
        )

      : null;

  const rankedCandidates =
    group && plan && valid

      ? rankCloudBackupCandidates(
          group,

          plan
        )

      : [];

  const canEdit =
    Boolean(
      workspace?.canEdit &&

      visible.mode === "cloud" &&

      !visible.loading &&

      !visible.busy &&

      !visible.error
    );

  const canSave =
    canEdit &&

    valid &&

    (
      dirty ||

      workspace?.saved === null
    );

  const defaultPlan =
    localGroup

      ? blankBackup(localGroup)

      : null;

  // ==========================================
  // 30. FRONTEND API
  // ==========================================

  return {
    ...visible,

    group,

    plan,

    defaultPlan,

    saved:
      workspace?.saved ??
      null,

    history:
      workspace?.history ??
      [],

    revision:
      workspace?.revision ??
      0,

    ready:
      visible.mode !== "loading" &&

      !visible.loading,

    authenticated:
      visible.mode === "cloud" &&

      visible.userId !== null,

    isOwner:
      workspace?.isOwner ??
      false,

    archived:
      group?.archived ??
      false,

    valid,

    dirty,

    hasDraft:
      visible.draft !== null,

    contextMatches,

    canEdit,

    canSave,

    impact,

    rankedCandidates,

    saving:
      visible.action === "save",

    resetting:
      visible.action === "reset",

    restoring:
      visible.action === "restore",

    previewing:
      visible.action === "preview",

    importing:
      visible.action === "import",

    setDraft,

    setKind,

    setMember,

    setDates,

    addCandidate:
      addBackupCandidate,

    updateCandidate:
      updateBackupCandidate,

    removeCandidate:
      removeBackupCandidate,

    discardDraft,

    savePlan,

    resetPlan,

    restoreHistory,

    adaptToCurrentGroup,

    previewLegacy,

    importLegacy,

    clearLegacyPreview,

    loadAlternatives,

    refresh,

    clearNotice,

    clearError,
  };
}
