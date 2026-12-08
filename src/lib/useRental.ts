
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { supabase } from "@/lib/supabase/client";

import {
  LAST_DATE,
  dateAllowed,
  validCalendarInterval,
  type CalendarRange,
  type CalendarInterval,
} from "@/lib/calendarDate";

import {
  getRentalWorkspace,
  getRentalDashboard,
  getRentalQuote,
  getRentalRequest,
  createCloudRentalRequest,
  updateCloudRentalRequest,
  getRentalHistory,
  getRentalActor,
  canPerformRentalAction,
  addCloudRentalBlock,
  removeCloudRentalBlock,
  getLegacyRentalEntries,
  getLegacyRentalArchives,
  findUnarchivedRentalEntries,
  migrateLegacyRental,
  createRentalArchiveExport,
  createRentalRequestExport,
  subscribeCloudRental,
  isActiveRental,
  hasRentalStarted,
  rentalToday,
  validRentalDates,
  rentalDatesBlocked,
  getRentalNights,
  getRentalCounts,

  type RentalAction,
  type RentalQuote,
  type RentalWorkspace,
  type RentalDashboard,
  type CloudRentalRequest,
  type CloudRentalHistory,
  type CloudRentalBlock,
  type RentalLegacyArchive,
  type LegacyRentalEntry,
} from "@/lib/supabase/rental";

// ============================================
// 1. STATE MODELLERİ
// ============================================

export type RentalMode =
  | "loading"
  | "guest"
  | "cloud";

export type RentalOperation =
  | "quote"
  | "request"
  | "accept"
  | "decline"
  | "cancel"
  | "add_block"
  | "remove_block"
  | "history"
  | "migration"
  | "export"
  | null;

export type RentalFormDraft = {
  dates: CalendarRange;
  studentNote: string;
};

export type RentalState = {
  mode: RentalMode;
  userId: string | null;
  roomId: string | null;

  workspace: RentalWorkspace | null;
  dashboard: RentalDashboard | null;

  draft: RentalFormDraft;
  blockDraft: CalendarInterval;

  quote: RentalQuote | null;
  priceChanged: boolean;

  history: CloudRentalHistory[];
  historyRequestId: string | null;
  historyLoaded: boolean;

  legacyEntries: LegacyRentalEntry[];
  archives: RentalLegacyArchive[];

  loading: boolean;
  busy: boolean;
  action: RentalOperation;

  error: string | null;
  notice: string | null;

  needsRefresh: boolean;
};

type Context = {
  generation: number;
  userId: string | null;
  roomId: string | null;
};

type Patch = Partial<RentalState>;

// ============================================
// 2. BAŞLANGIÇ DURUMU
// ============================================

function emptyRange(): CalendarRange {
  return {
    start: "",
    end: "",
  };
}

function emptyDraft(): RentalFormDraft {
  return {
    dates: emptyRange(),
    studentNote: "",
  };
}

function initialState(
  roomId: string | null
): RentalState {
  return {
    mode: "loading",
    userId: null,
    roomId,

    workspace: null,
    dashboard: null,

    draft: emptyDraft(),
    blockDraft: emptyRange(),

    quote: null,
    priceChanged: false,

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

  return "Rental operation failed.";
}

// ============================================
// 3. TARİH VE FORM YARDIMCILARI
// ============================================

function copyRange(
  range: CalendarRange
): CalendarRange {
  return {
    start: range.start,
    end: range.end,
  };
}

function sameRange(
  first: CalendarRange,
  second: CalendarRange
): boolean {
  return (
    first.start === second.start &&
    first.end === second.end
  );
}

function validFutureRange(
  dates: CalendarRange
): boolean {
  return validRentalDates(
    dates,
    rentalToday(),
    LAST_DATE
  );
}

function validBlockRange(
  range: CalendarInterval
): boolean {
  return (
    validCalendarInterval(range) &&
    dateAllowed(
      range.start,
      rentalToday(),
      LAST_DATE
    ) &&
    dateAllowed(
      range.end,
      rentalToday(),
      LAST_DATE
    )
  );
}

function validNote(note: string): boolean {
  return (
    typeof note === "string" &&
    Array.from(note).length <= 1000
  );
}

function quoteMatchesDraft(
  quote: RentalQuote | null,
  roomId: string | null,
  dates: CalendarRange
): quote is RentalQuote {
  return Boolean(
    quote &&
    quote.roomId === roomId &&
    quote.arrivalDate === dates.start &&
    quote.departureDate === dates.end
  );
}

// ============================================
// 4. ESKİ YEREL VERİLERİ OKU
// ============================================

function readLegacyEntries():
  LegacyRentalEntry[] {
  try {
    return getLegacyRentalEntries();
  } catch {
    return [];
  }
}

// ============================================
// 5. BAŞVURU LİSTESİ YÖNETİMİ
// ============================================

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

function sortRequests(
  requests: CloudRentalRequest[]
): CloudRentalRequest[] {
  return [...requests].sort(
    (first, second) =>
      second.createdAt.localeCompare(
        first.createdAt
      ) ||
      first.id.localeCompare(second.id)
  );
}

function getStateRequests(
  state: RentalState
): CloudRentalRequest[] {
  const map =
    new Map<string, CloudRentalRequest>();

  const requests = [
    ...(state.workspace?.requests ?? []),
    ...(state.dashboard?.studentRequests ?? []),
    ...(state.dashboard?.hostRequests ?? []),
  ];

  for (const request of requests) {
    const previous = map.get(request.id);

    if (
      !previous ||
      previous.revision <= request.revision
    ) {
      map.set(request.id, request);
    }
  }

  return sortRequests([...map.values()]);
}

// ============================================
// 6. WORKSPACE GÜNCELLEME
// ============================================

function updateWorkspaceRequest(
  workspace: RentalWorkspace,
  request: CloudRentalRequest,
  userId: string
): RentalWorkspace {
  if (workspace.room.id !== request.roomId) {
    return workspace;
  }

  const requests = sortRequests(
    upsertById(workspace.requests, request)
  );

  const ownRequests = requests.filter(
    (item) => item.studentId === userId
  );

  const pending = ownRequests.find(
    (item) => item.status === "pending"
  ) ?? null;

  const currentRequest =
    workspace.actor === "student"
      ? pending ??
        ownRequests.find(
          (item) => isActiveRental(item)
        ) ??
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
      pending === null,
  };
}

