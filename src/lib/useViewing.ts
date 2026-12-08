
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { supabase } from "@/lib/supabase/client";

import {
  emptySlot,
  futureSlot,
  viewingEvent,
  type ViewingSlot,
} from "@/lib/viewingPlan";

import {
  type CalendarInterval,
} from "@/lib/calendarDate";

import {
  getViewingWorkspace,
  getViewingDashboard,
  requestCloudViewing,
  updateCloudViewing,
  getViewingHistory,
  getViewingActor,
  canPerformViewingAction,
  addCloudAvailabilityBlock,
  removeCloudAvailabilityBlock,
  getLegacyViewingEntries,
  getLegacyViewingArchives,
  migrateLegacyViewing,
  createViewingArchiveExport,
  createViewingRequestExport,
  subscribeCloudViewing,
  isUpcomingViewing,
  isViewingDateBlocked,
  getViewingCounts,

  type ViewingWorkspace,
  type ViewingDashboard,
  type CloudViewingRequest,
  type CloudViewingHistory,
  type CloudAvailabilityBlock,
  type ViewingLegacyArchive,
  type LegacyViewingEntry,
} from "@/lib/supabase/viewing";

// ============================================
// 1. STATE MODELLERİ
// ============================================

export type ViewingMode =
  | "loading"
  | "guest"
  | "cloud";

export type ViewingOperation =
  | "request"
  | "approve"
  | "reject"
  | "propose"
  | "accept"
  | "decline"
  | "cancel"
  | "add_block"
  | "remove_block"
  | "history"
  | "migration"
  | null;

// Gerçek randevu oluşturma işlemi
// ayrı bir fonksiyon üzerinden yapılır.

export type ViewingDecision =
  | {
      type:
        | "approve"
        | "reject"
        | "accept"
        | "decline"
        | "cancel";
    }
  | {
      type: "propose";
      slot: ViewingSlot;
    };

export type ViewingState = {
  mode: ViewingMode;
  userId: string | null;
  roomId: string | null;

  workspace: ViewingWorkspace | null;
  dashboard: ViewingDashboard | null;

  history: CloudViewingHistory[];
  historyRequestId: string | null;
  historyLoaded: boolean;

  legacyEntries: LegacyViewingEntry[];
  archives: ViewingLegacyArchive[];

  loading: boolean;
  busy: boolean;
  action: ViewingOperation;

  error: string | null;
  notice: string | null;

  needsRefresh: boolean;
};

type Context = {
  generation: number;
  userId: string;
  roomId: string | null;
};

type Patch = Partial<ViewingState>;

type ProposalDraft = {
  requestId: string;
  revision: number;
  slot: ViewingSlot;
};

// ============================================
// 2. BAŞLANGIÇ DURUMU
// ============================================

function initialState(
  roomId: string | null
): ViewingState {
  return {
    mode: "loading",
    userId: null,
    roomId,

    workspace: null,
    dashboard: null,

    history: [],
    historyRequestId: null,
    historyLoaded: false,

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

  return "Viewing operation failed.";
}

function copySlot(
  slot: ViewingSlot
): ViewingSlot {
  return {
    date: slot.date,
    time: slot.time,
    mode: slot.mode,
  };
}

function copyInterval(
  range: CalendarInterval
): CalendarInterval {
  return {
    start: range.start,
    end: range.end,
  };
}

// ============================================
// 3. ESKİ YEREL KAYITLARI OKU
// ============================================

function readLegacyEntries():
  LegacyViewingEntry[] {
  try {
    return getLegacyViewingEntries();
  } catch {
    return [];
  }
}

function findUnarchivedEntries(
  entries: LegacyViewingEntry[],
  archives: ViewingLegacyArchive[]
): LegacyViewingEntry[] {
  return entries.filter(
    (entry) =>
      !archives.some(
        (archive) =>
          archive.sourceKey === entry.key &&
          archive.rawData === entry.rawData
      )
  );
}

// ============================================
// 4. RANDEVU LİSTESİ GÜNCELLEME
// ============================================

function upsertById<
  T extends { id: string }
>(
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

function sortRequests(
  requests: CloudViewingRequest[]
): CloudViewingRequest[] {
  return [...requests].sort(
    (a, b) =>
      Date.parse(b.scheduledAt) -
        Date.parse(a.scheduledAt) ||
      a.id.localeCompare(b.id)
  );
}

function getStateRequests(
  state: ViewingState
): CloudViewingRequest[] {
  const map =
    new Map<string, CloudViewingRequest>();

  const requests = [
    ...(state.workspace?.requests ?? []),
    ...(state.dashboard?.studentRequests ?? []),
    ...(state.dashboard?.hostRequests ?? []),
  ];

  for (const request of requests) {
    const previous =
      map.get(request.id);

    if (
      !previous ||
      previous.revision <= request.revision
    ) {
      map.set(
        request.id,
        request
      );
    }
  }

  return sortRequests(
    [...map.values()]
  );
}

// ============================================
// 5. WORKSPACE MODELİNİ GÜNCELLE
// ============================================

function updateWorkspaceRequest(
  workspace: ViewingWorkspace,
  request: CloudViewingRequest,
  userId: string
): ViewingWorkspace {
  if (
    workspace.room.id !== request.roomId
  ) {
    return workspace;
  }

  const requests =
    sortRequests(
      upsertById(
        workspace.requests,
        request
      )
    );

  const ownRequests =
    requests.filter(
      (item) =>
        item.studentId === userId
    );

  const activeRequest =
    ownRequests.find(
      (item) =>
        isUpcomingViewing(item)
    ) ?? null;

  const currentRequest =
    workspace.actor === "student"
      ? activeRequest ??
        ownRequests[0] ??
        null
      : null;

  return {
    ...workspace,

    requests,

    currentRequest,

    canRequest:
      workspace.actor === "student" &&
      workspace.room.status === "published" &&
      !workspace.room.isDemo &&
      activeRequest === null,
  };
}

// ============================================
// 6. DASHBOARD MODELİNİ GÜNCELLE
// ============================================

function updateDashboardRequest(
  dashboard: ViewingDashboard,
  request: CloudViewingRequest,
  userId: string
): ViewingDashboard {
  const studentRequests =
    request.studentId === userId
      ? sortRequests(
          upsertById(
            dashboard.studentRequests,
            request
          )
        )
      : dashboard.studentRequests;

  const hostRequests =
    request.hostId === userId
      ? sortRequests(
          upsertById(
            dashboard.hostRequests,
            request
          )
        )
      : dashboard.hostRequests;

  return {
    ...dashboard,

    studentRequests,
    hostRequests,

    activeStudentRequests:
      studentRequests.filter(
        (item) =>
          isUpcomingViewing(item)
      ),

    activeHostRequests:
      hostRequests.filter(
        (item) =>
          isUpcomingViewing(item)
      ),
  };
}

// ============================================
// 7. JSON DIŞA AKTARMA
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

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }
}

