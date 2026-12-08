
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { supabase } from "@/lib/supabase/client";

import {
  reportReasons,
  subscribeTrust,
  type ReportReason,
} from "@/lib/trustPlan";

import {
  getSafetyWorkspace,
  getModerationWorkspace,
  createCloudSafetyReport,
  withdrawCloudSafetyReport,
  moderateSafetyReport,
  getSafetyReport,
  getSafetyReportHistory,
  setCloudUserBlock,
  canContactUser,
  requestCloudRoomVerification,
  moderateRoomVerification,
  getRoomVerification,
  getPublicRoomVerification,
  getRoomVerificationHistory,
  getUserBlockHistory,
  getLegacySafetyEntries,
  getLegacySafetyArchives,
  findUnarchivedSafetyEntries,
  migrateLegacySafety,
  createSafetyArchiveExport,
  createSafetyReportExport,
  createVerificationExport,
  subscribeCloudTrust,
  isActiveSafetyReport,
  isValidReportDraft,
  canWithdrawSafetyReport,
  canRequestRoomVerification,
  canModerateVerification,
  getSafetyReportCounts,
  getVerificationCounts,

  type ReportTarget,
  type CloudReportDraft,
  type CloudSafetyReport,
  type CloudReportHistory,
  type CloudRoomVerification,
  type ModerationStatus,
  type VerificationDecision,
  type PublicRoomVerification,
  type SafetyAuditEntry,
  type SafetyWorkspace,
  type ModerationWorkspace,
  type LegacySafetyEntry,
  type SafetyLegacyArchive,
} from "@/lib/supabase/trust";

// ============================================
// 1. STATE MODELLERİ
// ============================================

export type TrustMode =
  | "loading"
  | "guest"
  | "cloud";

export type TrustOperation =
  | "report"
  | "withdraw"
  | "block"
  | "unblock"
  | "verification"
  | "moderate_report"
  | "moderate_verification"
  | "moderation"
  | "history"
  | "contact"
  | "migration"
  | "export"
  | null;

export type VerificationDraft = {
  roomId: string;
  revision: number;
  checklist: boolean[];
  hostNote: string;
};

export type TrustHistory =
  | {
      kind: "report";
      reportId: string;
      entries: CloudReportHistory[];
    }
  | {
      kind: "verification";
      roomId: string;
      entries: SafetyAuditEntry[];
    }
  | {
      kind: "block";
      targetUserId: string;
      entries: SafetyAuditEntry[];
    };

export type TrustState = {
  mode: TrustMode;
  userId: string | null;

  workspace: SafetyWorkspace | null;

  moderation: ModerationWorkspace | null;
  moderationLoaded: boolean;
  moderationActiveOnly: boolean;

  reportDraft: CloudReportDraft;

  verificationDraft: VerificationDraft | null;

  history: TrustHistory | null;

  legacyEntries: LegacySafetyEntry[];
  archives: SafetyLegacyArchive[];

  loading: boolean;
  busy: boolean;
  action: TrustOperation;

  error: string | null;
  notice: string | null;

  needsRefresh: boolean;
};

type Context = {
  generation: number;
  userId: string;
};

type Patch = Partial<TrustState>;

type Options = {
  moderation?: boolean;
  initialTarget?: ReportTarget;
};

// ============================================
// 2. BAŞLANGIÇ DURUMU
// ============================================

function copyTarget(
  target: ReportTarget
): ReportTarget {
  switch (target.kind) {
    case "room":
      return {
        kind: "room",
        roomId: target.roomId,
      };

    case "user":
      return {
        kind: "user",
        userId: target.userId,
      };

    case "general":
      return {
        kind: "general",
        label: target.label,
      };
  }
}

function emptyReport(
  target?: ReportTarget
): CloudReportDraft {
  return {
    target: target
      ? copyTarget(target)
      : {
          kind: "general",
          label: "",
        },

    reason: "other",

    details: "",
  };
}

function initialState(
  target?: ReportTarget
): TrustState {
  return {
    mode: "loading",
    userId: null,

    workspace: null,

    moderation: null,
    moderationLoaded: false,
    moderationActiveOnly: true,

    reportDraft: emptyReport(target),

    verificationDraft: null,

    history: null,

    legacyEntries: [],
    archives: [],

    loading: true,
    busy: false,
    action: null,

    error: null,
    notice: null,

    needsRefresh: false,
  };
}

// ============================================
// 3. ORTAK YARDIMCI FONKSİYONLAR
// ============================================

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

  return "Safety operation failed.";
}

function readLegacyEntries():
  LegacySafetyEntry[] {
  if (typeof window === "undefined") {
    return [];
  }

  return getLegacySafetyEntries();
}

function validText(
  value: string,
  maximum: number,
  minimum = 0
): boolean {
  if (typeof value !== "string") {
    return false;
  }

  const length =
    Array.from(value.trim()).length;

  return (
    length >= minimum &&
    length <= maximum
  );
}

function upsertByKey<T>(
  entries: T[],
  saved: T,
  key: (entry: T) => string
): T[] {
  const savedKey = key(saved);

  if (
    entries.some(
      (entry) => key(entry) === savedKey
    )
  ) {
    return entries.map(
      (entry) =>
        key(entry) === savedKey
          ? saved
          : entry
    );
  }

  return [saved, ...entries];
}

function targetKey(
  target?: ReportTarget
): string {
  if (!target) {
    return JSON.stringify({
      kind: "general",
      label: "",
    });
  }

  return JSON.stringify(
    copyTarget(target)
  );
}

function sortReports(
  reports: CloudSafetyReport[]
): CloudSafetyReport[] {
  return [...reports].sort(
    (first, second) =>
      second.createdAt.localeCompare(
        first.createdAt
      ) ||
      first.id.localeCompare(second.id)
  );
}

// ============================================
// 4. ŞİKAYET VE DOĞRULAMA ARAMA
// ============================================

function findReport(
  state: TrustState,
  reportId: string
): CloudSafetyReport | null {
  const own =
    state.workspace?.reports.find(
      (report) => report.id === reportId
    );

  const moderated =
    state.workspace?.isModerator
      ? state.moderation?.reports.find(
          (report) => report.id === reportId
        )
      : undefined;

  if (!own) {
    return moderated ?? null;
  }

  if (
    moderated &&
    moderated.revision > own.revision
  ) {
    return moderated;
  }

  return own;
}

