
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { supabase } from "@/lib/supabase/client";

import {
  getMessagingWorkspace,
  getCloudMessagePage,
  openCloudConversation,
  openCloudRoommateConversation,
  createOutgoingMessage,
  sendCloudMessage,
  canSendCloudMessage,
  findSentCloudMessage,
  markCloudMessagesRead,
  getUnreadIncomingMessageIds,
  setCloudConversationSettings,
  mergeCloudMessages,
  sortCloudConversations,
  getActiveConversations,
  getArchivedConversations,
  getUnreadConversations,
  searchCloudConversations,
  searchCloudMessages,
  groupCloudMessagesByDay,
  subscribeMessagingRealtime,
  subscribeCloudMessages,
  isValidMessageBody,
  isMessageUuid,
  getLegacyMessageEntries,
  getLegacyMessageArchives,
  findUnarchivedMessageEntries,
  migrateLegacyMessages,
  exportLegacyMessageArchive,
  createConversationExport,
  MESSAGE_MAX_LENGTH,
  MESSAGE_PAGE_SIZE,

  type CloudMessage,
  type CloudConversation,
  type MessageCursor,
  type OutgoingMessage,
  type ConversationSettingsPatch,
  type MessagingConnectionStatus,
  type LegacyMessageEntry,
  type LegacyMessageArchive,
} from "@/lib/supabase/messages";

// ============================================
// 1. STATE MODELLERİ
// ============================================

export type CloudMessagesMode =
  | "loading"
  | "guest"
  | "cloud";

export type MessagingAction =
  | "open"
  | "send"
  | "retry"
  | "verify"
  | "settings"
  | "migration"
  | "archives"
  | "export"
  | null;

export type ConversationFilter =
  | "active"
  | "unread"
  | "archived"
  | "all";

export type PendingMessage = OutgoingMessage & {
  status: "sending" | "failed";
  error: string | null;
  preparedAt: string;
};

export type ConversationHistory = {
  messages: CloudMessage[];
  cursor: MessageCursor | null;
  hasMore: boolean;
  loaded: boolean;
  loading: boolean;
  loadingOlder: boolean;
  error: string | null;
};

export type CloudMessagesState = {
  mode: CloudMessagesMode;
  userId: string | null;

  conversations: CloudConversation[];

  selectedConversationId: string | null;

  histories: Record<string, ConversationHistory>;

  drafts: Record<string, string>;

  pendingMessages: PendingMessage[];

  unreadCount: number;

  connection: MessagingConnectionStatus;

  legacyEntries: LegacyMessageEntry[];

  legacyArchives: LegacyMessageArchive[];

  archivesLoaded: boolean;

  loading: boolean;
  busy: boolean;

  action: MessagingAction;

  error: string | null;

  notice: string | null;

  needsRefresh: boolean;
};

type Options = {
  initialConversationId?: string | null;
  autoSelect?: boolean;
};

type SessionContext = {
  generation: number;
  userId: string;
};

type StatePatch =
  Partial<CloudMessagesState>;

// ============================================
// 2. BAŞLANGIÇ DURUMU
// ============================================

function initialHistory(): ConversationHistory {
  return {
    messages: [],
    cursor: null,
    hasMore: false,
    loaded: false,
    loading: false,
    loadingOlder: false,
    error: null,
  };
}