// ============================================
// 8. ANA REACT HOOK
// ============================================

// roomId verilirse ilan bazlı çalışma alanı.
//
// roomId verilmezse kullanıcının bütün
// öğrenci ve ilan sahibi randevuları yüklenir.

export function useViewing(
  roomId: string | null = null
) {
  const [state, setState] =
    useState<ViewingState>(
      () => initialState(roomId)
    );

  const [requestDraft, setRequestDraft] =
    useState<ViewingSlot>(
      emptySlot
    );

  const [proposalDraft, setProposalDraft] =
    useState<ProposalDraft | null>(
      null
    );

  const [blockDraft, setBlockDraft] =
    useState<CalendarInterval>({
      start: "",
      end: "",
    });

  const stateRef =
    useRef<ViewingState>(state);

  const mounted =
    useRef(false);

  const generation =
    useRef(0);

  const authKnown =
    useRef(false);

  const userIdRef =
    useRef<string | null>(null);

  const roomIdRef =
    useRef<string | null>(roomId);

  // ==========================================
  // 9. STATE YÖNETİMİ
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
          context.userId &&
        roomIdRef.current ===
          context.roomId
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
        generation:
          generation.current,

        userId:
          userIdRef.current,

        roomId:
          roomIdRef.current,
      };
    },
    []
  );

  // ==========================================
  // 10. FORM TASLAKLARINI TEMİZLE
  // ==========================================

  const resetDrafts = useCallback(
    () => {
      setRequestDraft(
        emptySlot()
      );

      setProposalDraft(null);

      setBlockDraft({
        start: "",
        end: "",
      });
    },
    []
  );

  // ==========================================
  // 11. GERÇEK RANDEVU VERİLERİNİ OKU
  // ==========================================

  const readWorkspace = useCallback(
    async (
      context: Context,
      includeArchives = false
    ): Promise<Patch> => {
      const [
        workspace,
        dashboard,
      ] = await Promise.all([
        context.roomId

          ? getViewingWorkspace(
              context.roomId,
              context.userId
            )

          : Promise.resolve(null),

        context.roomId === null

          ? getViewingDashboard(
              context.userId
            )

          : Promise.resolve(null),
      ]);

      if (!isCurrent(context)) {
        return {};
      }

      const patch: Patch = {
        workspace,
        dashboard,
        needsRefresh: false,
      };

      if (includeArchives) {
        const archives =
          await getLegacyViewingArchives(
            context.userId
          );

        if (!isCurrent(context)) {
          return {};
        }

        patch.archives = archives;

        patch.legacyEntries =
          readLegacyEntries();
      }

      return patch;
    },
    [isCurrent]
  );

  // ==========================================
  // 12. SUPABASE OTURUM DEĞİŞİKLİĞİ
  // ==========================================

  useEffect(() => {
    mounted.current = true;

    authKnown.current = false;
    userIdRef.current = null;
    roomIdRef.current = roomId;

    generation.current += 1;

    publish(
      initialState(roomId)
    );

    resetDrafts();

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

      // Önceki kullanıcıya ait özel
      // randevu ve arşiv bilgilerini temizle.

      publish({
        ...initialState(roomId),

        mode:
          userId
            ? "cloud"
            : "guest",

        userId,

        loading:
          Boolean(userId),
      });

      resetDrafts();

      if (!userId) {
        return;
      }

      const context: Context = {
        generation:
          generation.current,

        userId,

        roomId,
      };

      // Supabase auth callback içerisinde
      // doğrudan yeni auth/veritabanı sorgusu
      // başlatmıyoruz.

      timer = setTimeout(() => {
        timer = null;

        void (async () => {
          try {
            const patch =
              await readWorkspace(
                context,
                true
              );

            if (
              isCurrent(context)
            ) {
              publish({
                ...patch,

                loading: false,
                error: null,
              });
            }
          } catch (reason) {
            if (
              isCurrent(context)
            ) {
              publish({
                loading: false,

                error:
                  errorMessage(reason),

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

    function handleLegacyChange() {
      if (
        !active ||
        !authKnown.current ||
        !userIdRef.current ||
        stateRef.current.busy
      ) {
        return;
      }

      publish({
        legacyEntries:
          readLegacyEntries(),
      });
    }

    window.addEventListener(
      "storage",
      handleLegacyChange
    );

    window.addEventListener(
      viewingEvent,
      handleLegacyChange
    );

    window.addEventListener(
      "focus",
      handleLegacyChange
    );

    return () => {
      active = false;

      mounted.current = false;

      authKnown.current = false;
      userIdRef.current = null;
      roomIdRef.current = null;

      generation.current += 1;

      if (timer !== null) {
        clearTimeout(timer);
      }

      subscription.unsubscribe();

      window.removeEventListener(
        "storage",
        handleLegacyChange
      );

      window.removeEventListener(
        viewingEvent,
        handleLegacyChange
      );

      window.removeEventListener(
        "focus",
        handleLegacyChange
      );
    };
  }, [
    roomId,
    isCurrent,
    publish,
    readWorkspace,
    resetDrafts,
  ]);

  // ==========================================
  // 13. ORTAK ASENKRON İŞLEM YÖNETİMİ
  // ==========================================

  const runAction = useCallback(
    async (
      action: Exclude<
        ViewingOperation,
        null
      >,

      operation: (
        context: Context,
        previous: ViewingState
      ) => Promise<Patch>,

      writesData = true
    ): Promise<boolean> => {
      const context =
        getContext();

      const previous =
        stateRef.current;

      if (
        !context ||
        context.roomId !== roomId ||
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
            "Reload current viewing data before making changes.",
        });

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
            error:
              errorMessage(reason),

            // Sonucu belirsiz bir yazma
            // işleminden sonra otomatik
            // olarak tekrar yazma.

            needsRefresh:
              writesData ||
              previous.needsRefresh,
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
      roomId,
      getContext,
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 14. MANUEL VERİ YENİLEME
  // ==========================================

  const refresh = useCallback(
    async (): Promise<boolean> => {
      const context =
        getContext();

      const previous =
        stateRef.current;

      if (
        !context ||
        context.roomId !== roomId ||
        previous.loading ||
        previous.busy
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
          await readWorkspace(
            context,
            true
          );

        if (!isCurrent(context)) {
          return false;
        }

        publish({
          ...patch,

          history: [],
          historyRequestId: null,
          historyLoaded: false,

          needsRefresh: false,

          notice: "refreshed",
        });

        // Form taslakları değiştirilmez.
        // Kullanıcı yeniden yükleme
        // sırasında yazdıklarını kaybetmez.

        return true;
      } catch (reason) {
        if (isCurrent(context)) {
          publish({
            error:
              errorMessage(reason),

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
      roomId,
      getContext,
      isCurrent,
      publish,
      readWorkspace,
    ]
  );

  // ==========================================
  // 15. KAYIT SONRASI STATE GÜNCELLEME
  // ==========================================

  const reloadAfterRequest = useCallback(
    async (
      context: Context,
      request: CloudViewingRequest,
      notice: string
    ): Promise<Patch> => {
      if (!isCurrent(context)) {
        return {};
      }

      const previous =
        stateRef.current;

      // Başarılı RPC sonucunu hemen göster.
      // Sonraki okuma başarısız olursa
      // randevuyu tekrar oluşturma.

      publish({
        workspace:
          previous.workspace

            ? updateWorkspaceRequest(
                previous.workspace,
                request,
                context.userId
              )

            : null,

        dashboard:
          previous.dashboard

            ? updateDashboardRequest(
                previous.dashboard,
                request,
                context.userId
              )

            : null,

        history: [],
        historyRequestId: null,
        historyLoaded: false,

        notice,
      });

      try {
        const patch =
          await readWorkspace(context);

        if (!isCurrent(context)) {
          return {};
        }

        return {
          ...patch,
          notice,
        };
      } catch (reason) {
        return {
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
    ]
  );

  // ==========================================
  // 16. YENİ RANDEVU TALEBİ
  // ==========================================

  const requestViewing = useCallback(
    async (
      slot: ViewingSlot,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "request",

        async (
          context,
          previous
        ) => {
          const workspace =
            previous.workspace;

          if (
            !context.roomId ||
            !workspace ||
            !workspace.canRequest ||
            workspace.actor !== "student"
          ) {
            throw new Error(
              "Viewing request is unavailable."
            );
          }

          if (!futureSlot(slot)) {
            throw new Error(
              "Choose a valid future date and time."
            );
          }

          if (
            isViewingDateBlocked(
              slot.date,
              workspace.blockedDates
            )
          ) {
            throw new Error(
              "The selected date is unavailable."
            );
          }

          const saved =
            await requestCloudViewing(
              context.roomId,

              copySlot(slot),

              true,

              context.userId
            );

          if (isCurrent(context)) {
            setRequestDraft(
              emptySlot()
            );
          }

          return reloadAfterRequest(
            context,
            saved,
            "viewing_requested"
          );
        }
      );
    },
    [
      isCurrent,
      reloadAfterRequest,
      runAction,
    ]
  );

  // ==========================================
  // 17. RANDEVU DURUMUNU GÜNCELLE
  // ==========================================

  const act = useCallback(
    async (
      requestId: string,
      decision: ViewingDecision,
      expectedRevision: number,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        decision.type,

        async (
          context,
          previous
        ) => {
          const request =
            getStateRequests(previous)
              .find(
                (item) =>
                  item.id === requestId
              );

          if (!request) {
            throw new Error(
              "Viewing request unavailable."
            );
          }

          if (
            request.revision !==
              expectedRevision
          ) {
            throw new Error(
              "Viewing request changed. Reload required."
            );
          }

          if (
            !getViewingActor(
              request,
              context.userId
            )
          ) {
            throw new Error(
              "Viewing request access denied."
            );
          }

          if (
            !canPerformViewingAction(
              request,
              context.userId,
              decision
            )
          ) {
            throw new Error(
              "Invalid viewing action."
            );
          }

          if (
            decision.type === "propose" &&
            previous.workspace?.room.id ===
              request.roomId &&

            isViewingDateBlocked(
              decision.slot.date,
              previous.workspace.blockedDates
            )
          ) {
            throw new Error(
              "The proposed date is unavailable."
            );
          }

          const updated =
            await updateCloudViewing(
              request.id,

              decision,

              expectedRevision,

              true,

              context.userId
            );

          if (isCurrent(context)) {
            setProposalDraft(
              (current) =>
                current?.requestId ===
                  request.id

                  ? null
                  : current
            );
          }

          return reloadAfterRequest(
            context,
            updated,
            `viewing_${updated.status}`
          );
        }
      );
    },
    [
      isCurrent,
      reloadAfterRequest,
      runAction,
    ]
  );

  // ==========================================
  // 18. İLAN SAHİBİ ONAY VERİR
  // ==========================================

  const approve = useCallback(
    (
      requestId: string,
      revision: number,
      confirmed: boolean
    ) => {
      return act(
        requestId,
        { type: "approve" },
        revision,
        confirmed
      );
    },
    [act]
  );

  // ==========================================
  // 19. İLAN SAHİBİ TALEBİ REDDEDER
  // ==========================================

  const reject = useCallback(
    (
      requestId: string,
      revision: number,
      confirmed: boolean
    ) => {
      return act(
        requestId,
        { type: "reject" },
        revision,
        confirmed
      );
    },
    [act]
  );

  // ==========================================
  // 20. ÖĞRENCİ ALTERNATİF TARİHİ KABUL EDER
  // ==========================================

  const accept = useCallback(
    (
      requestId: string,
      revision: number,
      confirmed: boolean
    ) => {
      return act(
        requestId,
        { type: "accept" },
        revision,
        confirmed
      );
    },
    [act]
  );

  // ==========================================
  // 21. ÖĞRENCİ ALTERNATİF TARİHİ REDDEDER
  // ==========================================

  const decline = useCallback(
    (
      requestId: string,
      revision: number,
      confirmed: boolean
    ) => {
      return act(
        requestId,
        { type: "decline" },
        revision,
        confirmed
      );
    },
    [act]
  );

  // ==========================================
  // 22. RANDEVUYU İPTAL ET
  // ==========================================

  const cancel = useCallback(
    (
      requestId: string,
      revision: number,
      confirmed: boolean
    ) => {
      return act(
        requestId,
        { type: "cancel" },
        revision,
        confirmed
      );
    },
    [act]
  );

  // ==========================================
  // 23. ALTERNATİF TARİH TASLAĞINI AÇ
  // ==========================================

  const beginProposal = useCallback(
    (
      requestId: string,
      replaceExistingDraft = false
    ): boolean => {
      const current =
        stateRef.current;

      if (
        !current.userId ||
        current.loading ||
        current.busy ||
        current.needsRefresh
      ) {
        return false;
      }

      const request =
        getStateRequests(current)
          .find(
            (item) =>
              item.id === requestId
          );

      if (
        !request ||
        request.hostId !== current.userId ||

        !["pending", "proposed"]
          .includes(request.status)
      ) {
        return false;
      }

      if (
        proposalDraft &&
        !replaceExistingDraft
      ) {
        return false;
      }

      setProposalDraft({
        requestId:
          request.id,

        revision:
          request.revision,

        slot:
          copySlot(request.slot),
      });

      return true;
    },
    [proposalDraft]
  );

  // ==========================================
  // 24. ALTERNATİF TARİH TASLAĞINI DÜZENLE
  // ==========================================

  const updateProposalDraft = useCallback(
    (slot: ViewingSlot): void => {
      if (
        stateRef.current.busy ||
        stateRef.current.loading
      ) {
        return;
      }

      setProposalDraft(
        (current) =>
          current

            ? {
                ...current,
                slot: copySlot(slot),
              }

            : null
      );
    },
    []
  );

  const discardProposal = useCallback(
    (
      confirmed: boolean
    ): boolean => {
      if (
        !confirmed ||
        stateRef.current.busy
      ) {
        return false;
      }

      setProposalDraft(null);

      return true;
    },
    []
  );

  // ==========================================
  // 25. ALTERNATİF TARİHİ GÖNDER
  // ==========================================

  const submitProposal = useCallback(
    async (
      confirmed: boolean
    ): Promise<boolean> => {
      if (
        !confirmed ||
        !proposalDraft ||
        !futureSlot(proposalDraft.slot)
      ) {
        return false;
      }

      return act(
        proposalDraft.requestId,

        {
          type: "propose",

          slot:
            copySlot(
              proposalDraft.slot
            ),
        },

        proposalDraft.revision,

        true
      );
    },
    [
      act,
      proposalDraft,
    ]
  );

  // Arayüz kendi tarih formunu kullanırsa
  // doğrudan alternatif tarih gönderebilir.

  const propose = useCallback(
    (
      requestId: string,
      slot: ViewingSlot,
      revision: number,
      confirmed: boolean
    ) => {
      return act(
        requestId,

        {
          type: "propose",

          slot:
            copySlot(slot),
        },

        revision,
        confirmed
      );
    },
    [act]
  );

  // ==========================================
  // 26. TAKVİM KAYDI SONRASI STATE
  // ==========================================

  const reloadAfterAvailability = useCallback(
    async (
      context: Context,
      blocks: CloudAvailabilityBlock[],
      notice: string
    ): Promise<Patch> => {
      if (!isCurrent(context)) {
        return {};
      }

      const current =
        stateRef.current.workspace;

      if (current) {
        publish({
          workspace: {
            ...current,

            ownerBlocks: blocks,

            blockedDates:
              blocks
                .filter(
                  (block) => block.active
                )
                .map(
                  (block) => ({
                    start: block.start,
                    end: block.end,
                  })
                ),
          },

          notice,
        });
      }

      try {
        const patch =
          await readWorkspace(context);

        if (!isCurrent(context)) {
          return {};
        }

        return {
          ...patch,
          notice,
        };
      } catch (reason) {
        return {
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
    ]
  );

  // ==========================================
  // 27. MÜSAİT OLMAYAN TARİHLERİ EKLE
  // ==========================================

  const addAvailability = useCallback(
    async (
      range: CalendarInterval,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "add_block",

        async (
          context,
          previous
        ) => {
          const workspace =
            previous.workspace;

          if (
            !context.roomId ||
            !workspace ||
            !workspace.canManageAvailability
          ) {
            throw new Error(
              "Availability management denied."
            );
          }

          const block =
            await addCloudAvailabilityBlock(
              context.roomId,

              copyInterval(range),

              true,

              context.userId
            );

          if (isCurrent(context)) {
            setBlockDraft({
              start: "",
              end: "",
            });
          }

          const blocks =
            upsertById(
              workspace.ownerBlocks,
              block
            );

          return reloadAfterAvailability(
            context,
            blocks,
            "availability_added"
          );
        }
      );
    },
    [
      isCurrent,
      reloadAfterAvailability,
      runAction,
    ]
  );

  // ==========================================
  // 28. KAPALI TARİHLERİ YENİDEN AÇ
  // ==========================================

  const removeAvailability = useCallback(
    async (
      blockId: string,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "remove_block",

        async (
          context,
          previous
        ) => {
          const workspace =
            previous.workspace;

          if (
            !context.roomId ||
            !workspace ||
            !workspace.canManageAvailability
          ) {
            throw new Error(
              "Availability management denied."
            );
          }

          const block =
            workspace.ownerBlocks.find(
              (item) =>
                item.id === blockId
            );

          if (
            !block ||
            !block.active
          ) {
            throw new Error(
              "Active availability block unavailable."
            );
          }

          const success =
            await removeCloudAvailabilityBlock(
              context.roomId,
              blockId,
              true,
              context.userId
            );

          if (!success) {
            throw new Error(
              "Availability removal could not be verified."
            );
          }

          const blocks =
            workspace.ownerBlocks.map(
              (item) =>
                item.id === blockId

                  ? {
                      ...item,

                      active: false,

                      deactivatedAt:
                        new Date().toISOString(),
                    }

                  : item
            );

          return reloadAfterAvailability(
            context,
            blocks,
            "availability_removed"
          );
        }
      );
    },
    [
      reloadAfterAvailability,
      runAction,
    ]
  );

  // ==========================================
  // 29. RANDEVU GEÇMİŞİNİ GETİR
  // ==========================================

  const loadHistory = useCallback(
    async (
      requestId: string
    ): Promise<boolean> => {
      return runAction(
        "history",

        async (
          context,
          previous
        ) => {
          const request =
            getStateRequests(previous)
              .find(
                (item) =>
                  item.id === requestId
              );

          if (!request) {
            throw new Error(
              "Viewing request unavailable."
            );
          }

          if (
            !getViewingActor(
              request,
              context.userId
            )
          ) {
            throw new Error(
              "Viewing history access denied."
            );
          }

          const history =
            await getViewingHistory(
              requestId,
              context.userId
            );

          return {
            history,

            historyRequestId:
              requestId,

            historyLoaded: true,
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
        history: [],
        historyRequestId: null,
        historyLoaded: false,
      });
    },
    [publish]
  );

  // ==========================================
  // 30. ESKİ RANDEVULARI ARŞİVLE
  // ==========================================

  // Yerel kayıtlar gerçek randevulara
  // otomatik olarak dönüştürülmez.
  //
  // Seçilen ham veriler hesaba
  // arşiv olarak aktarılır.

  const importLegacy = useCallback(
    async (
      selectedKeys: string[],
      confirmed: boolean,
      confirmedUserId: string
    ): Promise<boolean> => {
      if (
        !confirmed ||
        selectedKeys.length === 0
      ) {
        return false;
      }

      return runAction(
        "migration",

        async (
          context,
          previous
        ) => {
          if (
            context.userId !==
              confirmedUserId
          ) {
            throw new Error(
              "Account changed. Confirm migration again."
            );
          }

          const keys =
            [...new Set(selectedKeys)];

          const currentEntries =
            readLegacyEntries();

          // Kullanıcının daha önce gördüğü
          // yerel veri ile güncel veriyi
          // karşılaştır.

          for (const key of keys) {
            const old =
              previous.legacyEntries.find(
                (item) =>
                  item.key === key
              );

            const fresh =
              currentEntries.find(
                (item) =>
                  item.key === key
              );

            if (
              !old ||
              !fresh ||
              old.rawData !== fresh.rawData
            ) {
              throw new Error(
                "Local viewing data changed. Review your selection again."
              );
            }
          }

          const result =
            await migrateLegacyViewing(
              keys,
              true,
              context.userId
            );

          try {
            const archives =
              await getLegacyViewingArchives(
                context.userId
              );

            return {
              archives,

              legacyEntries:
                readLegacyEntries(),

              notice:
                `legacy_archived:${result.archived}:${result.existing}`,
            };
          } catch (reason) {
            return {
              notice:
                `legacy_archived:${result.archived}:${result.existing}`,

              error:
                `Archived, but refresh failed: ${errorMessage(reason)}`,

              needsRefresh: true,
            };
          }
        }
      );
    },
    [runAction]
  );

  // ==========================================
  // 31. ESKİ ARŞİVİ DIŞA AKTAR
  // ==========================================

  const exportArchive = useCallback(
    (
      archiveId: string
    ): boolean => {
      const context =
        getContext();

      const current =
        stateRef.current;

      if (
        !context ||
        current.loading ||
        current.busy ||
        current.userId !== context.userId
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
          createViewingArchiveExport(
            archive
          ),

          `rooma-viewing-archive-${archive.id}.json`
        );

        return true;
      } catch (reason) {
        publish({
          error:
            errorMessage(reason),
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
  // 32. GERÇEK RANDEVUYU DIŞA AKTAR
  // ==========================================

  const exportRequest = useCallback(
    async (
      requestId: string
    ): Promise<boolean> => {
      const context =
        getContext();

      const current =
        stateRef.current;

      if (
        !context ||
        current.loading ||
        current.busy ||
        current.needsRefresh
      ) {
        return false;
      }

      const request =
        getStateRequests(current)
          .find(
            (item) =>
              item.id === requestId
          );

      if (
        !request ||
        !getViewingActor(
          request,
          context.userId
        )
      ) {
        return false;
      }

      try {
        const history =
          await getViewingHistory(
            request.id,
            context.userId
          );

        if (!isCurrent(context)) {
          return false;
        }

        const latest =
          getStateRequests(
            stateRef.current
          ).find(
            (item) =>
              item.id === request.id
          );

        if (
          !latest ||
          latest.revision !== request.revision ||
          stateRef.current.busy ||
          history.some(
            (entry) =>
              entry.revision >= request.revision
          )
        ) {
          throw new Error(
            "Viewing request changed. Refresh before exporting."
          );
        }

        downloadJson(
          createViewingRequestExport(
            request,
            history
          ),

          `rooma-viewing-${request.id}.json`
        );

        return true;
      } catch (reason) {
        if (isCurrent(context)) {
          publish({
            error:
              errorMessage(reason),
          });
        }

        return false;
      }
    },
    [
      getContext,
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 33. OTOMATİK SENKRONİZASYON
  // ==========================================

  // Aktif sayfada 20 saniyede bir
  // güncel randevular kontrol edilir.
  //
  // Kullanıcı yazma işlemi yaparken
  // eski sorgu sonuçları uygulanmaz.
  //
  // Form taslakları otomatik olarak
  // değiştirilmez.

  useEffect(() => {
    if (
      state.mode !== "cloud" ||
      !state.userId ||
      state.roomId !== roomId
    ) {
      return;
    }

    let active = true;
    let fetching = false;

    async function syncViewing() {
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
        previous.needsRefresh ||

        document.visibilityState !==
          "visible"
      ) {
        return;
      }

      fetching = true;

      try {
        const patch =
          await readWorkspace(context);

        const current =
          stateRef.current;

        if (
          !active ||
          !isCurrent(context) ||
          current.busy ||
          current.loading ||
          current.needsRefresh ||

          current.workspace !==
            previous.workspace ||

          current.dashboard !==
            previous.dashboard
        ) {
          return;
        }

        const changed =
          JSON.stringify(
            patch.workspace
          ) !==

          JSON.stringify(
            previous.workspace
          ) ||

          JSON.stringify(
            patch.dashboard
          ) !==

          JSON.stringify(
            previous.dashboard
          );

        publish({
          ...patch,

          ...(changed
            ? {
                history: [],
                historyRequestId: null,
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

          stateRef.current.dashboard ===
            previous.dashboard
        ) {
          publish({
            error:
              errorMessage(reason),

            needsRefresh: true,
          });
        }
      } finally {
        fetching = false;
      }
    }

    const interval =
      window.setInterval(
        () => {
          void syncViewing();
        },
        20000
      );

    function handleFocus() {
      void syncViewing();
    }

    function handleVisibility() {
      if (
        document.visibilityState ===
          "visible"
      ) {
        void syncViewing();
      }
    }

    const unsubscribe =
      subscribeCloudViewing(
        handleFocus
      );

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

      window.clearInterval(
        interval
      );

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
    roomId,
    state.mode,
    state.userId,
    state.roomId,
    getContext,
    isCurrent,
    publish,
    readWorkspace,
  ]);

  // ==========================================
  // 34. FORM TASLAĞI YÖNETİMİ
  // ==========================================

  const updateRequestDraft = useCallback(
    (
      slot: ViewingSlot
    ) => {
      if (
        stateRef.current.busy ||
        stateRef.current.loading
      ) {
        return;
      }

      setRequestDraft(
        copySlot(slot)
      );
    },
    []
  );

  const discardRequestDraft = useCallback(
    (
      confirmed: boolean
    ): boolean => {
      if (
        !confirmed ||
        stateRef.current.busy
      ) {
        return false;
      }

      setRequestDraft(
        emptySlot()
      );

      return true;
    },
    []
  );

  const updateBlockDraft = useCallback(
    (
      range: CalendarInterval
    ) => {
      if (
        stateRef.current.busy ||
        stateRef.current.loading
      ) {
        return;
      }

      setBlockDraft(
        copyInterval(range)
      );
    },
    []
  );

  const submitRequestDraft = useCallback(
    (
      confirmed: boolean
    ) => {
      return requestViewing(
        requestDraft,
        confirmed
      );
    },
    [
      requestDraft,
      requestViewing,
    ]
  );

  const submitBlockDraft = useCallback(
    (
      confirmed: boolean
    ) => {
      return addAvailability(
        blockDraft,
        confirmed
      );
    },
    [
      blockDraft,
      addAvailability,
    ]
  );

  // ==========================================
  // 35. BİLDİRİMLER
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
        // needsRefresh burada temizlenmez.
        // Gerçek yenileme yapılması gerekir.

        publish({
          error: null,
        });
      }
    },
    [publish]
  );

  // ==========================================
  // 36. GÖRÜNTÜLENEBİLİR STATE
  // ==========================================

  // İlan değiştiği ilk render sırasında
  // önceki ilana ait verileri gösterme.

  const visible =
    state.roomId === roomId

      ? state

      : initialState(roomId);

  const workspace =
    visible.workspace;

  const dashboard =
    visible.dashboard;

  const room =
    workspace?.room ?? null;

  const actor =
    workspace?.actor ?? null;

  const currentRequest =
    workspace?.currentRequest ?? null;

  const requests =
    getStateRequests(visible);

  const studentRequests =
    requests.filter(
      (request) =>
        request.studentId === visible.userId
    );

  const hostRequests =
    requests.filter(
      (request) =>
        request.hostId === visible.userId
    );

  const activeStudentRequests =
    studentRequests.filter(
      (request) =>
        isUpcomingViewing(request)
    );

  const activeHostRequests =
    hostRequests.filter(
      (request) =>
        isUpcomingViewing(request)
    );

  const blockedDates =
    workspace?.blockedDates ?? [];

  const ownerBlocks =
    workspace?.ownerBlocks ?? [];

  const activeBlocks =
    ownerBlocks.filter(
      (block) => block.active
    );

  const inactiveBlocks =
    ownerBlocks.filter(
      (block) => !block.active
    );

  const unarchivedEntries =
    findUnarchivedEntries(
      visible.legacyEntries,
      visible.archives
    );

  const canEdit =
    visible.mode === "cloud" &&
    visible.userId !== null &&
    !visible.loading &&
    !visible.busy &&
    !visible.needsRefresh;

  const hasActiveOwnRequest =
    studentRequests.some(
      (request) =>
        request.roomId === roomId &&
        isUpcomingViewing(request)
    );

  const canRequest =
    Boolean(
      canEdit &&
      workspace &&
      workspace.canRequest &&
      !hasActiveOwnRequest
    );

  const canManageAvailability =
    Boolean(
      canEdit &&
      workspace?.canManageAvailability
    );

  const requestDraftValid =
    canRequest &&

    futureSlot(requestDraft) &&

    !isViewingDateBlocked(
      requestDraft.date,
      blockedDates
    );

  const proposalRequest =
    proposalDraft

      ? requests.find(
          (request) =>
            request.id ===
              proposalDraft.requestId
        ) ?? null

      : null;

  const proposalConflict =
    Boolean(
      proposalDraft &&

      (
        !proposalRequest ||

        proposalRequest.revision !==
          proposalDraft.revision
      )
    );

  const proposalDraftValid =
    Boolean(
      canEdit &&
      visible.userId &&
      proposalDraft &&
      proposalRequest &&
      !proposalConflict &&

      futureSlot(
        proposalDraft.slot
      ) &&

      canPerformViewingAction(
        proposalRequest,

        visible.userId,

        {
          type: "propose",
          slot: proposalDraft.slot,
        }
      ) &&

      (
        workspace?.room.id !==
          proposalRequest.roomId ||

        !isViewingDateBlocked(
          proposalDraft.slot.date,
          blockedDates
        )
      )
    );

  // ==========================================
  // 37. ARAYÜZ YETKİ FONKSİYONLARI
  // ==========================================

  function actorFor(
    request: CloudViewingRequest
  ) {
    return visible.userId

      ? getViewingActor(
          request,
          visible.userId
        )

      : null;
  }

  function canAct(
    request: CloudViewingRequest,
    decision: ViewingDecision
  ): boolean {
    return Boolean(
      canEdit &&
      visible.userId &&

      canPerformViewingAction(
        request,
        visible.userId,
        decision
      )
    );
  }

  function canPropose(
    request: CloudViewingRequest
  ): boolean {
    return (
      canEdit &&

      request.hostId ===
        visible.userId &&

      ["pending", "proposed"]
        .includes(request.status)
    );
  }

  function dateBlocked(
    date: string
  ): boolean {
    return isViewingDateBlocked(
      date,
      blockedDates
    );
  }

  // ==========================================
  // 38. FRONTEND API
  // ==========================================

  return {
    ...visible,

    room,
    actor,

    workspace,
    dashboard,

    requests,
    currentRequest,

    studentRequests,
    hostRequests,

    activeStudentRequests,
    activeHostRequests,

    ownedRooms:
      dashboard?.ownedRooms ?? [],

    blockedDates,
    ownerBlocks,

    activeBlocks,
    inactiveBlocks,

    unarchivedEntries,

    migrationAvailable:
      unarchivedEntries.length > 0,

    counts:
      getViewingCounts(requests),

    studentCounts:
      getViewingCounts(studentRequests),

    hostCounts:
      getViewingCounts(hostRequests),

    ready:
      visible.mode !== "loading" &&
      !visible.loading,

    authenticated:
      visible.mode === "cloud" &&
      visible.userId !== null,

    isStudent:
      actor === "student",

    isHost:
      actor === "host",

    canEdit,
    canRequest,
    canManageAvailability,

    requestDraft,
    requestDraftValid,

    proposalDraft,
    proposalRequest,
    proposalConflict,
    proposalDraftValid,

    blockDraft,

    requesting:
      visible.action === "request",

    approving:
      visible.action === "approve",

    rejecting:
      visible.action === "reject",

    proposing:
      visible.action === "propose",

    accepting:
      visible.action === "accept",

    declining:
      visible.action === "decline",

    cancelling:
      visible.action === "cancel",

    savingAvailability:
      visible.action === "add_block" ||
      visible.action === "remove_block",

    loadingHistory:
      visible.action === "history",

    migrating:
      visible.action === "migration",

    refresh,

    requestViewing,

    approve,
    reject,
    accept,
    decline,
    cancel,
    propose,
    act,

    beginProposal,
    updateProposalDraft,
    discardProposal,
    submitProposal,

    setRequestDraft:
      updateRequestDraft,

    discardRequestDraft,
    submitRequestDraft,

    setBlockDraft:
      updateBlockDraft,

    submitBlockDraft,

    addAvailability,
    removeAvailability,

    loadHistory,
    clearHistory,

    importLegacy,

    exportArchive,
    exportRequest,

    actorFor,
    canAct,
    canPropose,
    dateBlocked,

    clearNotice,
    clearError,
  };
}