function findVerification(
  state: TrustState,
  roomId: string
): CloudRoomVerification | null {
  const own =
    state.workspace?.verifications.find(
      (item) => item.roomId === roomId
    );

  const moderated =
    state.workspace?.isModerator
      ? state.moderation?.verifications.find(
          (item) => item.roomId === roomId
        )
      : undefined;

  if (!own) {
    return moderated ?? null;
  }

  if (
    moderated &&
    moderated.revision > own.revision
  ) {
    return moderated;
  }

  return own;
}

// ============================================
// 5. JSON DIŞA AKTARMA
// ============================================

function downloadJson(
  content: string,
  filename: string
): void {
  const blob = new Blob(
    [content],
    {
      type: "application/json;charset=utf-8",
    }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  try {
    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }
}

// ============================================
// 6. ANA REACT HOOK
// ============================================

// Kullanıcı güvenlik paneli:
// useTrust()
//
// Belirli bir ilana ait şikayet formu:
// useTrust({
//   initialTarget: {
//     kind: "room",
//     roomId
//   }
// })
//
// Moderatör paneli:
// useTrust({ moderation: true })

export function useTrust(
  options: Options = {}
) {
  const enableModeration =
    options.moderation === true;

  const initialTargetKey =
    targetKey(options.initialTarget);

  const [state, setState] =
    useState<TrustState>(
      () => initialState(options.initialTarget)
    );

  const stateRef = useRef(state);

  const mounted = useRef(false);
  const generation = useRef(0);
  const operationVersion = useRef(0);

  const authKnown = useRef(false);

  const userIdRef =
    useRef<string | null>(null);

  // ==========================================
  // 7. STATE YÖNETİMİ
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
  // 8. MODERATÖR VERİLERİNİ TEMİZLE
  // ==========================================

  // Moderatör yetkisi kaldırıldığında veya
  // yetki doğrulanamadığında özel yönetim
  // kayıtları ekranda tutulmaz.

  const clearSensitiveModeration =
    useCallback((): Patch => {
      const workspace =
        stateRef.current.workspace;

      return {
        workspace: workspace
          ? {
              ...workspace,
              isModerator: false,
            }
          : null,

        moderation: null,
        moderationLoaded: false,
        history: null,
      };
    }, []);

  // ==========================================
  // 9. CLOUD VERİLERİNİ OKU
  // ==========================================

  const readWorkspace = useCallback(
    async (
      context: Context,
      includeArchives = false,
      activeOnly =
        stateRef.current.moderationActiveOnly
    ): Promise<Patch> => {
      const workspace =
        await getSafetyWorkspace(
          context.userId
        );

      if (!isCurrent(context)) {
        return {};
      }

      if (!workspace.isModerator) {
        publish({
          moderation: null,
          moderationLoaded: false,
          history: null,

          workspace: {
            ...workspace,
            isModerator: false,
          },
        });
      }

      const shouldLoadModeration =
        enableModeration &&
        workspace.isModerator;

      const moderation =
        shouldLoadModeration
          ? await getModerationWorkspace(
              context.userId,
              activeOnly
            )
          : null;

      if (!isCurrent(context)) {
        return {};
      }

      const patch: Patch = {
        workspace,

        moderation,

        moderationLoaded:
          shouldLoadModeration,

        moderationActiveOnly:
          activeOnly,

        needsRefresh: false,
      };

      if (includeArchives) {
        const archives =
          await getLegacySafetyArchives(
            context.userId
          );

        if (!isCurrent(context)) {
          return {};
        }

        patch.archives = archives;
        patch.legacyEntries = readLegacyEntries();
      }

      return patch;
    },
    [
      enableModeration,
      isCurrent,
      publish,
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
    operationVersion.current += 1;

    const target =
      JSON.parse(initialTargetKey) as ReportTarget;

    publish(initialState(target));

    let active = true;

    let timer:
      ReturnType<typeof setTimeout> | null = null;

    function activateUser(
      userId: string | null
    ) {
      if (!active) return;

      if (
        authKnown.current &&
        userIdRef.current === userId
      ) {
        return;
      }

      authKnown.current = true;
      userIdRef.current = userId;

      generation.current += 1;
      operationVersion.current += 1;

      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }

      // Önceki hesaba ait özel
      // şikayetler, arşivler ve
      // moderatör kayıtları temizlenir.

      publish({
        ...initialState(target),

        mode: userId ? "cloud" : "guest",

        userId,

        loading: Boolean(userId),
      });

      if (!userId) return;

      const context: Context = {
        generation: generation.current,
        userId,
      };

      // Auth callback içerisinde doğrudan
      // Supabase sorgusu başlatılmaz.

      timer = setTimeout(() => {
        timer = null;

        void (async () => {
          try {
            const patch =
              await readWorkspace(
                context,
                true
              );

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
                ...clearSensitiveModeration(),

                loading: false,

                error: errorMessage(reason),

                needsRefresh: true,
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

    return () => {
      active = false;
      mounted.current = false;

      authKnown.current = false;
      userIdRef.current = null;

      generation.current += 1;
      operationVersion.current += 1;

      if (timer !== null) {
        clearTimeout(timer);
      }

      subscription.unsubscribe();
    };
  }, [
    initialTargetKey,
    isCurrent,
    publish,
    readWorkspace,
    clearSensitiveModeration,
  ]);

  // ==========================================
  // 11. ORTAK ASENKRON İŞLEM YÖNETİMİ
  // ==========================================

  const runAction = useCallback(
    async (
      action: Exclude<TrustOperation, null>,

      operation: (
        context: Context,
        previous: TrustState
      ) => Promise<Patch>,

      writesData = true
    ): Promise<boolean> => {
      const context = getContext();

      const previous = stateRef.current;

      if (
        !context ||
        previous.loading ||
        previous.busy
      ) {
        return false;
      }

      if (
        writesData &&
        previous.needsRefresh
      ) {
        publish({
          error:
            "Reload current safety data before making changes.",
        });

        return false;
      }

      operationVersion.current += 1;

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
            ...clearSensitiveModeration(),

            error:
              errorMessage(reason),

            needsRefresh: true,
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
      clearSensitiveModeration,
    ]
  );

  // ==========================================
  // 12. MANUEL VERİ YENİLEME
  // ==========================================

  const refresh = useCallback(
    async (): Promise<boolean> => {
      const context = getContext();

      const previous = stateRef.current;

      if (
        !context ||
        previous.busy ||
        previous.loading
      ) {
        return false;
      }

      operationVersion.current += 1;

      publish({
        loading: true,
        error: null,
        notice: null,
        moderation: null,
        moderationLoaded: false,
        history: null,
      });

      try {
        const patch =
          await readWorkspace(
            context,
            true
          );

        if (!isCurrent(context)) {
          return false;
        }

        publish({
          ...patch,
          history: null,
          needsRefresh: false,
          notice: "refreshed",
        });

        return true;
      } catch (reason) {
        if (isCurrent(context)) {
          publish({
            ...clearSensitiveModeration(),

            error: errorMessage(reason),

            needsRefresh: true,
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
      readWorkspace,
      clearSensitiveModeration,
    ]
  );

  // ==========================================
  // 13. KAYIT SONRASI VERİLERİ YENİLE
  // ==========================================

  const reloadAfterWrite = useCallback(
    async (
      context: Context,
      notice: string,
      extra: Patch = {},
      includeArchives = false
    ): Promise<Patch> => {
      if (!isCurrent(context)) {
        return {};
      }

      publish({
        ...extra,

        history: null,

        notice,

        needsRefresh: true,
      });

      try {
        const patch =
          await readWorkspace(
            context,
            includeArchives
          );

        if (!isCurrent(context)) {
          return {};
        }

        return {
          ...extra,
          ...patch,
          history: null,
          notice,
        };
      } catch (reason) {
        return {
          ...extra,
          ...clearSensitiveModeration(),

          notice,

          error:
            `Saved, but refresh failed: ${errorMessage(reason)}`,

          needsRefresh: true,
        };
      }
    },
    [
      isCurrent,
      publish,
      readWorkspace,
      clearSensitiveModeration,
    ]
  );

  // ==========================================
  // 14. ŞİKAYET TASLAĞINI DÜZENLE
  // ==========================================

  const setReportTarget = useCallback(
    (target: ReportTarget) => {
      const current = stateRef.current;

      if (
        current.loading ||
        current.busy
      ) {
        return;
      }

      publish({
        reportDraft: {
          ...current.reportDraft,

          target: copyTarget(target),
        },

        notice: null,
      });
    },
    [publish]
  );

  const setReportReason = useCallback(
    (reason: ReportReason) => {
      const current = stateRef.current;

      if (
        current.loading ||
        current.busy ||
        !reportReasons.includes(reason)
      ) {
        return;
      }

      publish({
        reportDraft: {
          ...current.reportDraft,
          reason,
        },
      });
    },
    [publish]
  );

  const setReportDetails = useCallback(
    (details: string) => {
      const current = stateRef.current;

      if (
        current.loading ||
        current.busy ||
        Array.from(details).length > 1000
      ) {
        return;
      }

      publish({
        reportDraft: {
          ...current.reportDraft,
          details,
        },
      });
    },
    [publish]
  );

  const setReportDraft = useCallback(
    (draft: CloudReportDraft) => {
      const current = stateRef.current;

      if (
        current.loading ||
        current.busy ||
        !reportReasons.includes(draft.reason) ||
        Array.from(draft.details).length > 1000
      ) {
        return;
      }

      publish({
        reportDraft: {
          target: copyTarget(draft.target),

          reason: draft.reason,

          details: draft.details,
        },
      });
    },
    [publish]
  );

  const discardReportDraft = useCallback(
    (confirmed: boolean): boolean => {
      if (
        !confirmed ||
        stateRef.current.loading ||
        stateRef.current.busy
      ) {
        return false;
      }

      publish({
        reportDraft: emptyReport(
          stateRef.current.reportDraft.target
        ),

        notice: null,
      });

      return true;
    },
    [publish]
  );

  // ==========================================
  // 15. GERÇEK ŞİKAYET GÖNDER
  // ==========================================

  const submitReport = useCallback(
    async (
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "report",

        async (context, previous) => {
          const draft =
            previous.reportDraft;

          if (!isValidReportDraft(draft)) {
            throw new Error(
              "Complete the report form."
            );
          }

          const saved =
            await createCloudSafetyReport(
              draft,
              true,
              context.userId
            );

          const workspace =
            previous.workspace;

          return reloadAfterWrite(
            context,
            "report_submitted",
            {
              workspace: workspace
                ? {
                    ...workspace,

                    reports: sortReports(
                      upsertByKey(
                        workspace.reports,
                        saved,
                        (item) => item.id
                      )
                    ),
                  }
                : null,

              reportDraft:
                emptyReport(draft.target),
            }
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
  // 16. ŞİKAYETİ GERİ ÇEK
  // ==========================================

  const withdrawReport = useCallback(
    async (
      reportId: string,
      revision: number,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "withdraw",

        async (context, previous) => {
          const report =
            findReport(
              previous,
              reportId
            );

          if (
            !report ||
            report.revision !== revision ||
            !canWithdrawSafetyReport(
              report,
              context.userId
            )
          ) {
            throw new Error(
              "Report withdrawal unavailable."
            );
          }

          const saved =
            await withdrawCloudSafetyReport(
              reportId,
              revision,
              true,
              context.userId
            );

          return reloadAfterWrite(
            context,
            "report_withdrawn",
            {
              workspace: previous.workspace
                ? {
                    ...previous.workspace,

                    reports: upsertByKey(
                      previous.workspace.reports,
                      saved,
                      (item) => item.id
                    ),
                  }
                : null,
            }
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
  // 17. KULLANICI ENGELLEME
  // ==========================================

  const setBlocked = useCallback(
    async (
      targetUserId: string,
      active: boolean,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        active ? "block" : "unblock",

        async (context, previous) => {
          if (
            targetUserId === context.userId
          ) {
            throw new Error(
              "You cannot block your own account."
            );
          }

          const saved =
            await setCloudUserBlock(
              targetUserId,
              active,
              true,
              context.userId
            );

          const workspace =
            previous.workspace;

          return reloadAfterWrite(
            context,

            active
              ? "user_blocked"
              : "user_unblocked",

            {
              workspace: workspace
                ? {
                    ...workspace,

                    blocks: upsertByKey(
                      workspace.blocks,
                      saved,
                      (item) => item.blockedId
                    ),
                  }
                : null,
            }
          );
        }
      );
    },
    [
      reloadAfterWrite,
      runAction,
    ]
  );

  const blockUser = useCallback(
    (
      targetUserId: string,
      confirmed: boolean
    ) => {
      return setBlocked(
        targetUserId,
        true,
        confirmed
      );
    },
    [setBlocked]
  );

  const unblockUser = useCallback(
    (
      targetUserId: string,
      confirmed: boolean
    ) => {
      return setBlocked(
        targetUserId,
        false,
        confirmed
      );
    },
    [setBlocked]
  );

  // ==========================================
  // 18. İLETİŞİM İZNİNİ KONTROL ET
  // ==========================================

  // true: İletişime izin var.
  // false: İletişime izin yok.
  // null: Kontrol gerçekleştirilemedi.

  const checkContact = useCallback(
    async (
      targetUserId: string
    ): Promise<boolean | null> => {
      let allowed: boolean | null = null;

      const success = await runAction(
        "contact",

        async (context) => {
          const result =
            await canContactUser(
              targetUserId,
              context.userId
            );

          if (isCurrent(context)) {
            allowed = result;
          }

          return {};
        },

        false
      );

      return success ? allowed : null;
    },
    [
      isCurrent,
      runAction,
    ]
  );

  // ==========================================
  // 19. DOĞRULAMA TASLAĞI OLUŞTUR
  // ==========================================

  const beginVerification = useCallback(
    (
      roomId: string,
      replaceExistingDraft = false
    ): boolean => {
      const current = stateRef.current;

      if (
        !current.userId ||
        !current.workspace ||
        current.loading ||
        current.busy ||
        current.needsRefresh
      ) {
        return false;
      }

      const room =
        current.workspace.ownedRooms.find(
          (item) => item.id === roomId
        );

      if (!room) {
        return false;
      }

      const verification =
        current.workspace.verifications.find(
          (item) => item.roomId === roomId
        ) ?? null;

      if (
        !canRequestRoomVerification(
          room,
          verification,
          current.userId
        )
      ) {
        return false;
      }

      if (
        current.verificationDraft &&
        !replaceExistingDraft
      ) {
        return false;
      }

      publish({
        verificationDraft: {
          roomId,

          revision:
            verification?.revision ?? 0,

          checklist: [
            false,
            false,
            false,
          ],

          hostNote:
            verification?.hostNote ?? "",
        },

        notice: null,
      });

      return true;
    },
    [publish]
  );

  // ==========================================
  // 20. DOĞRULAMA HAZIRLIK LİSTESİ
  // ==========================================

  const setVerificationChecklist =
    useCallback(
      (checklist: boolean[]) => {
        const current = stateRef.current;

        if (
          current.loading ||
          current.busy ||
          !current.verificationDraft ||
          checklist.length !== 3 ||
          !checklist.every(
            (item) => typeof item === "boolean"
          )
        ) {
          return;
        }

        publish({
          verificationDraft: {
            ...current.verificationDraft,

            checklist: [...checklist],
          },
        });
      },
      [publish]
    );

  const toggleVerificationItem =
    useCallback(
      (index: number) => {
        const draft =
          stateRef.current.verificationDraft;

        if (
          !draft ||
          !Number.isInteger(index) ||
          index < 0 ||
          index > 2
        ) {
          return;
        }

        const checklist =
          [...draft.checklist];

        checklist[index] =
          !checklist[index];

        setVerificationChecklist(
          checklist
        );
      },
      [setVerificationChecklist]
    );

  // ==========================================
  // 21. DOĞRULAMA BAŞVURU NOTU
  // ==========================================

  const setVerificationNote = useCallback(
    (hostNote: string) => {
      const current = stateRef.current;

      if (
        current.loading ||
        current.busy ||
        !current.verificationDraft ||
        Array.from(hostNote).length > 1000
      ) {
        return;
      }

      publish({
        verificationDraft: {
          ...current.verificationDraft,
          hostNote,
        },
      });
    },
    [publish]
  );

  const discardVerificationDraft =
    useCallback(
      (confirmed: boolean): boolean => {
        if (
          !confirmed ||
          stateRef.current.busy ||
          stateRef.current.loading
        ) {
          return false;
        }

        publish({
          verificationDraft: null,
        });

        return true;
      },
      [publish]
    );

  // ==========================================
  // 22. GERÇEK DOĞRULAMA BAŞVURUSU
  // ==========================================

  const submitVerification = useCallback(
    async (
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "verification",

        async (context, previous) => {
          const draft =
            previous.verificationDraft;

          if (
            !draft ||
            !previous.workspace
          ) {
            throw new Error(
              "Verification draft unavailable."
            );
          }

          const room =
            previous.workspace.ownedRooms.find(
              (item) =>
                item.id === draft.roomId
            );

          const current =
            previous.workspace.verifications.find(
              (item) =>
                item.roomId === draft.roomId
            ) ?? null;

          if (
            !room ||
            !canRequestRoomVerification(
              room,
              current,
              context.userId
            ) ||
            (current?.revision ?? 0) !==
              draft.revision
          ) {
            throw new Error(
              "Verification changed. Review current records."
            );
          }

          if (
            draft.checklist.length !== 3 ||
            !draft.checklist.every(Boolean) ||
            !validText(draft.hostNote, 1000)
          ) {
            throw new Error(
              "Complete the verification preparation checklist."
            );
          }

          const saved =
            await requestCloudRoomVerification(
              draft.roomId,
              draft.checklist,
              draft.hostNote,
              draft.revision,
              true,
              context.userId
            );

          return reloadAfterWrite(
            context,
            "verification_submitted",
            {
              workspace: {
                ...previous.workspace,

                verifications: upsertByKey(
                  previous.workspace.verifications,
                  saved,
                  (item) => item.roomId
                ),
              },

              verificationDraft: null,
            }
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
  // 23. MODERASYON VERİLERİNİ YÜKLE
  // ==========================================

  const loadModeration = useCallback(
    async (
      activeOnly = true
    ): Promise<boolean> => {
      if (!enableModeration) {
        return false;
      }

      return runAction(
        "moderation",

        async (context, previous) => {
          if (
            previous.needsRefresh ||
            !previous.workspace?.isModerator
          ) {
            throw new Error(
              "Moderator access required."
            );
          }

          const moderation =
            await getModerationWorkspace(
              context.userId,
              activeOnly
            );

          return {
            moderation,

            moderationLoaded: true,

            moderationActiveOnly:
              activeOnly,

            history: null,
          };
        },

        false
      );
    },
    [
      enableModeration,
      runAction,
    ]
  );

  // ==========================================
  // 24. MODERATÖR ŞİKAYET KARARI
  // ==========================================

  const moderateReport = useCallback(
    async (
      reportId: string,
      status: ModerationStatus,
      resolution: string,
      revision: number,
      confirmed: boolean
    ): Promise<boolean> => {
      if (
        !confirmed ||
        !enableModeration
      ) {
        return false;
      }

      return runAction(
        "moderate_report",

        async (context, previous) => {
          if (
            !previous.workspace?.isModerator
          ) {
            throw new Error(
              "Moderator access required."
            );
          }

          const report =
            findReport(previous, reportId);

          if (
            !report ||
            report.revision !== revision ||
            !isActiveSafetyReport(report) ||
            report.reporterId === context.userId ||
            report.targetUserId === context.userId
          ) {
            throw new Error(
              "Invalid moderation action."
            );
          }

          if (
            !validText(
              resolution,
              1000,
              status === "reviewing" ? 0 : 1
            )
          ) {
            throw new Error(
              "Invalid moderation response."
            );
          }

          const saved =
            await moderateSafetyReport(
              reportId,
              status,
              resolution,
              revision,
              true,
              context.userId
            );

          const moderation =
            previous.moderation;

          let reports = moderation
            ? upsertByKey(
                moderation.reports,
                saved,
                (item) => item.id
              )
            : [];

          if (
            previous.moderationActiveOnly
          ) {
            reports = reports.filter(
              isActiveSafetyReport
            );
          }

          return reloadAfterWrite(
            context,
            `report_${saved.status}`,
            {
              moderation: moderation
                ? {
                    ...moderation,
                    reports,
                  }
                : null,
            }
          );
        }
      );
    },
    [
      enableModeration,
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 25. MODERATÖR DOĞRULAMA KARARI
  // ==========================================

  const moderateVerification = useCallback(
    async (
      roomId: string,
      decision: VerificationDecision,
      moderatorNote: string,
      revision: number,
      confirmed: boolean
    ): Promise<boolean> => {
      if (
        !confirmed ||
        !enableModeration
      ) {
        return false;
      }

      return runAction(
        "moderate_verification",

        async (context, previous) => {
          const verification =
            findVerification(
              previous,
              roomId
            );

          if (
            !verification ||
            verification.revision !== revision ||
            !canModerateVerification(
              verification,
              decision,
              context.userId,
              previous.workspace?.isModerator === true
            )
          ) {
            throw new Error(
              "Invalid verification decision."
            );
          }

          if (
            !validText(
              moderatorNote,
              1000,
              1
            )
          ) {
            throw new Error(
              "A decision explanation is required."
            );
          }

          const saved =
            await moderateRoomVerification(
              roomId,
              decision,
              moderatorNote,
              revision,
              true,
              context.userId
            );

          const moderation =
            previous.moderation;

          let verifications = moderation
            ? upsertByKey(
                moderation.verifications,
                saved,
                (item) => item.roomId
              )
            : [];

          if (
            previous.moderationActiveOnly
          ) {
            verifications =
              verifications.filter(
                (item) =>
                  item.status === "pending"
              );
          }

          return reloadAfterWrite(
            context,
            `verification_${saved.status}`,
            {
              moderation: moderation
                ? {
                    ...moderation,
                    verifications,
                  }
                : null,
            }
          );
        }
      );
    },
    [
      enableModeration,
      reloadAfterWrite,
      runAction,
    ]
  );

  // ==========================================
  // 26. ŞİKAYET DEĞİŞİKLİK GEÇMİŞİ
  // ==========================================

  const loadReportHistory = useCallback(
    async (
      reportId: string
    ): Promise<boolean> => {
      return runAction(
        "history",

        async (context, previous) => {
          const report =
            findReport(
              previous,
              reportId
            );

          if (!report) {
            throw new Error(
              "Report unavailable."
            );
          }

          const entries =
            await getSafetyReportHistory(
              reportId,
              context.userId
            );

          return {
            history: {
              kind: "report",
              reportId,
              entries,
            },
          };
        },

        false
      );
    },
    [runAction]
  );

  // ==========================================
  // 27. DOĞRULAMA DEĞİŞİKLİK GEÇMİŞİ
  // ==========================================

  const loadVerificationHistory =
    useCallback(
      async (
        roomId: string
      ): Promise<boolean> => {
        return runAction(
          "history",

          async (context, previous) => {
            if (
              !findVerification(
                previous,
                roomId
              )
            ) {
              throw new Error(
                "Verification unavailable."
              );
            }

            const entries =
              await getRoomVerificationHistory(
                roomId,
                context.userId
              );

            return {
              history: {
                kind: "verification",
                roomId,
                entries,
              },
            };
          },

          false
        );
      },
      [runAction]
    );

  // ==========================================
  // 28. KULLANICI ENGELLEME GEÇMİŞİ
  // ==========================================

  const loadBlockHistory = useCallback(
    async (
      targetUserId: string
    ): Promise<boolean> => {
      return runAction(
        "history",

        async (context, previous) => {
          const block =
            previous.workspace?.blocks.find(
              (item) =>
                item.blockedId === targetUserId
            );

          if (!block) {
            throw new Error(
              "Block record unavailable."
            );
          }

          const entries =
            await getUserBlockHistory(
              targetUserId,
              context.userId
            );

          return {
            history: {
              kind: "block",
              targetUserId,
              entries,
            },
          };
        },

        false
      );
    },
    [runAction]
  );

  const clearHistory = useCallback(
    () => {
      if (stateRef.current.busy) {
        return;
      }

      publish({
        history: null,
      });
    },
    [publish]
  );

  // ==========================================
  // 29. ESKİ GÜVENLİK VERİLERİNİ ARŞİVLE
  // ==========================================

  // Yerel şikayetler otomatik gönderilmez.
  //
  // Yerel değerlendirmeler yayınlanmaz.
  //
  // Yerel hazırlık listeleri gerçek
  // doğrulama rozeti oluşturmaz.

  const importLegacy = useCallback(
    async (
      selectedKeys: string[],
      confirmed: boolean,
      confirmedUserId: string,
      reviewedEntries: LegacySafetyEntry[]
    ): Promise<boolean> => {
      if (
        !confirmed ||
        selectedKeys.length === 0
      ) {
        return false;
      }

      return runAction(
        "migration",

        async (context) => {
          if (
            context.userId !== confirmedUserId
          ) {
            throw new Error(
              "Account changed. Confirm migration again."
            );
          }

          const result =
            await migrateLegacySafety(
              [...new Set(selectedKeys)],
              true,
              context.userId,
              reviewedEntries
            );

          return reloadAfterWrite(
            context,
            `legacy_archived:${result.processed}`,
            {},
            true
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
  // 30. ESKİ ARŞİVİ DIŞA AKTAR
  // ==========================================

  const exportArchive = useCallback(
    async (
      archiveId: string
    ): Promise<boolean> => {
      return runAction(
        "export",

        async (context, previous) => {
          const archive =
            previous.archives.find(
              (item) =>
                item.id === archiveId
            );

          if (!archive) {
            throw new Error(
              "Archive unavailable."
            );
          }

          const archives =
            await getLegacySafetyArchives(
              context.userId
            );

          if (!isCurrent(context)) {
            return {};
          }

          const verified =
            archives.find(
              (item) =>
                item.id === archiveId &&
                item.rawData === archive.rawData &&
                item.sourceKey === archive.sourceKey
            );

          if (!verified) {
            throw new Error(
              "Archive access could not be verified."
            );
          }

          downloadJson(
            createSafetyArchiveExport(
              verified
            ),

            `rooma-safety-archive-${archiveId}.json`
          );

          return {
            notice: "export_started",
          };
        },

        false
      );
    },
    [
      isCurrent,
      runAction,
    ]
  );

  // ==========================================
  // 31. KENDİ ŞİKAYETİNİ DIŞA AKTAR
  // ==========================================

  // Moderatör panelinden üçüncü kişilerin
  // özel şikayetleri topluca aktarılamaz.
  //
  // Bu işlem yalnızca kullanıcının
  // kendi şikayetleri için sunulur.

  const exportReport = useCallback(
    async (
      reportId: string
    ): Promise<boolean> => {
      return runAction(
        "export",

        async (context, previous) => {
          const visible =
            previous.workspace?.reports.find(
              (item) =>
                item.id === reportId
            );

          if (
            !visible ||
            visible.reporterId !== context.userId
          ) {
            throw new Error(
              "Report export access denied."
            );
          }

          const report =
            await getSafetyReport(
              reportId,
              context.userId
            );

          const history =
            await getSafetyReportHistory(
              reportId,
              context.userId
            );

          const latest =
            await getSafetyReport(
              reportId,
              context.userId
            );

          if (!isCurrent(context)) {
            return {};
          }

          if (
            latest.reporterId !== context.userId ||
            latest.revision !== report.revision ||
            history.some(
              (item) =>
                item.revision >= report.revision
            )
          ) {
            throw new Error(
              "Report changed. Reload before exporting."
            );
          }

          downloadJson(
            createSafetyReportExport(
              report,
              history
            ),

            `rooma-safety-report-${reportId}.json`
          );

          return {
            notice: "export_started",
          };
        },

        false
      );
    },
    [
      isCurrent,
      runAction,
    ]
  );

  // ==========================================
  // 32. KENDİ İLAN DOĞRULAMANI DIŞA AKTAR
  // ==========================================

  const exportVerification = useCallback(
    async (
      roomId: string
    ): Promise<boolean> => {
      return runAction(
        "export",

        async (context, previous) => {
          const visible =
            previous.workspace?.verifications.find(
              (item) =>
                item.roomId === roomId
            );

          if (
            !visible ||
            visible.hostId !== context.userId
          ) {
            throw new Error(
              "Verification export access denied."
            );
          }

          const verification =
            await getRoomVerification(
              roomId,
              context.userId
            );

          if (
            !verification ||
            verification.hostId !== context.userId
          ) {
            throw new Error(
              "Verification unavailable."
            );
          }

          const history =
            await getRoomVerificationHistory(
              roomId,
              context.userId
            );

          const latest =
            await getRoomVerification(
              roomId,
              context.userId
            );

          if (!isCurrent(context)) {
            return {};
          }

          if (
            !latest ||
            latest.hostId !== context.userId ||
            latest.revision !== verification.revision
          ) {
            throw new Error(
              "Verification changed. Reload before exporting."
            );
          }

          downloadJson(
            createVerificationExport(
              verification,
              history
            ),

            `rooma-verification-${roomId}.json`
          );

          return {
            notice: "export_started",
          };
        },

        false
      );
    },
    [
      isCurrent,
      runAction,
    ]
  );

  // ==========================================
  // 33. OTOMATİK SENKRONİZASYON
  // ==========================================

  // Görünür sayfalarda 20 saniyede bir
  // güncel güvenlik kayıtları kontrol edilir.
  //
  // Moderatör yetkisi yeniden sorgulanır.
  //
  // Form taslakları değiştirilmez.

  useEffect(() => {
    if (
      state.mode !== "cloud" ||
      !state.userId
    ) {
      return;
    }

    let active = true;
    let fetching = false;

    async function syncTrust() {
      const context = getContext();

      const previous = stateRef.current;

      if (
        !active ||
        fetching ||
        !context ||
        previous.loading ||
        previous.busy ||
        previous.needsRefresh ||
        document.visibilityState !== "visible"
      ) {
        return;
      }

      const version =
        operationVersion.current;

      fetching = true;

      try {
        const patch =
          await readWorkspace(
            context,
            false
          );

        const current = stateRef.current;

        if (
          !active ||
          !isCurrent(context) ||
          current.loading ||
          current.busy ||
          current.needsRefresh ||
          operationVersion.current !== version
        ) {
          return;
        }

        const changed =
          JSON.stringify(patch.workspace) !==
            JSON.stringify(previous.workspace) ||

          JSON.stringify(patch.moderation) !==
            JSON.stringify(previous.moderation);

        publish({
          ...patch,

          ...(changed
            ? {
                history: null,
              }
            : {}),
        });
      } catch (reason) {
        if (
          active &&
          isCurrent(context) &&
          !stateRef.current.busy &&
          !stateRef.current.loading &&
          operationVersion.current === version
        ) {
          publish({
            ...clearSensitiveModeration(),

            error:
              errorMessage(reason),

            needsRefresh: true,
          });
        }
      } finally {
        fetching = false;
      }
    }

    function handleFocus() {
      void syncTrust();
    }

    function handleVisibility() {
      if (
        document.visibilityState === "visible"
      ) {
        void syncTrust();
      }
    }

    const timer = window.setInterval(
      () => {
        void syncTrust();
      },
      20000
    );

    const unsubscribe =
      subscribeCloudTrust(handleFocus);

    window.addEventListener(
      "focus",
      handleFocus
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    return () => {
      active = false;

      window.clearInterval(timer);

      unsubscribe();

      window.removeEventListener(
        "focus",
        handleFocus
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );
    };
  }, [
    state.mode,
    state.userId,
    getContext,
    isCurrent,
    publish,
    readWorkspace,
    clearSensitiveModeration,
  ]);

  // ==========================================
  // 34. ORİJİNAL LOCALSTORAGE SENKRONİZASYONU
  // ==========================================

  // trustPlan.ts içindeki mevcut
  // subscribeTrust fonksiyonu kullanılır.
  //
  // Yerel kayıtlar değiştirilmez.

  useEffect(() => {
    if (
      state.mode !== "cloud" ||
      !state.userId
    ) {
      return;
    }

    function handleLegacyChange() {
      const current = stateRef.current;

      if (
        current.loading ||
        current.busy ||
        current.mode !== "cloud"
      ) {
        return;
      }

      try {
        publish({
          legacyEntries:
            readLegacyEntries(),
        });
      } catch (reason) {
        publish({
          error:
            errorMessage(reason),
        });
      }
    }

    const unsubscribe =
      subscribeTrust(handleLegacyChange);

    window.addEventListener(
      "focus",
      handleLegacyChange
    );

    return () => {
      unsubscribe();

      window.removeEventListener(
        "focus",
        handleLegacyChange
      );
    };
  }, [
    state.mode,
    state.userId,
    publish,
  ]);

  // ==========================================
  // 35. BİLDİRİM YÖNETİMİ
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
  // 36. GÖRÜNTÜLENEBİLİR KAYITLAR
  // ==========================================

  const workspace = state.workspace;

  const authenticated =
    state.mode === "cloud" &&
    state.userId !== null;

  const isModerator =
    authenticated &&
    workspace?.isModerator === true &&
    !state.needsRefresh;

  const moderation =
    isModerator && enableModeration
      ? state.moderation
      : null;

  const reports =
    authenticated
      ? workspace?.reports ?? []
      : [];

  const blocks =
    authenticated
      ? workspace?.blocks ?? []
      : [];

  const verifications =
    authenticated
      ? workspace?.verifications ?? []
      : [];

  const ownedRooms =
    authenticated
      ? workspace?.ownedRooms ?? []
      : [];

  const reviews =
    authenticated
      ? workspace?.reviews ?? []
      : [];

  const activeReports =
    reports.filter(
      isActiveSafetyReport
    );

  const closedReports =
    reports.filter(
      (item) =>
        !isActiveSafetyReport(item)
    );

  const activeBlocks =
    blocks.filter(
      (item) => item.active
    );

  const inactiveBlocks =
    blocks.filter(
      (item) => !item.active
    );

  const pendingVerifications =
    verifications.filter(
      (item) =>
        item.status === "pending"
    );

  const verifiedRooms =
    verifications.filter(
      (item) =>
        item.status === "verified"
    );

  const unarchivedEntries =
    authenticated
      ? findUnarchivedSafetyEntries(
          state.legacyEntries,
          state.archives
        )
      : [];

  // ==========================================
  // 37. ARAYÜZ YETKİLERİ
  // ==========================================

  const canEdit =
    authenticated &&
    !state.loading &&
    !state.busy &&
    !state.needsRefresh;

  const canModerate =
    canEdit &&
    isModerator &&
    enableModeration;

  const reportDraftValid =
    canEdit &&
    isValidReportDraft(
      state.reportDraft
    ) &&
    !(
      state.reportDraft.target.kind === "user" &&
      state.reportDraft.target.userId === state.userId
    );

  const eligibleRooms =
    state.userId
      ? ownedRooms.filter((room) => {
          const current =
            verifications.find(
              (item) =>
                item.roomId === room.id
            ) ?? null;

          return canRequestRoomVerification(
            room,
            current,
            state.userId!
          );
        })
      : [];

  const verificationDraft =
    state.verificationDraft;

  const draftVerification =
    verificationDraft
      ? verifications.find(
          (item) =>
            item.roomId === verificationDraft.roomId
        ) ?? null
      : null;

  const verificationConflict =
    Boolean(
      verificationDraft &&
      (
        (draftVerification?.revision ?? 0) !==
          verificationDraft.revision ||

        !eligibleRooms.some(
          (room) =>
            room.id === verificationDraft.roomId
        )
      )
    );

  const verificationDraftValid =
    Boolean(
      canEdit &&
      verificationDraft &&
      !verificationConflict &&
      verificationDraft.checklist.length === 3 &&
      verificationDraft.checklist.every(Boolean) &&
      validText(
        verificationDraft.hostNote,
        1000
      )
    );

  // ==========================================
  // 38. ARAYÜZ YARDIMCI FONKSİYONLARI
  // ==========================================

  function canWithdraw(
    report: CloudSafetyReport
  ): boolean {
    return Boolean(
      canEdit &&
      state.userId &&
      canWithdrawSafetyReport(
        report,
        state.userId
      )
    );
  }

  function isBlocked(
    targetUserId: string
  ): boolean {
    return activeBlocks.some(
      (block) =>
        block.blockedId === targetUserId
    );
  }

  function canBlock(
    targetUserId: string
  ): boolean {
    return (
      canEdit &&
      targetUserId !== state.userId &&
      !isBlocked(targetUserId)
    );
  }

  function canUnblock(
    targetUserId: string
  ): boolean {
    return (
      canEdit &&
      isBlocked(targetUserId)
    );
  }

  function verificationFor(
    roomId: string
  ): CloudRoomVerification | null {
    return verifications.find(
      (item) =>
        item.roomId === roomId
    ) ?? null;
  }

  function canRequestVerification(
    roomId: string
  ): boolean {
    return (
      canEdit &&
      eligibleRooms.some(
        (room) => room.id === roomId
      )
    );
  }

  function canModerateReport(
    report: CloudSafetyReport
  ): boolean {
    return (
      canModerate &&
      isActiveSafetyReport(report) &&
      report.reporterId !== state.userId &&
      report.targetUserId !== state.userId &&

      !ownedRooms.some(
        (room) =>
          room.id === report.targetRoomId
      )
    );
  }

  function canDecideVerification(
    verification: CloudRoomVerification,
    decision: VerificationDecision
  ): boolean {
    return Boolean(
      canModerate &&
      state.userId &&
      canModerateVerification(
        verification,
        decision,
        state.userId,
        isModerator
      )
    );
  }

  // ==========================================
  // 39. FRONTEND API
  // ==========================================

  return {
    ...state,

    workspace,

    moderation,

    moderationLoaded:
      isModerator &&
      state.moderationLoaded,

    ready:
      state.mode !== "loading" &&
      !state.loading,

    authenticated,
    isModerator,

    canEdit,
    canModerate,

    reports,
    activeReports,
    closedReports,

    blocks,
    activeBlocks,
    inactiveBlocks,

    verifications,
    pendingVerifications,
    verifiedRooms,

    reviews,
    ownedRooms,
    eligibleRooms,

    moderationReports:
      moderation?.reports ?? [],

    moderationVerifications:
      moderation?.verifications ?? [],

    moderationReviews:
      moderation?.reviews ?? [],

    reportCounts:
      getSafetyReportCounts(reports),

    verificationCounts:
      getVerificationCounts(verifications),

    moderationReportCounts:
      getSafetyReportCounts(
        moderation?.reports ?? []
      ),

    moderationVerificationCounts:
      getVerificationCounts(
        moderation?.verifications ?? []
      ),

    reportDraftValid,

    verificationDraftValid,
    verificationConflict,

    unarchivedEntries,

    migrationAvailable:
      authenticated &&
      unarchivedEntries.length > 0,

    reporting:
      state.action === "report",

    withdrawing:
      state.action === "withdraw",

    blocking:
      state.action === "block",

    unblocking:
      state.action === "unblock",

    submittingVerification:
      state.action === "verification",

    moderatingReport:
      state.action === "moderate_report",

    moderatingVerification:
      state.action === "moderate_verification",

    loadingModeration:
      state.action === "moderation",

    loadingHistory:
      state.action === "history",

    checkingContact:
      state.action === "contact",

    migrating:
      state.action === "migration",

    exporting:
      state.action === "export",

    refresh,

    setReportTarget,
    setReportReason,
    setReportDetails,
    setReportDraft,
    discardReportDraft,

    submitReport,
    withdrawReport,

    blockUser,
    unblockUser,
    setBlocked,
    checkContact,

    beginVerification,
    setVerificationChecklist,
    toggleVerificationItem,
    setVerificationNote,
    discardVerificationDraft,
    submitVerification,

    loadModeration,
    moderateReport,
    moderateVerification,

    loadReportHistory,
    loadVerificationHistory,
    loadBlockHistory,
    clearHistory,

    importLegacy,
    exportArchive,
    exportReport,
    exportVerification,

    canWithdraw,
    isBlocked,
    canBlock,
    canUnblock,

    verificationFor,
    canRequestVerification,

    canModerateReport,
    canDecideVerification,

    clearNotice,
    clearError,
  };
}

// ============================================
// 40. HERKESE AÇIK İLAN DOĞRULAMA HOOK'U
// ============================================

// Bu hook ilan kartları ve ilan detay
// sayfalarında kullanılabilir.
//
// Kullanıcının giriş yapması gerekmez.
//
// Yerel hazırlık listesi üzerinden
// gerçek doğrulama rozeti oluşturulmaz.

type PublicVerificationState = {
  roomId: string | null;

  verification: PublicRoomVerification | null;

  loading: boolean;

  error: string | null;
};

export function usePublicRoomVerification(
  roomId: string | null
) {
  const [state, setState] =
    useState<PublicVerificationState>({
      roomId,

      verification: null,

      loading: Boolean(roomId),

      error: null,
    });

  const generation = useRef(0);

  const [refreshVersion, setRefreshVersion] =
    useState(0);

  const refresh = useCallback(
    () => {
      setRefreshVersion(
        (previous) => previous + 1
      );
    },
    []
  );

  useEffect(() => {
    let active = true;
    let fetching = false;

    const currentGeneration =
      ++generation.current;

    const id = roomId;

    setState({
      roomId: id,

      verification: null,

      loading: Boolean(id),

      error: null,
    });

    if (!id) {
      return () => {
        active = false;
      };
    }

    async function load() {
      if (
        !active ||
        fetching ||
        !id
      ) {
        return;
      }

      fetching = true;

      try {
        const verification =
          await getPublicRoomVerification(
            id
          );

        if (
          !active ||
          generation.current !== currentGeneration
        ) {
          return;
        }

        setState({
          roomId: id,

          verification,

          loading: false,

          error: null,
        });
      } catch (reason) {
        if (
          active &&
          generation.current === currentGeneration
        ) {
          // Doğrulama sorgusu başarısızsa
          // eski verified rozetini gösterme.

          setState({
            roomId: id,

            verification: null,

            loading: false,

            error: errorMessage(reason),
          });
        }
      } finally {
        fetching = false;
      }
    }

    function handleFocus() {
      void load();
    }

    const timer = window.setInterval(
      () => {
        if (
          document.visibilityState === "visible"
        ) {
          void load();
        }
      },
      20000
    );

    const unsubscribe =
      subscribeCloudTrust(handleFocus);

    window.addEventListener(
      "focus",
      handleFocus
    );

    void load();

    return () => {
      active = false;

      generation.current += 1;

      window.clearInterval(timer);

      unsubscribe();

      window.removeEventListener(
        "focus",
        handleFocus
      );
    };
  }, [
    roomId,
    refreshVersion,
  ]);

  const visible =
    state.roomId === roomId
      ? state
      : {
          roomId,

          verification: null,

          loading: Boolean(roomId),

          error: null,
        };

  return {
    ...visible,

    verified:
      !visible.loading &&
      !visible.error &&
      visible.verification?.verified === true,

    verifiedAt:
      visible.verification?.verifiedAt ?? null,

    refresh,
  };
}