// ============================================
// 7. DASHBOARD GÜNCELLEME
// ============================================

function updateDashboardRequest(
  dashboard: RentalDashboard,
  request: CloudRentalRequest,
  userId: string
): RentalDashboard {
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

    pendingStudentRequests:
      studentRequests.filter(
        (item) => item.status === "pending"
      ),

    pendingHostRequests:
      hostRequests.filter(
        (item) => item.status === "pending"
      ),

    acceptedStudentRequests:
      studentRequests.filter(
        (item) => item.status === "accepted"
      ),

    acceptedHostRequests:
      hostRequests.filter(
        (item) => item.status === "accepted"
      ),
  };
}

// ============================================
// 8. JSON DIŞA AKTARMA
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
// 9. ANA REACT HOOK
// ============================================

// roomId varsa ilan bazlı çalışma alanı.
//
// roomId null ise kullanıcının bütün
// kiralama başvuruları yüklenir.

export function useRental(
  roomId: string | null = null
) {
  const [state, setState] =
    useState<RentalState>(
      () => initialState(roomId)
    );

  const stateRef = useRef(state);

  const mounted = useRef(false);

  const generation = useRef(0);

  const operationVersion = useRef(0);

  const authKnown = useRef(false);

  const userIdRef =
    useRef<string | null>(null);

  const roomIdRef =
    useRef<string | null>(roomId);

  // ==========================================
  // 10. STATE YÖNETİMİ
  // ==========================================

  const publish = useCallback(
    (patch: Patch) => {
      if (!mounted.current) return;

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
        generation.current === context.generation &&
        userIdRef.current === context.userId &&
        roomIdRef.current === context.roomId
      );
    },
    []
  );

  const getContext = useCallback(
    (): Context | null => {
      if (
        !mounted.current ||
        !authKnown.current
      ) {
        return null;
      }

      return {
        generation: generation.current,
        userId: userIdRef.current,
        roomId: roomIdRef.current,
      };
    },
    []
  );

  // ==========================================
  // 11. CLOUD VERİLERİNİ OKU
  // ==========================================

  const readWorkspace = useCallback(
    async (
      context: Context,
      includeArchives = false
    ): Promise<Patch> => {
      if (!context.userId) {
        return {
          workspace: null,
          dashboard: null,
          archives: [],
          legacyEntries: [],
          needsRefresh: false,
        };
      }

      const userId = context.userId;

      const [
        workspace,
        dashboard,
      ] = await Promise.all([
        context.roomId
          ? getRentalWorkspace(
              context.roomId,
              userId
            )
          : Promise.resolve(null),

        context.roomId === null
          ? getRentalDashboard(userId)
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
          await getLegacyRentalArchives(userId);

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
  // 12. SUPABASE OTURUM YÖNETİMİ
  // ==========================================

  useEffect(() => {
    mounted.current = true;

    authKnown.current = false;

    userIdRef.current = null;

    roomIdRef.current = roomId;

    generation.current += 1;

    operationVersion.current += 1;

    publish(initialState(roomId));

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

      // Önceki hesaba ait başvuru ve
      // özel verileri ekrandan kaldır.

      publish({
        ...initialState(roomId),

        mode: userId ? "cloud" : "guest",

        userId,

        loading: Boolean(userId),
      });

      if (!userId) return;

      const context: Context = {
        generation: generation.current,
        userId,
        roomId,
      };

      // Auth callback tamamlanmadan
      // yeni Supabase sorgusu başlatma.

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

      roomIdRef.current = null;

      generation.current += 1;

      operationVersion.current += 1;

      if (timer !== null) {
        clearTimeout(timer);
      }

      subscription.unsubscribe();
    };
  }, [
    roomId,
    publish,
    isCurrent,
    readWorkspace,
  ]);

  // ==========================================
  // 13. ORTAK İŞLEM YÖNETİMİ
  // ==========================================

  const runAction = useCallback(
    async (
      action: Exclude<RentalOperation, null>,

      operation: (
        context: Context,
        previous: RentalState
      ) => Promise<Patch>,

      options: {
        writesData?: boolean;
        allowGuest?: boolean;
      } = {}
    ): Promise<boolean> => {
      const context = getContext();

      const previous = stateRef.current;

      const writesData =
        options.writesData ?? true;

      if (
        !context ||
        context.roomId !== roomId ||
        previous.loading ||
        previous.busy
      ) {
        return false;
      }

      if (
        !context.userId &&
        !options.allowGuest
      ) {
        return false;
      }

      if (
        writesData &&
        previous.needsRefresh
      ) {
        publish({
          error:
            "Reload current rental data before making changes.",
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
        const patch = await operation(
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

            needsRefresh:
              writesData ||
              previous.needsRefresh,

            ...(writesData || action === "quote"
              ? { quote: null }
              : {}),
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
      const context = getContext();

      const previous = stateRef.current;

      if (
        !context ||
        context.roomId !== roomId ||
        previous.loading ||
        previous.busy
      ) {
        return false;
      }

      operationVersion.current += 1;

      publish({
        loading: true,
        error: null,
        notice: null,
        quote: null,
      });

      try {
        const patch = await readWorkspace(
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

        return true;
      } catch (reason) {
        if (isCurrent(context)) {
          publish({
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
      roomId,
      getContext,
      isCurrent,
      publish,
      readWorkspace,
    ]
  );

  // ==========================================
  // 15. BAŞVURU FORMU TASLAĞI
  // ==========================================

  const setDates = useCallback(
    (dates: CalendarRange) => {
      const current = stateRef.current;

      if (
        current.roomId !== roomId ||
        current.loading ||
        current.busy
      ) {
        return;
      }

      if (sameRange(current.draft.dates, dates)) {
        return;
      }

      publish({
        draft: {
          ...current.draft,
          dates: copyRange(dates),
        },

        // Tarih değiştiğinde önceki
        // fiyat önizlemesi geçersiz olur.

        quote: null,
        notice: null,
        error: null,
        priceChanged: false,
      });
    },
    [roomId, publish]
  );

  const setStudentNote = useCallback(
    (studentNote: string) => {
      const current = stateRef.current;

      if (
        current.roomId !== roomId ||
        current.loading ||
        current.busy ||
        !validNote(studentNote)
      ) {
        return;
      }

      publish({
        draft: {
          ...current.draft,
          studentNote,
        },
      });
    },
    [roomId, publish]
  );

  const setDraft = useCallback(
    (draft: RentalFormDraft) => {
      const current = stateRef.current;

      if (
        current.roomId !== roomId ||
        current.loading ||
        current.busy ||
        !validNote(draft.studentNote)
      ) {
        return;
      }

      const datesChanged = !sameRange(
        current.draft.dates,
        draft.dates
      );

      publish({
        draft: {
          dates: copyRange(draft.dates),
          studentNote: draft.studentNote,
        },

        ...(datesChanged
          ? {
              quote: null,
              priceChanged: false,
              notice: null,
            }
          : {}),
      });
    },
    [roomId, publish]
  );

  const discardDraft = useCallback(
    (confirmed: boolean): boolean => {
      if (
        !confirmed ||
        stateRef.current.busy ||
        stateRef.current.loading
      ) {
        return false;
      }

      publish({
        draft: emptyDraft(),
        quote: null,
        priceChanged: false,
        notice: null,
      });

      return true;
    },
    [publish]
  );

  // ==========================================
  // 16. GERÇEK MALİYET ÖNİZLEMESİ
  // ==========================================

  // Misafir kullanıcılar da fiyat
  // önizlemesi alabilir.
  //
  // Fiyat önizlemesi gerçek başvuru
  // veya rezervasyon oluşturmaz.

  const loadQuote = useCallback(
    async (
      dates?: CalendarRange
    ): Promise<boolean> => {
      return runAction(
        "quote",

        async (context, previous) => {
          if (!context.roomId) {
            throw new Error(
              "Select a listing first."
            );
          }

          const checked = copyRange(
            dates ?? previous.draft.dates
          );

          if (!validFutureRange(checked)) {
            throw new Error(
              "Choose valid accommodation dates."
            );
          }

          const quote = await getRentalQuote(
            context.roomId,
            checked
          );

          return {
            draft: {
              ...previous.draft,
              dates: checked,
            },

            quote,

            priceChanged: false,

            notice: quote.available
              ? "quote_loaded"
              : "dates_unavailable",
          };
        },

        {
          writesData: false,
          allowGuest: true,
        }
      );
    },
    [runAction]
  );

  // ==========================================
  // 17. KAYIT SONRASI VERİ GÜNCELLEME
  // ==========================================

  const reloadAfterRequest = useCallback(
    async (
      context: Context,
      request: CloudRentalRequest,
      notice: string,
      extra: Patch = {}
    ): Promise<Patch> => {
      if (
        !context.userId ||
        !isCurrent(context)
      ) {
        return {};
      }

      const previous = stateRef.current;

      // Başarılı RPC sonucu önce gösterilir.
      // Sonraki veri yüklemesi başarısız
      // olursa işlem yeniden gönderilmez.

      publish({
        workspace: previous.workspace
          ? updateWorkspaceRequest(
              previous.workspace,
              request,
              context.userId
            )
          : null,

        dashboard: previous.dashboard
          ? updateDashboardRequest(
              previous.dashboard,
              request,
              context.userId
            )
          : null,

        history: [],
        historyRequestId: null,
        historyLoaded: false,

        quote: null,

        notice,

        ...extra,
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
          ...extra,
        };
      } catch (reason) {
        return {
          notice,
          ...extra,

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
  // 18. GERÇEK KİRALAMA BAŞVURUSU
  // ==========================================

  const submitRequest = useCallback(
    async (
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "request",

        async (context, previous) => {
          if (
            !context.userId ||
            !context.roomId ||
            !previous.workspace?.canRequest
          ) {
            throw new Error(
              "Rental application unavailable."
            );
          }

          const dates = copyRange(
            previous.draft.dates
          );

          const quote = previous.quote;

          if (
            !validFutureRange(dates) ||
            !validNote(previous.draft.studentNote)
          ) {
            throw new Error(
              "Invalid rental application."
            );
          }

          if (
            !quoteMatchesDraft(
              quote,
              context.roomId,
              dates
            ) ||
            !quote.available
          ) {
            throw new Error(
              "Review the current rental quote first."
            );
          }

          if (
            rentalDatesBlocked(
              dates,
              previous.workspace.blockedDates
            )
          ) {
            throw new Error(
              "The selected dates are unavailable."
            );
          }

          const result =
            await createCloudRentalRequest(
              context.roomId,
              dates,
              previous.draft.studentNote,
              quote,
              true,
              context.userId
            );

          return reloadAfterRequest(
            context,
            result.request,

            result.priceChanged
              ? "rental_requested_price_changed"
              : "rental_requested",

            {
              draft: emptyDraft(),
              quote: null,
              priceChanged: result.priceChanged,
            }
          );
        }
      );
    },
    [
      reloadAfterRequest,
      runAction,
    ]
  );

  // ==========================================
  // 19. BAŞVURU DURUMUNU GÜNCELLE
  // ==========================================

  const act = useCallback(
    async (
      requestId: string,
      action: RentalAction,
      expectedRevision: number,
      hostNote: string | null,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        action,

        async (context, previous) => {
          if (!context.userId) {
            throw new Error(
              "Authentication required."
            );
          }

          const request = getStateRequests(
            previous
          ).find(
            (item) => item.id === requestId
          );

          if (!request) {
            throw new Error(
              "Rental application unavailable."
            );
          }

          if (
            request.revision !== expectedRevision
          ) {
            throw new Error(
              "Rental application changed. Reload required."
            );
          }

          if (
            !canPerformRentalAction(
              request,
              context.userId,
              action
            )
          ) {
            throw new Error(
              "Invalid rental action or user role."
            );
          }

          if (
            hostNote !== null &&
            (
              !validNote(hostNote) ||
              request.hostId !== context.userId
            )
          ) {
            throw new Error(
              "Invalid host note."
            );
          }

          const saved =
            await updateCloudRentalRequest(
              request.id,
              action,
              expectedRevision,
              hostNote,
              true,
              context.userId
            );

          return reloadAfterRequest(
            context,
            saved,
            `rental_${saved.status}`
          );
        }
      );
    },
    [
      reloadAfterRequest,
      runAction,
    ]
  );

  // ==========================================
  // 20. İLAN SAHİBİ BAŞVURUYU KABUL EDER
  // ==========================================

  const accept = useCallback(
    (
      requestId: string,
      revision: number,
      hostNote: string,
      confirmed: boolean
    ) => {
      return act(
        requestId,
        "accept",
        revision,
        hostNote,
        confirmed
      );
    },
    [act]
  );

  // ==========================================
  // 21. İLAN SAHİBİ BAŞVURUYU REDDEDER
  // ==========================================

  const decline = useCallback(
    (
      requestId: string,
      revision: number,
      hostNote: string,
      confirmed: boolean
    ) => {
      return act(
        requestId,
        "decline",
        revision,
        hostNote,
        confirmed
      );
    },
    [act]
  );

  // ==========================================
  // 22. KİRALAMA BAŞVURUSUNU İPTAL ET
  // ==========================================

  const cancel = useCallback(
    (
      requestId: string,
      revision: number,
      confirmed: boolean
    ) => {
      return act(
        requestId,
        "cancel",
        revision,
        null,
        confirmed
      );
    },
    [act]
  );

  // ==========================================
  // 23. MÜSAİTLİK TAKVİMİ TASLAĞI
  // ==========================================

  const setBlockDraft = useCallback(
    (range: CalendarInterval) => {
      const current = stateRef.current;

      if (
        current.roomId !== roomId ||
        current.loading ||
        current.busy
      ) {
        return;
      }

      publish({
        blockDraft: copyRange(range),
      });
    },
    [roomId, publish]
  );

  const discardBlockDraft = useCallback(
    (confirmed: boolean): boolean => {
      if (
        !confirmed ||
        stateRef.current.loading ||
        stateRef.current.busy
      ) {
        return false;
      }

      publish({
        blockDraft: emptyRange(),
      });

      return true;
    },
    [publish]
  );

  // ==========================================
  // 24. TAKVİM KAYDI SONRASI YENİLEME
  // ==========================================

  const reloadAfterAvailability = useCallback(
    async (
      context: Context,
      blocks: CloudRentalBlock[],
      notice: string,
      extra: Patch = {}
    ): Promise<Patch> => {
      if (!isCurrent(context)) {
        return {};
      }

      const workspace =
        stateRef.current.workspace;

      if (workspace) {
        publish({
          workspace: {
            ...workspace,

            ownerBlocks: blocks,

            // blockedDates yalnızca manuel
            // bloklardan oluşmaz. Kabul edilen
            // konaklamalar da burada bulunur.
            //
            // Bu yüzden tamamını Supabase'den
            // yeniden yükleyene kadar mevcut
            // kapalı tarihleri koruyoruz.
          },

          quote: null,
          needsRefresh: true,
          notice,
          ...extra,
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
          ...extra,
        };
      } catch (reason) {
        return {
          notice,
          ...extra,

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
  // 25. KONAKLAMAYA KAPALI TARİH EKLE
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

        async (context, previous) => {
          const workspace = previous.workspace;

          if (
            !context.userId ||
            !context.roomId ||
            !workspace?.canManageAvailability
          ) {
            throw new Error(
              "Availability management denied."
            );
          }

          if (!validBlockRange(range)) {
            throw new Error(
              "Invalid availability date range."
            );
          }

          const saved = await addCloudRentalBlock(
            context.roomId,
            copyRange(range),
            true,
            context.userId
          );

          const blocks = upsertById(
            workspace.ownerBlocks,
            saved
          );

          return reloadAfterAvailability(
            context,
            blocks,
            "availability_added",

            {
              blockDraft: emptyRange(),
            }
          );
        }
      );
    },
    [
      reloadAfterAvailability,
      runAction,
    ]
  );

  const submitBlockDraft = useCallback(
    (confirmed: boolean) => {
      return addAvailability(
        copyRange(stateRef.current.blockDraft),
        confirmed
      );
    },
    [addAvailability]
  );

  // ==========================================
  // 26. KAPALI TARİH ARALIĞINI YENİDEN AÇ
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

        async (context, previous) => {
          const workspace = previous.workspace;

          if (
            !context.userId ||
            !context.roomId ||
            !workspace?.canManageAvailability
          ) {
            throw new Error(
              "Availability management denied."
            );
          }

          const block = workspace.ownerBlocks.find(
            (item) => item.id === blockId
          );

          if (!block || !block.active) {
            throw new Error(
              "Active availability block unavailable."
            );
          }

          const success =
            await removeCloudRentalBlock(
              context.roomId,
              blockId,
              true,
              context.userId
            );

          if (!success) {
            throw new Error(
              "Availability change could not be verified."
            );
          }

          const blocks = workspace.ownerBlocks.map(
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
  // 27. BAŞVURU DEĞİŞİKLİK GEÇMİŞİ
  // ==========================================

  const loadHistory = useCallback(
    async (
      requestId: string
    ): Promise<boolean> => {
      return runAction(
        "history",

        async (context, previous) => {
          if (!context.userId) {
            throw new Error(
              "Authentication required."
            );
          }

          const request = getStateRequests(
            previous
          ).find(
            (item) => item.id === requestId
          );

          if (
            !request ||
            !getRentalActor(
              request,
              context.userId
            )
          ) {
            throw new Error(
              "Rental history access denied."
            );
          }

          const history =
            await getRentalHistory(
              requestId,
              context.userId
            );

          return {
            history,
            historyRequestId: requestId,
            historyLoaded: true,
          };
        },

        {
          writesData: false,
        }
      );
    },
    [runAction]
  );

  const clearHistory = useCallback(
    () => {
      if (stateRef.current.busy) return;

      publish({
        history: [],
        historyRequestId: null,
        historyLoaded: false,
      });
    },
    [publish]
  );

  // ==========================================
  // 28. ESKİ YEREL KİRALAMA VERİLERİ
  // ==========================================

  // Yerel taslaklar gerçek başvuruya
  // otomatik dönüştürülmez.
  //
  // Kullanıcının seçtiği kayıtlar ham
  // veri olarak hesabına arşivlenir.

  const importLegacy = useCallback(
    async (
      selectedKeys: string[],
      confirmed: boolean,
      confirmedUserId: string,
      reviewedEntries?: LegacyRentalEntry[]
    ): Promise<boolean> => {
      if (
        !confirmed ||
        selectedKeys.length === 0
      ) {
        return false;
      }

      return runAction(
        "migration",

        async (context, previous) => {
          if (
            !context.userId ||
            context.userId !== confirmedUserId
          ) {
            throw new Error(
              "Account changed. Confirm migration again."
            );
          }

          const keys = [...new Set(selectedKeys)];

          const expectedEntries =
            reviewedEntries ??
            previous.legacyEntries;

          const result =
            await migrateLegacyRental(
              keys,
              true,
              context.userId,
              expectedEntries
            );

          try {
            const archives =
              await getLegacyRentalArchives(
                context.userId
              );

            return {
              archives,

              legacyEntries:
                readLegacyEntries(),

              notice:
                `legacy_archived:${result.processed}`,
            };
          } catch (reason) {
            return {
              notice:
                `legacy_archived:${result.processed}`,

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
  // 29. ESKİ YEREL ARŞİVİ DIŞA AKTAR
  // ==========================================

  const exportArchive = useCallback(
    (archiveId: string): boolean => {
      const context = getContext();

      const current = stateRef.current;

      if (
        !context?.userId ||
        context.roomId !== roomId ||
        current.userId !== context.userId ||
        current.loading ||
        current.busy
      ) {
        return false;
      }

      const archive = current.archives.find(
        (item) => item.id === archiveId
      );

      if (!archive) return false;

      try {
        downloadJson(
          createRentalArchiveExport(archive),
          `rooma-rental-archive-${archive.id}.json`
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
      roomId,
      getContext,
      publish,
    ]
  );

  // ==========================================
  // 30. GERÇEK BAŞVURUYU DIŞA AKTAR
  // ==========================================

  const exportRequest = useCallback(
    async (
      requestId: string
    ): Promise<boolean> => {
      return runAction(
        "export",

        async (context, previous) => {
          if (!context.userId) {
            throw new Error(
              "Authentication required."
            );
          }

          const visibleRequest =
            getStateRequests(previous).find(
              (item) => item.id === requestId
            );

          if (
            !visibleRequest ||
            !getRentalActor(
              visibleRequest,
              context.userId
            )
          ) {
            throw new Error(
              "Rental export access denied."
            );
          }

          const request =
            await getRentalRequest(
              requestId,
              context.userId
            );

          const history =
            await getRentalHistory(
              requestId,
              context.userId
            );

          // Dışa aktarma sırasında başka
          // cihazda değişiklik olmuş mu?

          const latest =
            await getRentalRequest(
              requestId,
              context.userId
            );

          if (!isCurrent(context)) {
            return {};
          }

          if (
            latest.revision !== request.revision ||
            history.some(
              (entry) =>
                entry.revision >= request.revision
            )
          ) {
            throw new Error(
              "Rental application changed. Reload before exporting."
            );
          }

          downloadJson(
            createRentalRequestExport(
              request,
              history
            ),

            `rooma-rental-${request.id}.json`
          );

          return {
            notice: "export_started",
          };
        },

        {
          writesData: false,
        }
      );
    },
    [
      isCurrent,
      runAction,
    ]
  );

  // ==========================================
  // 31. OTOMATİK SUPABASE SENKRONİZASYONU
  // ==========================================

  // Görünür sayfada 20 saniyede bir
  // güncel cloud kayıtları kontrol edilir.
  //
  // Yazma sırasında eski sorgu sonuçlarının
  // yeni state üzerine yazılması engellenir.
  //
  // Kaydedilmemiş form taslakları korunur.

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

    async function syncRental() {
      const context = getContext();

      const previous = stateRef.current;

      if (
        !active ||
        fetching ||
        !context?.userId ||
        previous.loading ||
        previous.busy ||
        previous.needsRefresh ||
        document.visibilityState !== "visible"
      ) {
        return;
      }

      const version = operationVersion.current;

      fetching = true;

      try {
        const patch =
          await readWorkspace(context);

        const current = stateRef.current;

        if (
          !active ||
          !isCurrent(context) ||
          current.busy ||
          current.loading ||
          current.needsRefresh ||
          operationVersion.current !== version
        ) {
          return;
        }

        const changed =
          JSON.stringify(patch.workspace) !==
            JSON.stringify(previous.workspace) ||

          JSON.stringify(patch.dashboard) !==
            JSON.stringify(previous.dashboard);

        const quoteBlocked =
          Boolean(
            current.quote &&
            patch.workspace &&
            rentalDatesBlocked(
              current.draft.dates,
              patch.workspace.blockedDates
            )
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

          ...(quoteBlocked
            ? {
                quote: null,
                notice: "dates_unavailable",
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
            error: errorMessage(reason),
            needsRefresh: true,
            quote: null,
          });
        }
      } finally {
        fetching = false;
      }
    }

    function handleFocus() {
      void syncRental();
    }

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        void syncRental();
      }
    }

    const interval = window.setInterval(
      () => {
        void syncRental();
      },
      20000
    );

    const unsubscribe =
      subscribeCloudRental(handleFocus);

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

      window.clearInterval(interval);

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
  // 32. YEREL VERİ DEĞİŞİKLİKLERİNİ İZLE
  // ==========================================

  useEffect(() => {
    if (
      state.mode !== "cloud" ||
      !state.userId ||
      state.roomId !== roomId
    ) {
      return;
    }

    function handleLegacyChange() {
      const current = stateRef.current;

      if (
        current.busy ||
        current.loading ||
        current.mode !== "cloud"
      ) {
        return;
      }

      publish({
        legacyEntries: readLegacyEntries(),
      });
    }

    window.addEventListener(
      "storage",
      handleLegacyChange
    );

    window.addEventListener(
      "focus",
      handleLegacyChange
    );

    return () => {
      window.removeEventListener(
        "storage",
        handleLegacyChange
      );

      window.removeEventListener(
        "focus",
        handleLegacyChange
      );
    };
  }, [
    roomId,
    state.mode,
    state.userId,
    state.roomId,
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
        // Sadece hata mesajını temizle.
        // needsRefresh temizlenmez.

        publish({
          error: null,
        });
      }
    },
    [publish]
  );

  // ==========================================
  // 34. GÖRÜNTÜLENEBİLİR STATE
  // ==========================================

  // İlan değiştiğinde önceki ilana ait
  // başvuruların ekranda gösterilmesini önle.

  const visible =
    state.roomId === roomId
      ? state
      : initialState(roomId);

  const workspace = visible.workspace;

  const dashboard = visible.dashboard;

  const room = workspace?.room ?? null;

  const actor = workspace?.actor ?? null;

  const currentRequest =
    workspace?.currentRequest ?? null;

  const requests = getStateRequests(visible);

  const studentRequests = requests.filter(
    (request) =>
      request.studentId === visible.userId
  );

  const hostRequests = requests.filter(
    (request) =>
      request.hostId === visible.userId
  );

  const pendingStudentRequests =
    studentRequests.filter(
      (request) => request.status === "pending"
    );

  const pendingHostRequests =
    hostRequests.filter(
      (request) => request.status === "pending"
    );

  const acceptedStudentRequests =
    studentRequests.filter(
      (request) => request.status === "accepted"
    );

  const acceptedHostRequests =
    hostRequests.filter(
      (request) => request.status === "accepted"
    );

  const activeStudentRequests =
    studentRequests.filter(
      (request) => isActiveRental(request)
    );

  const activeHostRequests =
    hostRequests.filter(
      (request) => isActiveRental(request)
    );

  const blockedDates =
    workspace?.blockedDates ?? [];

  const ownerBlocks =
    workspace?.ownerBlocks ?? [];

  const activeBlocks = ownerBlocks.filter(
    (block) => block.active
  );

  const inactiveBlocks = ownerBlocks.filter(
    (block) => !block.active
  );

  const unarchivedEntries =
    findUnarchivedRentalEntries(
      visible.legacyEntries,
      visible.archives
    );

  // ==========================================
  // 35. ARAYÜZ YETKİLERİ
  // ==========================================

  const authenticated =
    visible.mode === "cloud" &&
    visible.userId !== null;

  const canEdit =
    authenticated &&
    !visible.loading &&
    !visible.busy &&
    !visible.needsRefresh;

  const canRequest =
    Boolean(
      canEdit &&
      workspace?.canRequest &&
      actor === "student" &&
      !pendingStudentRequests.some(
        (request) =>
          request.roomId === roomId
      )
    );

  const canManageAvailability =
    Boolean(
      canEdit &&
      workspace?.canManageAvailability &&
      actor === "host"
    );

  const datesValid = validFutureRange(
    visible.draft.dates
  );

  const datesBlocked = rentalDatesBlocked(
    visible.draft.dates,
    blockedDates
  );

  const canLoadQuote =
    visible.mode !== "loading" &&
    roomId !== null &&
    !visible.loading &&
    !visible.busy &&
    datesValid;

  const quoteValid =
    quoteMatchesDraft(
      visible.quote,
      roomId,
      visible.draft.dates
    ) &&
    Boolean(visible.quote?.available) &&
    datesValid &&
    !datesBlocked;

  const requestDraftValid =
    canRequest &&
    quoteValid &&
    validNote(visible.draft.studentNote);

  const blockDraftValid =
    canManageAvailability &&
    validBlockRange(visible.blockDraft);

  // ==========================================
  // 36. ARAYÜZ YARDIMCI FONKSİYONLARI
  // ==========================================

  function actorFor(
    request: CloudRentalRequest
  ) {
    return visible.userId
      ? getRentalActor(
          request,
          visible.userId
        )
      : null;
  }

  function canAct(
    request: CloudRentalRequest,
    action: RentalAction
  ): boolean {
    return Boolean(
      canEdit &&
      visible.userId &&
      canPerformRentalAction(
        request,
        visible.userId,
        action
      )
    );
  }

  function canAccept(
    request: CloudRentalRequest
  ): boolean {
    if (!canAct(request, "accept")) {
      return false;
    }

    if (
      workspace?.room.id === request.roomId &&
      rentalDatesBlocked(
        request.dates,
        blockedDates
      )
    ) {
      return false;
    }

    return true;
  }

  function canDecline(
    request: CloudRentalRequest
  ): boolean {
    return canAct(request, "decline");
  }

  function canCancel(
    request: CloudRentalRequest
  ): boolean {
    return canAct(request, "cancel");
  }

  function datesUnavailable(
    dates: CalendarRange
  ): boolean {
    return rentalDatesBlocked(
      dates,
      blockedDates
    );
  }

  // ==========================================
  // 37. FRONTEND API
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

    pendingStudentRequests,
    pendingHostRequests,

    acceptedStudentRequests,
    acceptedHostRequests,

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
      authenticated &&
      unarchivedEntries.length > 0,

    counts:
      getRentalCounts(requests),

    studentCounts:
      getRentalCounts(studentRequests),

    hostCounts:
      getRentalCounts(hostRequests),

    ready:
      visible.mode !== "loading" &&
      !visible.loading,

    authenticated,

    isStudent:
      actor === "student",

    isHost:
      actor === "host",

    canEdit,
    canRequest,
    canManageAvailability,

    datesValid,
    datesBlocked,

    nights:
      getRentalNights(visible.draft.dates),

    canLoadQuote,
    quoteValid,

    requestDraftValid,
    blockDraftValid,

    quoting:
      visible.action === "quote",

    requesting:
      visible.action === "request",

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

    exporting:
      visible.action === "export",

    refresh,

    setDraft,
    setDates,
    setStudentNote,
    discardDraft,

    loadQuote,
    submitRequest,

    accept,
    decline,
    cancel,
    act,

    setBlockDraft,
    discardBlockDraft,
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
    canAccept,
    canDecline,
    canCancel,

    datesUnavailable,

    hasStarted:
      hasRentalStarted,

    clearNotice,
    clearError,
  };
}