function initialState(): CloudMessagesState {
  return {
    mode: "loading",
    userId: null,

    conversations: [],

    selectedConversationId: null,

    histories: {},

    drafts: {},

    pendingMessages: [],

    unreadCount: 0,

    connection: "disconnected",

    legacyEntries: [],

    legacyArchives: [],

    archivesLoaded: false,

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

  return "Messaging operation failed.";
}

function findConversation(
  state: CloudMessagesState,
  conversationId: string
): CloudConversation | null {
  return state.conversations.find(
    (conversation) =>
      conversation.id === conversationId
  ) ?? null;
}

function isConversationMessage(
  message: CloudMessage,
  conversation: CloudConversation
): boolean {
  return (
    message.conversationId === conversation.id &&
    (
      message.senderId === conversation.studentId ||
      message.senderId === conversation.hostId
    )
  );
}

function uniquePendingMessages(
  messages: PendingMessage[]
): PendingMessage[] {
  return Array.from(
    new Map(
      messages.map((message) => [
        message.clientMessageId,
        message,
      ])
    ).values()
  );
}

// ============================================
// 4. JSON DOSYASI OLUŞTURMA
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
// 5. ANA REACT HOOK
// ============================================

export function useCloudMessages(
  options: Options = {}
) {
  const autoSelect =
    options.autoSelect !== false;

  const initialConversationRef = useRef(
    options.initialConversationId ?? null
  );

  const [state, setState] =
    useState<CloudMessagesState>(
      initialState
    );

  const stateRef = useRef(state);

  const mounted = useRef(false);

  const authKnown = useRef(false);

  const generation = useRef(0);

  const operationVersion = useRef(0);

  const userIdRef =
    useRef<string | null>(null);

  const historyRequests =
    useRef(new Map<string, number>());

  const requestSequence = useRef(0);

  const readRequests =
    useRef(new Set<string>());

  // ==========================================
  // 6. STATE YÖNETİMİ
  // ==========================================

  const publish = useCallback(
    (patch: StatePatch) => {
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

  const getContext = useCallback(
    (): SessionContext | null => {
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

  const isCurrent = useCallback(
    (context: SessionContext): boolean => {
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

  // ==========================================
  // 7. KONUŞMA GEÇMİŞİNİ GÜNCELLE
  // ==========================================

  const patchHistory = useCallback(
    (
      conversationId: string,
      patch: Partial<ConversationHistory>
    ) => {
      const current =
        stateRef.current.histories;

      publish({
        histories: {
          ...current,

          [conversationId]: {
            ...(
              current[conversationId] ??
              initialHistory()
            ),

            ...patch,
          },
        },
      });
    },
    [publish]
  );

  // ==========================================
  // 8. KONUŞMA LİSTESİNİ UYGULA
  // ==========================================

  const applyWorkspace = useCallback(
    (
      conversations: CloudConversation[],
      unreadCount: number,
      preferredId?: string | null
    ) => {
      const current =
        stateRef.current;

      const sorted =
        sortCloudConversations(
          conversations
        );

      const validIds = new Set(
        sorted.map(
          (conversation) =>
            conversation.id
        )
      );

      let selectedId =
        preferredId ??
        current.selectedConversationId;

      if (
        selectedId &&
        !validIds.has(selectedId)
      ) {
        selectedId = null;
      }

      if (!selectedId && autoSelect) {
        selectedId =
          sorted.find(
            (conversation) =>
              !conversation.archived
          )?.id ?? null;
      }

      // Artık erişilemeyen konuşmaların
      // özel mesaj geçmişini gösterme.
      //
      // Kaydedilmemiş taslaklar hesap
      // belleğinde korunmaya devam eder.

      const histories =
        Object.fromEntries(
          Object.entries(
            current.histories
          ).filter(
            ([id]) => validIds.has(id)
          )
        );

      publish({
        conversations: sorted,

        selectedConversationId:
          selectedId,

        histories,

        unreadCount,

        needsRefresh: false,
      });
    },
    [autoSelect, publish]
  );

  // ==========================================
  // 9. OTURUM VE HESAP DEĞİŞİKLİĞİ
  // ==========================================

  useEffect(() => {
    let active = true;

    let authTimer:
      ReturnType<typeof setTimeout> | null = null;

    mounted.current = true;

    authKnown.current = false;

    userIdRef.current = null;

    generation.current += 1;

    operationVersion.current += 1;

    historyRequests.current.clear();

    readRequests.current.clear();

    publish(initialState());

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

      historyRequests.current.clear();

      readRequests.current.clear();

      if (authTimer !== null) {
        clearTimeout(authTimer);
        authTimer = null;
      }

      // Önceki hesabın mesajları,
      // taslakları ve arşivleri temizlenir.
      //
      // Veritabanındaki kayıtlar veya eski
      // tarayıcı verileri silinmez.

      publish({
        ...initialState(),

        mode:
          userId
            ? "cloud"
            : "guest",

        userId,

        loading: Boolean(userId),

        legacyEntries:
          getLegacyMessageEntries(),
      });

      if (!userId) return;

      const context: SessionContext = {
        generation: generation.current,
        userId,
      };

      // Supabase Auth callback'i içinde
      // doğrudan yeni Supabase sorgusu
      // başlatmıyoruz.

      authTimer = setTimeout(() => {
        authTimer = null;

        void (async () => {
          try {
            const workspace =
              await getMessagingWorkspace(
                context.userId
              );

            if (!isCurrent(context)) {
              return;
            }

            applyWorkspace(
              workspace.conversations,

              workspace.unreadCount,

              initialConversationRef.current
            );

            publish({
              loading: false,
              error: null,
            });
          } catch (reason) {
            if (isCurrent(context)) {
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

    return () => {
      active = false;

      mounted.current = false;

      authKnown.current = false;

      userIdRef.current = null;

      generation.current += 1;

      operationVersion.current += 1;

      historyRequests.current.clear();

      readRequests.current.clear();

      if (authTimer !== null) {
        clearTimeout(authTimer);
      }

      subscription.unsubscribe();
    };
  }, [
    publish,
    applyWorkspace,
    isCurrent,
  ]);

  // ==========================================
  // 10. KONUŞMA GEÇMİŞİNİ YÜKLE
  // ==========================================

  const loadHistory = useCallback(
    async (
      conversationId: string,
      older = false
    ): Promise<boolean> => {
      const context =
        getContext();

      const current =
        stateRef.current;

      const conversation =
        findConversation(
          current,
          conversationId
        );

      if (
        !context ||
        !conversation ||
        historyRequests.current.has(
          conversationId
        )
      ) {
        return false;
      }

      const history =
        current.histories[conversationId] ??
        initialHistory();

      if (
        older &&
        (
          !history.loaded ||
          !history.hasMore ||
          !history.cursor
        )
      ) {
        return false;
      }

      const requestId =
        ++requestSequence.current;

      historyRequests.current.set(
        conversationId,
        requestId
      );

      patchHistory(
        conversationId,
        {
          loading:
            !older && !history.loaded,

          loadingOlder:
            older,

          error: null,
        }
      );

      try {
        const page =
          await getCloudMessagePage(
            conversationId,

            older
              ? history.cursor
              : null,

            MESSAGE_PAGE_SIZE,

            context.userId
          );

        if (
          !isCurrent(context) ||

          historyRequests.current.get(
            conversationId
          ) !== requestId ||

          !findConversation(
            stateRef.current,
            conversationId
          )
        ) {
          return false;
        }

        const latest =
          stateRef.current.histories[
            conversationId
          ] ?? initialHistory();

        const incoming =
          page.messages.filter(
            (message) =>
              isConversationMessage(
                message,
                conversation
              )
          );

        // Normal yenilemede önceden
        // yüklenen eski mesajları koru.

        const messages =
          mergeCloudMessages(
            latest.messages,
            incoming,
            conversationId
          );

        const preserveCursor =
          !older &&
          latest.loaded &&
          latest.messages.length > 0;

        patchHistory(
          conversationId,
          {
            messages,

            cursor:
              preserveCursor
                ? latest.cursor
                : page.nextCursor,

            hasMore:
              preserveCursor
                ? latest.hasMore
                : page.hasMore,

            loaded: true,

            error: null,
          }
        );

        // Bağlantı hatası nedeniyle
        // bekleyen bir mesaj aslında
        // kaydedilmiş olabilir.

        const delivered = new Set(
          messages
            .filter(
              (message) =>
                message.senderId ===
                  context.userId &&

                message.clientMessageId !== null
            )
            .map(
              (message) =>
                message.clientMessageId
            )
        );

        publish({
          pendingMessages:
            stateRef.current.pendingMessages.filter(
              (message) =>
                message.conversationId !==
                  conversationId ||

                !delivered.has(
                  message.clientMessageId
                )
            ),
        });

        return true;
      } catch (reason) {
        if (isCurrent(context)) {
          patchHistory(
            conversationId,
            {
              error:
                errorMessage(reason),
            }
          );
        }

        return false;
      } finally {
        if (
          isCurrent(context) &&

          historyRequests.current.get(
            conversationId
          ) === requestId
        ) {
          historyRequests.current.delete(
            conversationId
          );

          if (
            findConversation(
              stateRef.current,
              conversationId
            )
          ) {
            patchHistory(
              conversationId,
              {
                loading: false,
                loadingOlder: false,
              }
            );
          }
        }
      }
    },
    [
      getContext,
      isCurrent,
      publish,
      patchHistory,
    ]
  );

  // ==========================================
  // 11. KONUŞMA SEÇİMİ
  // ==========================================

  const selectConversation = useCallback(
    (
      conversationId: string
    ): boolean => {
      const current =
        stateRef.current;

      if (
        current.mode !== "cloud" ||
        !current.userId ||
        !findConversation(
          current,
          conversationId
        )
      ) {
        return false;
      }

      publish({
        selectedConversationId:
          conversationId,

        notice: null,
      });

      return true;
    },
    [publish]
  );

  const closeConversation = useCallback(
    () => {
      publish({
        selectedConversationId: null,
      });
    },
    [publish]
  );

  // ==========================================
  // 12. SEÇİLEN KONUŞMAYI OTOMATİK YÜKLE
  // ==========================================

  useEffect(() => {
    if (
      state.mode !== "cloud" ||
      !state.selectedConversationId ||
      state.loading
    ) {
      return;
    }

    void loadHistory(
      state.selectedConversationId
    );
  }, [
    state.mode,
    state.userId,
    state.selectedConversationId,
    state.loading,
    loadHistory,
  ]);

  // URL üzerinden açılan konuşmaları
  // desteklemek için.

  useEffect(() => {
    const id =
      options.initialConversationId;

    if (
      id &&
      isMessageUuid(id) &&
      state.mode === "cloud"
    ) {
      selectConversation(id);
    }
  }, [
    options.initialConversationId,
    state.mode,
    state.userId,
    selectConversation,
  ]);

  // ==========================================
  // 13. ESKİ MESAJLARI YÜKLE
  // ==========================================

  const loadOlderMessages = useCallback(
    async (
      conversationId?: string
    ): Promise<boolean> => {
      const id =
        conversationId ??
        stateRef.current.selectedConversationId;

      if (!id) {
        return false;
      }

      return loadHistory(
        id,
        true
      );
    },
    [loadHistory]
  );

  // ==========================================
  // 14. MANUEL YENİLEME
  // ==========================================

  const refresh = useCallback(
    async (
      refreshMessages = true
    ): Promise<boolean> => {
      const context =
        getContext();

      if (
        !context ||
        stateRef.current.busy ||
        stateRef.current.loading
      ) {
        return false;
      }

      const version =
        ++operationVersion.current;

      publish({
        loading: true,
        error: null,
        notice: null,
      });

      try {
        const workspace =
          await getMessagingWorkspace(
            context.userId
          );

        if (
          !isCurrent(context) ||
          operationVersion.current !== version
        ) {
          return false;
        }

        applyWorkspace(
          workspace.conversations,

          workspace.unreadCount
        );

        const selected =
          stateRef.current.selectedConversationId;

        if (refreshMessages && selected) {
          await loadHistory(selected);
        }

        if (!isCurrent(context)) {
          return false;
        }

        publish({
          notice: "refreshed",
        });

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
      getContext,
      isCurrent,
      publish,
      applyWorkspace,
      loadHistory,
    ]
  );

  // ==========================================
  // 15. ORTAK VERİ YAZMA YÖNETİMİ
  // ==========================================

  const runAction = useCallback(
    async (
      action: Exclude<MessagingAction, null>,

      operation: (
        context: SessionContext
      ) => Promise<void>,

      allowStale = false
    ): Promise<boolean> => {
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

      if (
        current.needsRefresh &&
        !allowStale
      ) {
        publish({
          error:
            "Refresh current conversations before making changes.",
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
        await operation(context);

        return isCurrent(context);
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
      getContext,
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 16. İŞLEM SONRASI KONUŞMALARI YENİLE
  // ==========================================

  const reloadAfterWrite = useCallback(
    async (
      context: SessionContext,
      preferredId?: string
    ) => {
      if (!isCurrent(context)) {
        return;
      }

      try {
        const workspace =
          await getMessagingWorkspace(
            context.userId
          );

        if (!isCurrent(context)) {
          return;
        }

        applyWorkspace(
          workspace.conversations,

          workspace.unreadCount,

          preferredId
        );
      } catch (reason) {
        if (isCurrent(context)) {
          publish({
            needsRefresh: true,

            error:
              `Saved, but refresh failed: ${errorMessage(reason)}`,
          });
        }
      }
    },
    [
      isCurrent,
      publish,
      applyWorkspace,
    ]
  );

  // ==========================================
  // 17. GERÇEK KONUŞMA BAŞLAT
  // ==========================================

  const openConversation = useCallback(
    async (
      roomId: string
    ): Promise<string | null> => {
      let result: string | null = null;

      const success =
        await runAction(
          "open",

          async (context) => {
            const id =
              await openCloudConversation(
                roomId,
                context.userId
              );

            if (!isCurrent(context)) {
              return;
            }

            result = id;

            await reloadAfterWrite(
              context,
              id
            );

            if (isCurrent(context)) {
              publish({
                notice:
                  "conversation_opened",
              });

              if (
                findConversation(
                  stateRef.current,
                  id
                )
              ) {
                void loadHistory(id);
              }
            }
          }
        );

      return success
        ? result
        : null;
    },
    [
      runAction,
      isCurrent,
      reloadAfterWrite,
      publish,
      loadHistory,
    ]
  );

  const openRoommateConversation = useCallback(
    async (
      targetUserId: string
    ): Promise<string | null> => {
      let result: string | null = null;

      const success =
        await runAction(
          "open",

          async (context) => {
            const id =
              await openCloudRoommateConversation(
                targetUserId,
                context.userId
              );

            if (!isCurrent(context)) {
              return;
            }

            result = id;

            await reloadAfterWrite(
              context,
              id
            );

            if (isCurrent(context)) {
              publish({
                notice:
                  "conversation_opened",
              });

              if (
                findConversation(
                  stateRef.current,
                  id
                )
              ) {
                void loadHistory(id);
              }
            }
          }
        );

      return success
        ? result
        : null;
    },
    [
      runAction,
      isCurrent,
      reloadAfterWrite,
      publish,
      loadHistory,
    ]
  );

  // ==========================================
  // 18. MESAJ TASLAĞI
  // ==========================================

  // Her konuşmanın ayrı taslağı bulunur.
  //
  // Konuşma değiştiğinde taslak silinmez.
  //
  // Demo sessionStorage verilerine
  // herhangi bir yazma yapılmaz.

  const setDraft = useCallback(
    (
      text: string,
      conversationId?: string
    ): boolean => {
      const current =
        stateRef.current;

      const id =
        conversationId ??
        current.selectedConversationId;

      if (
        !id ||
        !current.userId ||
        typeof text !== "string" ||
        text.length > MESSAGE_MAX_LENGTH ||
        !findConversation(current, id)
      ) {
        return false;
      }

      publish({
        drafts: {
          ...current.drafts,

          [id]: text,
        },
      });

      return true;
    },
    [publish]
  );

  const clearDraft = useCallback(
    (
      confirmed: boolean,
      conversationId?: string
    ): boolean => {
      if (!confirmed) {
        return false;
      }

      return setDraft(
        "",
        conversationId
      );
    },
    [setDraft]
  );

  // ==========================================
  // 19. BEKLEYEN MESAJ DURUMU
  // ==========================================

  const updatePending = useCallback(
    (
      pending: PendingMessage
    ) => {
      const messages =
        stateRef.current.pendingMessages;

      publish({
        pendingMessages:
          uniquePendingMessages([
            ...messages.filter(
              (message) =>
                message.clientMessageId !==
                pending.clientMessageId
            ),

            pending,
          ]),
      });
    },
    [publish]
  );

  const removePending = useCallback(
    (
      clientMessageId: string
    ) => {
      publish({
        pendingMessages:
          stateRef.current.pendingMessages.filter(
            (message) =>
              message.clientMessageId !==
              clientMessageId
          ),
      });
    },
    [publish]
  );

  // ==========================================
  // 20. KAYDEDİLMİŞ MESAJI UYGULA
  // ==========================================

  const applySentMessage = useCallback(
    (
      message: CloudMessage,
      context: SessionContext
    ) => {
      if (!isCurrent(context)) {
        return;
      }

      const current =
        stateRef.current;

      const conversation =
        findConversation(
          current,
          message.conversationId
        );

      if (
        !conversation ||
        !isConversationMessage(
          message,
          conversation
        ) ||
        message.senderId !== context.userId
      ) {
        return;
      }

      const history =
        current.histories[
          conversation.id
        ] ?? initialHistory();

      patchHistory(
        conversation.id,
        {
          messages:
            mergeCloudMessages(
              history.messages,

              [message],

              conversation.id
            ),
        }
      );

      if (message.clientMessageId) {
        removePending(
          message.clientMessageId
        );
      }

      // Yeni mesaj eski bir retry kaydıysa
      // konuşmanın daha yeni son mesajını
      // eski kayıtla değiştirme.

      const latest = conversation.lastMessage
        ? mergeCloudMessages(
            [conversation.lastMessage],

            [message],

            conversation.id
          )
        : [message];

      const last =
        latest[latest.length - 1];

      publish({
        conversations:
          sortCloudConversations(
            stateRef.current.conversations.map(
              (item) =>
                item.id === conversation.id
                  ? {
                      ...item,

                      lastMessage: last,

                      lastMessageAt:
                        last.createdAt,
                    }
                  : item
            )
          ),

        notice:
          "message_sent",
      });
    },
    [
      isCurrent,
      patchHistory,
      removePending,
      publish,
    ]
  );

  // ==========================================
  // 21. MESAJ GÖNDERİMİ
  // ==========================================

  const sendMessage = useCallback(
    async (
      text?: string,
      conversationId?: string
    ): Promise<boolean> => {
      const current =
        stateRef.current;

      const id =
        conversationId ??
        current.selectedConversationId;

      if (!id) {
        return false;
      }

      const conversation =
        findConversation(
          current,
          id
        );

      const body =
        text ??
        current.drafts[id] ??
        "";

      if (
        !conversation ||
        !conversation.canSend ||
        !isValidMessageBody(body)
      ) {
        return false;
      }

      return runAction(
        "send",

        async (context) => {
          const outgoing =
            createOutgoingMessage(
              id,
              body
            );

          const pending: PendingMessage = {
            ...outgoing,

            status: "sending",

            error: null,

            preparedAt:
              new Date().toISOString(),
          };

          updatePending(pending);

          // Mesajın bir kopyası pending
          // listesinde tutulur.
          //
          // Kullanıcı yeni bir metin
          // yazmışsa o metni temizleme.

          if (
            stateRef.current.drafts[id] === body
          ) {
            publish({
              drafts: {
                ...stateRef.current.drafts,

                [id]: "",
              },
            });
          }

          try {
            const saved =
              await sendCloudMessage(
                outgoing,
                context.userId
              );

            if (!isCurrent(context)) {
              return;
            }

            applySentMessage(
              saved,
              context
            );

            await reloadAfterWrite(context);
          } catch (reason) {
            if (isCurrent(context)) {
              // Mesajın gerçekten
              // gönderilip gönderilmediği
              // bağlantı hatasında bilinmeyebilir.

              updatePending({
                ...pending,

                status: "failed",

                error:
                  errorMessage(reason),
              });
            }

            throw reason;
          }
        }
      );
    },
    [
      runAction,
      updatePending,
      publish,
      isCurrent,
      applySentMessage,
      reloadAfterWrite,
    ]
  );

  // ==========================================
  // 22. BAŞARISIZ MESAJI YENİDEN GÖNDER
  // ==========================================

  // Yeni UUID oluşturulmaz.
  //
  // İlk gönderimde kullanılan
  // clientMessageId aynen korunur.

  const retryMessage = useCallback(
    async (
      clientMessageId: string
    ): Promise<boolean> => {
      const pending =
        stateRef.current.pendingMessages.find(
          (message) =>
            message.clientMessageId ===
              clientMessageId &&

            message.status === "failed"
        );

      if (!pending) {
        return false;
      }

      return runAction(
        "retry",

        async (context) => {
          // Yeniden gönderimden önce güncel sunucu iznini doğrula.
          const allowed = await canSendCloudMessage(
            pending.conversationId,
            context.userId
          );

          if (!isCurrent(context)) return;

          if (!allowed) {
            await reloadAfterWrite(context);
            throw new Error("Messaging unavailable");
          }

          updatePending({
            ...pending,

            status: "sending",

            error: null,
          });

          try {
            // İlk işlem başarılı olmuşsa
            // SQL aynı mesajı döndürecektir.

            const saved =
              await sendCloudMessage(
                {
                  conversationId:
                    pending.conversationId,

                  body: pending.body,

                  clientMessageId:
                    pending.clientMessageId,
                },
                context.userId
              );

            if (!isCurrent(context)) {
              return;
            }

            applySentMessage(
              saved,
              context
            );

            await reloadAfterWrite(context);
          } catch (reason) {
            if (isCurrent(context)) {
              updatePending({
                ...pending,

                status: "failed",

                error:
                  errorMessage(reason),
              });
            }

            throw reason;
          }
        }
      );
    },
    [
      runAction,
      updatePending,
      isCurrent,
      applySentMessage,
      reloadAfterWrite,
    ]
  );

  // ==========================================
  // 23. MESAJIN KAYDEDİLİP KAYDEDİLMEDİĞİNİ
  //     KONTROL ET
  // ==========================================

  const verifyPendingMessage = useCallback(
    async (
      clientMessageId: string
    ): Promise<boolean> => {
      const pending =
        stateRef.current.pendingMessages.find(
          (message) =>
            message.clientMessageId ===
            clientMessageId
        );

      if (!pending) {
        return false;
      }

      return runAction(
        "verify",

        async (context) => {
          const saved =
            await findSentCloudMessage(
              clientMessageId,

              context.userId
            );

          if (!isCurrent(context)) {
            return;
          }

          if (!saved) {
            publish({
              notice:
                "message_not_found",
            });

            return;
          }

          if (
            saved.conversationId !==
              pending.conversationId ||

            saved.body !== pending.body
          ) {
            throw new Error(
              "Stored message does not match the pending message."
            );
          }

          applySentMessage(
            saved,
            context
          );

          await reloadAfterWrite(context);
        },

        true
      );
    },
    [
      runAction,
      isCurrent,
      publish,
      applySentMessage,
      reloadAfterWrite,
    ]
  );

  // ==========================================
  // 24. BAŞARISIZ MESAJI BELLEKTEN KALDIR
  // ==========================================

  // Bu işlem veritabanından mesaj silmez.
  //
  // Önce kullanıcının mesajın gönderim
  // durumunu kontrol etmesi önerilir.

  const discardPendingMessage = useCallback(
    (
      clientMessageId: string,
      confirmed: boolean
    ): boolean => {
      if (
        !confirmed ||
        stateRef.current.busy
      ) {
        return false;
      }

      const pending =
        stateRef.current.pendingMessages.find(
          (message) =>
            message.clientMessageId ===
              clientMessageId &&

            message.status === "failed"
        );

      if (!pending) {
        return false;
      }

      removePending(clientMessageId);

      return true;
    },
    [removePending]
  );

  // ==========================================
  // 25. MESAJLARI OKUNDU İŞARETLE
  // ==========================================

  // Bütün konuşmayı otomatik okundu
  // yapmıyoruz.
  //
  // Arayüz gerçekten görüntülediği
  // mesajların kimliklerini gönderecek.

  const markVisibleRead = useCallback(
    async (
      messageIds: string[],
      conversationId?: string
    ): Promise<boolean> => {
      const context =
        getContext();

      const current =
        stateRef.current;

      const id =
        conversationId ??
        current.selectedConversationId;

      if (
        !context ||
        !id ||

        id !== current.selectedConversationId ||

        document.visibilityState !== "visible" ||

        !document.hasFocus() ||

        readRequests.current.has(id)
      ) {
        return false;
      }

      const history =
        current.histories[id];

      if (!history?.loaded) {
        return false;
      }

      const visible = new Set(
        messageIds
      );

      const unread =
        getUnreadIncomingMessageIds(
          history.messages.filter(
            (message) =>
              visible.has(message.id)
          ),

          id,

          context.userId
        );

      if (unread.length === 0) {
        return true;
      }

      readRequests.current.add(id);

      try {
        await markCloudMessagesRead(
          id,

          unread,

          context.userId
        );

        if (!isCurrent(context)) {
          return false;
        }

        // Sunucunun oluşturduğu gerçek
        // read_at değerlerini yeniden al.

        const { data, error } =
          await supabase
            .from("messages")
            .select(
              "id,read_at"
            )
            .eq("conversation_id", id)
            .in(
              "id",
              unread.slice(0, 200)
            );

        if (error) {
          throw new Error(error.message);
        }

        if (!isCurrent(context)) {
          return false;
        }

        const latest =
          stateRef.current.histories[id];

        if (latest) {
          const readTimes = new Map(
            (data ?? []).map(
              (message) => [
                message.id,
                message.read_at,
              ]
            )
          );

          patchHistory(
            id,
            {
              messages:
                latest.messages.map(
                  (message) => ({
                    ...message,

                    readAt:
                      readTimes.get(
                        message.id
                      ) ??
                      message.readAt,
                  })
                ),
            }
          );
        }

        // Konuşma listesi ve okunmamış
        // mesaj sayacı Realtime/sync
        // aracılığıyla güncellenecek.

        return true;
      } catch (reason) {
        if (isCurrent(context)) {
          patchHistory(
            id,
            {
              error:
                errorMessage(reason),
            }
          );
        }

        return false;
      } finally {
        if (isCurrent(context)) {
          readRequests.current.delete(id);
        }
      }
    },
    [
      getContext,
      isCurrent,
      patchHistory,
    ]
  );

  // ==========================================
  // 26. KONUŞMA AYARLARI
  // ==========================================

  const updateConversationSettings =
    useCallback(
      async (
        conversationId: string,

        patch: ConversationSettingsPatch,

        confirmed = true
      ): Promise<boolean> => {
        if (!confirmed) {
          return false;
        }

        if (
          !findConversation(
            stateRef.current,
            conversationId
          )
        ) {
          return false;
        }

        return runAction(
          "settings",

          async (context) => {
            const saved =
              await setCloudConversationSettings(
                conversationId,

                patch,

                context.userId
              );

            if (!isCurrent(context)) {
              return;
            }

            publish({
              conversations:
                stateRef.current.conversations.map(
                  (conversation) =>
                    conversation.id === conversationId
                      ? {
                          ...conversation,

                          archived:
                            saved.archived,

                          muted:
                            saved.muted,
                        }
                      : conversation
                ),

              notice:
                patch.archived !== undefined
                  ? saved.archived
                    ? "conversation_archived"
                    : "conversation_restored"
                  : saved.muted
                    ? "conversation_muted"
                    : "conversation_unmuted",
            });

            await reloadAfterWrite(context);
          }
        );
      },
      [
        runAction,
        isCurrent,
        publish,
        reloadAfterWrite,
      ]
    );

  // ==========================================
  // 27. KONUŞMA ARŞİVLEME
  // ==========================================

  const archiveConversation = useCallback(
    (
      conversationId: string,
      confirmed: boolean
    ) => {
      return updateConversationSettings(
        conversationId,

        {
          archived: true,
        },

        confirmed
      );
    },
    [updateConversationSettings]
  );

  const restoreConversation = useCallback(
    (
      conversationId: string
    ) => {
      return updateConversationSettings(
        conversationId,

        {
          archived: false,
        }
      );
    },
    [updateConversationSettings]
  );

  const muteConversation = useCallback(
    (
      conversationId: string,
      muted: boolean
    ) => {
      return updateConversationSettings(
        conversationId,

        {
          muted,
        }
      );
    },
    [updateConversationSettings]
  );

  // ==========================================
  // 28. ESKİ MESAJ KAYITLARINI OKU
  // ==========================================

  const refreshLegacyEntries = useCallback(
    () => {
      publish({
        legacyEntries:
          getLegacyMessageEntries(),
      });
    },
    [publish]
  );

  const loadLegacyArchives = useCallback(
    async (): Promise<boolean> => {
      return runAction(
        "archives",

        async (context) => {
          const archives =
            await getLegacyMessageArchives(
              context.userId
            );

          if (!isCurrent(context)) {
            return;
          }

          publish({
            legacyArchives: archives,

            archivesLoaded: true,

            legacyEntries:
              getLegacyMessageEntries(),
          });
        },

        true
      );
    },
    [
      runAction,
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 29. ESKİ MESAJLARI ARŞİVLE
  // ==========================================

  // Demo mesajları hiçbir gerçek
  // kullanıcıya gönderilmez.
  //
  // Kullanıcının açık onayı alınır.
  //
  // Ham tarayıcı verisi korunur.

  const importLegacy = useCallback(
    async (
      entries: LegacyMessageEntry[],

      confirmed: boolean,

      confirmedUserId: string
    ): Promise<boolean> => {
      if (
        !confirmed ||
        entries.length === 0 ||
        stateRef.current.userId !==
          confirmedUserId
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
              "Account changed before migration."
            );
          }

          const result =
            await migrateLegacyMessages(
              entries,

              true,

              context.userId
            );

          if (!isCurrent(context)) {
            return;
          }

          const combined = new Map(
            [
              ...stateRef.current.legacyArchives,

              ...result.archives,
            ].map(
              (archive) => [
                archive.id,
                archive,
              ]
            )
          );

          publish({
            legacyArchives:
              Array.from(
                combined.values()
              ),

            legacyEntries:
              getLegacyMessageEntries(),

            notice:
              `legacy_archived:${result.processed}`,
          });

          try {
            const archives =
              await getLegacyMessageArchives(
                context.userId
              );

            if (isCurrent(context)) {
              publish({
                legacyArchives: archives,

                archivesLoaded: true,
              });
            }
          } catch (reason) {
            if (isCurrent(context)) {
              publish({
                error:
                  `Archive saved, but refresh failed: ${errorMessage(reason)}`,
              });
            }
          }
        },

        true
      );
    },
    [
      runAction,
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 30. ESKİ MESAJ ARŞİVİ DIŞA AKTARMA
  // ==========================================

  const exportArchive = useCallback(
    async (
      archiveId: string
    ): Promise<boolean> => {
      return runAction(
        "export",

        async (context) => {
          const content =
            await exportLegacyMessageArchive(
              archiveId,

              context.userId
            );

          if (!isCurrent(context)) {
            return;
          }

          downloadJson(
            content,

            `rooma-message-archive-${archiveId}.json`
          );

          publish({
            notice:
              "export_started",
          });
        },

        true
      );
    },
    [
      runAction,
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 31. KONUŞMA GEÇMİŞİNİ DIŞA AKTAR
  // ==========================================

  // Yalnızca yüklenmiş mesajlar
  // dışa aktarılır.

  const exportConversation = useCallback(
    (
      conversationId?: string
    ): boolean => {
      const current =
        stateRef.current;

      const id =
        conversationId ??
        current.selectedConversationId;

      if (
        !id ||
        !current.userId ||
        current.busy
      ) {
        return false;
      }

      const conversation =
        findConversation(
          current,
          id
        );

      const history =
        current.histories[id];

      if (
        !conversation ||
        !history?.loaded
      ) {
        return false;
      }

      try {
        const content =
          createConversationExport(
            conversation,

            history.messages,

            current.userId
          );

        downloadJson(
          content,

          `rooma-conversation-${id}.json`
        );

        publish({
          notice:
            "export_started",
        });

        return true;
      } catch (reason) {
        publish({
          error:
            errorMessage(reason),
        });

        return false;
      }
    },
    [publish]
  );

  // ==========================================
  // 32. REALTIME SENKRONİZASYONU
  // ==========================================

  useEffect(() => {
    if (
      state.mode !== "cloud" ||
      !state.userId
    ) {
      return;
    }

    let active = true;

    let fetching = false;

    let queued = false;

    let timer:
      ReturnType<typeof setTimeout> | null = null;

    async function synchronize() {
      const context =
        getContext();

      const current =
        stateRef.current;

      if (
        !active ||
        !context
      ) {
        return;
      }

      if (
        fetching ||
        current.busy ||
        current.loading
      ) {
        queued = true;
        return;
      }

      fetching = true;

      const version =
        operationVersion.current;

      try {
        const workspace =
          await getMessagingWorkspace(
            context.userId
          );

        if (
          !active ||

          !isCurrent(context) ||

          operationVersion.current !== version ||

          stateRef.current.busy ||

          stateRef.current.loading
        ) {
          queued = true;
          return;
        }

        applyWorkspace(
          workspace.conversations,

          workspace.unreadCount
        );

        const selected =
          stateRef.current.selectedConversationId;

        if (selected) {
          await loadHistory(selected);
        }
      } catch (reason) {
        if (
          active &&
          isCurrent(context) &&

          operationVersion.current === version
        ) {
          publish({
            error:
              errorMessage(reason),

            needsRefresh: true,
          });
        }
      } finally {
        fetching = false;

        if (active && queued) {
          queued = false;

          scheduleSync(800);
        }
      }
    }

    function scheduleSync(
      delay = 350
    ) {
      if (!active) return;

      if (timer !== null) {
        clearTimeout(timer);
      }

      timer = setTimeout(() => {
        timer = null;

        void synchronize();
      }, delay);
    }

    const unsubscribeRealtime =
      subscribeMessagingRealtime(
        state.userId,

        () => {
          scheduleSync();
        },

        (connection) => {
          if (!active) {
            return;
          }

          publish({
            connection,
          });

          // Bağlantı yeniden kurulursa
          // aradaki değişiklikleri yükle.

          if (
            connection === "connected"
          ) {
            scheduleSync();
          }
        }
      );

    const unsubscribeLocal =
      subscribeCloudMessages(
        () => {
          scheduleSync();
        }
      );

    function handleFocus() {
      scheduleSync(100);
    }

    function handleVisibility() {
      if (
        document.visibilityState ===
        "visible"
      ) {
        scheduleSync(100);
      }
    }

    // Kullanıcı engelleme ayarları
    // değiştiğinde konuşmaları yeniden
    // doğrulamamız gerekir.

    function handleTrustChange() {
      scheduleSync(100);
    }

    function handleDemoChange() {
      refreshLegacyEntries();
    }

    // Realtime bağlantısına ek olarak
    // düzenli bir yedek senkronizasyon
    // kullanılır.

    const interval =
      window.setInterval(() => {
        if (
          document.visibilityState ===
          "visible"
        ) {
          scheduleSync();
        }
      }, 15000);

    window.addEventListener(
      "focus",
      handleFocus
    );

    window.addEventListener(
      "online",
      handleFocus
    );

    window.addEventListener(
      "rooma:cloud-trust-change",
      handleTrustChange
    );

    window.addEventListener(
      "rooma:demo-messages-change",
      handleDemoChange
    );

    window.addEventListener(
      "storage",
      handleDemoChange
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    return () => {
      active = false;

      if (timer !== null) {
        clearTimeout(timer);
      }

      window.clearInterval(interval);

      unsubscribeRealtime();

      unsubscribeLocal();

      window.removeEventListener(
        "focus",
        handleFocus
      );

      window.removeEventListener(
        "online",
        handleFocus
      );

      window.removeEventListener(
        "rooma:cloud-trust-change",
        handleTrustChange
      );

      window.removeEventListener(
        "rooma:demo-messages-change",
        handleDemoChange
      );

      window.removeEventListener(
        "storage",
        handleDemoChange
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
    applyWorkspace,
    loadHistory,
    refreshLegacyEntries,
  ]);

  // ==========================================
  // 33. ARAMA VE FİLTRE DURUMLARI
  // ==========================================

  const [conversationSearch, setConversationSearch] =
    useState("");

  const [messageSearch, setMessageSearch] =
    useState("");

  const [filter, setFilter] =
    useState<ConversationFilter>(
      "active"
    );

  useEffect(() => {
    setConversationSearch("");

    setMessageSearch("");

    setFilter("active");
  }, [
    state.userId,
  ]);

  useEffect(() => {
    setMessageSearch("");
  }, [
    state.selectedConversationId,
  ]);

  // ==========================================
  // 34. BİLDİRİMLER
  // ==========================================

  const clearError = useCallback(
    () => {
      if (!stateRef.current.busy) {
        publish({
          error: null,
        });
      }
    },
    [publish]
  );

  const clearNotice = useCallback(
    () => {
      publish({
        notice: null,
      });
    },
    [publish]
  );

  // ==========================================
  // 35. GÖRÜNTÜLENEBİLİR VERİLER
  // ==========================================

  const authenticated =
    state.mode === "cloud" &&
    state.userId !== null;

  const conversations =
    authenticated
      ? state.conversations
      : [];

  const activeConversations =
    getActiveConversations(
      conversations
    );

  const archivedConversations =
    getArchivedConversations(
      conversations
    );

  const unreadConversations =
    getUnreadConversations(
      conversations
    );

  const selectedConversation =
    conversations.find(
      (conversation) =>
        conversation.id ===
        state.selectedConversationId
    ) ?? null;

  const selectedHistory =
    selectedConversation
      ? state.histories[
          selectedConversation.id
        ] ?? initialHistory()
      : initialHistory();

  const messages =
    selectedHistory.messages;

  const draft =
    selectedConversation
      ? state.drafts[
          selectedConversation.id
        ] ?? ""
      : "";

  const pendingMessages =
    authenticated
      ? state.pendingMessages
      : [];

  const selectedPendingMessages =
    pendingMessages.filter(
      (message) =>
        message.conversationId ===
        selectedConversation?.id
    );

  const failedMessages =
    pendingMessages.filter(
      (message) =>
        message.status === "failed"
    );

  const legacyArchives =
    authenticated
      ? state.legacyArchives
      : [];

  const unarchivedEntries =
    findUnarchivedMessageEntries(
      state.legacyEntries,

      legacyArchives
    );

  // ==========================================
  // 36. FİLTRELENMİŞ KONUŞMALAR
  // ==========================================

  const filteredBase =
    filter === "archived"
      ? archivedConversations
      : filter === "unread"
        ? unreadConversations
        : filter === "all"
          ? conversations
          : activeConversations;

  function getVisibleConversations(
    locale = "tr"
  ) {
    return searchCloudConversations(
      filteredBase,

      conversationSearch,

      locale
    );
  }

  function getVisibleMessages(
    locale = "tr"
  ) {
    return searchCloudMessages(
      messages,

      messageSearch,

      locale
    );
  }

  function getMessageGroups(
    locale = "tr"
  ) {
    return groupCloudMessagesByDay(
      getVisibleMessages(locale),

      locale
    );
  }

  // ==========================================
  // 37. İŞLEM YETKİLERİ
  // ==========================================

  const canEdit =
    authenticated &&
    !state.loading &&
    !state.busy &&
    !state.needsRefresh;

  const canSend =
    canEdit &&
    selectedConversation !== null &&
    selectedConversation.canSend;

  const canSendDraft =
    canSend &&
    isValidMessageBody(draft);

  const canLoadOlder =
    selectedConversation !== null &&

    selectedHistory.loaded &&

    selectedHistory.hasMore &&

    !selectedHistory.loading &&

    !selectedHistory.loadingOlder;

  // ==========================================
  // 38. FRONTEND API
  // ==========================================

  return {
    ...state,

    authenticated,

    ready:
      state.mode !== "loading" &&
      !state.loading,

    conversations,

    activeConversations,

    archivedConversations,

    unreadConversations,

    selectedConversation,

    selectedHistory,

    messages,

    draft,

    pendingMessages,

    selectedPendingMessages,

    failedMessages,

    legacyArchives,

    unarchivedEntries,

    migrationAvailable:
      authenticated &&
      state.archivesLoaded &&
      unarchivedEntries.length > 0,

    unreadCount:
      authenticated
        ? state.unreadCount
        : 0,

    connection: state.connection,

    canEdit,

    canSend,

    canSendDraft,

    canLoadOlder,

    maxMessageLength:
      MESSAGE_MAX_LENGTH,

    opening:
      state.action === "open",

    sending:
      state.action === "send",

    retrying:
      state.action === "retry",

    verifying:
      state.action === "verify",

    updatingSettings:
      state.action === "settings",

    migrating:
      state.action === "migration",

    loadingArchives:
      state.action === "archives",

    exporting:
      state.action === "export",

    loadingMessages:
      selectedHistory.loading,

    loadingOlderMessages:
      selectedHistory.loadingOlder,

    hasMoreMessages:
      selectedHistory.hasMore,

    messageError:
      selectedHistory.error,

    conversationSearch,

    setConversationSearch,

    messageSearch,

    setMessageSearch,

    filter,

    setFilter,

    getVisibleConversations,

    getVisibleMessages,

    getMessageGroups,

    refresh,

    selectConversation,

    closeConversation,

    openConversation,
    openRoommateConversation,

    loadHistory,

    loadOlderMessages,

    setDraft,

    clearDraft,

    sendMessage,

    retryMessage,

    verifyPendingMessage,

    discardPendingMessage,

    markVisibleRead,

    updateConversationSettings,

    archiveConversation,

    restoreConversation,

    muteConversation,

    refreshLegacyEntries,

    loadLegacyArchives,

    importLegacy,

    exportArchive,

    exportConversation,

    clearError,

    clearNotice,
  };

}
