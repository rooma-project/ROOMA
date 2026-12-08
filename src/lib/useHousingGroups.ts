
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { supabase } from "@/lib/supabase/client";

import {
  getMyHousingGroups,
  getHousingGroup,
  createHousingGroup,
  updateHousingGroup,
  setHousingGroupArchived,

  createHousingInvite,
  getHousingInvites,
  revokeHousingInvite,
  joinHousingGroup,

  updateMyGroupMembership,

  addHousingGroupRoom,
  removeHousingGroupRoom,

  setHousingGroupVote,

  sendHousingGroupNote,

  getLegacyGroupRaw,
  getLegacyGroupArchives,
  groupMigrationAvailable,
  migrateLegacyGroup,
  createGroupFromLegacyArchive,

  calculateCloudGroupBudget,

  type CloudHousingGroup,
  type CloudGroupSummary,
  type CloudGroupSettings,
  type CloudGroupInvite,
  type GroupLegacyArchive,
  type GroupRoomId,
  type GroupVoteChoice,
} from "@/lib/supabase/groups";

// ============================================
// 1. STORE VERİ MODELLERİ
// ============================================

export type HousingMode =
  | "loading"
  | "guest"
  | "cloud";

export type HousingAction =
  | "select"
  | "create"
  | "update"
  | "archive"
  | "invite"
  | "revoke"
  | "join"
  | "membership"
  | "shortlist"
  | "vote"
  | "message"
  | "import"
  | "convert"
  | null;

export type HousingGroupsState = {
  mode: HousingMode;

  userId: string | null;

  groups: CloudGroupSummary[];

  selectedGroupId: string | null;

  group: CloudHousingGroup | null;

  invites: CloudGroupInvite[];

  invitationToken: string | null;

  archives: GroupLegacyArchive[];

  migrationAvailable: boolean;

  legacyAvailable: boolean;

  skippedRooms: number[];

  loading: boolean;

  busy: boolean;

  action: HousingAction;

  error: string | null;

  notice: string | null;
};

type HousingContext = {
  generation: number;

  userId: string;
};

type HousingPatch =
  Partial<HousingGroupsState>;

// ============================================
// 2. BAŞLANGIÇ DURUMU
// ============================================

function initialState():
  HousingGroupsState {
  return {
    mode: "loading",

    userId: null,

    groups: [],

    selectedGroupId: null,

    group: null,

    invites: [],

    invitationToken: null,

    archives: [],

    migrationAvailable: false,

    legacyAvailable: false,

    skippedRooms: [],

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

  return "Housing group operation failed.";
}

// ============================================
// 3. ESKİ GRUP VERİLERİNİ KONTROL ET
// ============================================

function legacyInfo(
  userId: string | null
): Pick<
  HousingGroupsState,
  "legacyAvailable" |
  "migrationAvailable"
> {
  try {
    const available =
      Boolean(
        getLegacyGroupRaw()
      );

    return {
      legacyAvailable:
        available,

      migrationAvailable:
        Boolean(userId) &&

        available &&

        groupMigrationAvailable(
          userId!
        ),
    };
  } catch {
    // Orijinal yerel kayıt üzerinde
    // herhangi bir değişiklik yapılmaz.

    return {
      legacyAvailable: false,

      migrationAvailable: false,
    };
  }
}

// ============================================
// 4. GRUP KAYIT YÖNETİMİ
// ============================================

export function useHousingGroups() {
  const [state, setState] =
    useState<HousingGroupsState>(
      initialState
    );

  const stateRef =
    useRef<HousingGroupsState>(
      state
    );

  const mounted =
    useRef(false);

  const generation =
    useRef(0);

  const authKnown =
    useRef(false);

  const userIdRef =
    useRef<string | null>(null);

  // ==========================================
  // 5. GÜNCEL STATE YÖNETİMİ
  // ==========================================

  const publish = useCallback(
    (patch: HousingPatch) => {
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

  // Eski hesaba ait asenkron işlemler
  // yeni hesabın ekranını değiştiremez.

  const isCurrent = useCallback(
    (context: HousingContext) => {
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
    (): HousingContext | null => {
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
      };
    },

    []
  );

  // ==========================================
  // 6. SEÇİLEN GRUBU YÜKLE
  // ==========================================

  const readGroupDetails =
    useCallback(
      async (
        context: HousingContext,

        groupId: string
      ): Promise<HousingPatch> => {
        const group =
          await getHousingGroup(
            groupId,

            context.userId
          );

        if (
          !isCurrent(context)
        ) {
          return {};
        }

        // Davet kodları yalnızca
        // grup sahibine yüklenir.

        let invites:
          CloudGroupInvite[] = [];

        if (
          group.ownerId ===
            context.userId
        ) {
          invites =
            await getHousingInvites(
              group.id,

              context.userId
            );
        }

        if (
          !isCurrent(context)
        ) {
          return {};
        }

        return {
          group,

          selectedGroupId:
            group.id,

          invites,

          invitationToken: null,
        };
      },

      [isCurrent]
    );

  // ==========================================
  // 7. KULLANICININ GRUPLARINI YÜKLE
  // ==========================================

  const readAccount = useCallback(
    async (
      context: HousingContext,

      preferredGroupId?:
        string | null
    ): Promise<HousingPatch> => {
      const [
        groups,

        archives,
      ] = await Promise.all([
        getMyHousingGroups(
          context.userId
        ),

        getLegacyGroupArchives(
          context.userId
        ),
      ]);

      if (
        !isCurrent(context)
      ) {
        return {};
      }

      const selected =
        groups.find(
          (group) =>
            group.id ===
              preferredGroupId
        ) ??

        groups.find(
          (group) =>
            !group.archived
        ) ??

        groups[0];

      const base: HousingPatch = {
        groups,

        archives,

        ...legacyInfo(
          context.userId
        ),
      };

      if (!selected) {
        return {
          ...base,

          group: null,

          selectedGroupId: null,

          invites: [],

          invitationToken: null,
        };
      }

      const details =
        await readGroupDetails(
          context,

          selected.id
        );

      return {
        ...base,

        ...details,
      };
    },

    [
      isCurrent,

      readGroupDetails,
    ]
  );

  // ==========================================
  // 8. SUPABASE AUTH OTURUMU
  // ==========================================

  useEffect(() => {
    mounted.current = true;

    authKnown.current = false;

    userIdRef.current = null;

    generation.current += 1;

    publish(
      initialState()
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

      if (timer !== null) {
        clearTimeout(timer);

        timer = null;
      }

      // Önceki hesabın grupları,
      // davetleri, mesajları ve arşivleri
      // yeni hesaba aktarılmaz.

      publish({
        ...initialState(),

        mode:
          userId
            ? "cloud"
            : "guest",

        userId,

        loading:
          Boolean(userId),

        ...legacyInfo(userId),
      });

      if (!userId) {
        return;
      }

      const context:
        HousingContext = {
          generation:
            generation.current,

          userId,
        };

      // Auth callback içinde
      // doğrudan Supabase sorgusu yapma.

      timer = setTimeout(() => {
        timer = null;

        void (async () => {
          try {
            const patch =
              await readAccount(
                context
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
                  errorMessage(
                    reason
                  ),
              });
            }
          }
        })();
      }, 0);
    }

    const {
      data: {
        subscription,
      },
    } =
      supabase.auth.onAuthStateChange(
        (_event, session) => {
          activateUser(
            session?.user.id ??
              null
          );
        }
      );

    // Başka tarayıcı sekmesinde
    // yerel grup verisi değiştiğinde
    // migrasyon durumunu güncelle.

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
  // 9. ORTAK ASENKRON İŞLEM MEKANİZMASI
  // ==========================================

  const runAction = useCallback(
    async (
      action: Exclude<
        HousingAction,
        null
      >,

      operation: (
        context: HousingContext,

        previous: HousingGroupsState
      ) => Promise<HousingPatch>
    ): Promise<boolean> => {
      const previous =
        stateRef.current;

      const context =
        getContext();

      if (
        !context ||

        previous.loading ||

        previous.busy
      ) {
        return false;
      }

      // Aynı anda iki değişiklik
      // gönderilmesini engelle.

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
              errorMessage(
                reason
              ),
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
  // 10. VERİLERİ YENİDEN YÜKLE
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

            current.selectedGroupId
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
              errorMessage(
                reason
              ),
          });
        }

        return false;
      } finally {
        if (
          isCurrent(context)
        ) {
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
  // 11. GRUP SEÇİMİ
  // ==========================================

  const selectGroup = useCallback(
    async (
      groupId: string
    ): Promise<boolean> => {
      return runAction(
        "select",

        async (
          context,

          previous
        ) => {
          if (
            !previous.groups.some(
              (group) =>
                group.id ===
                  groupId
            )
          ) {
            throw new Error(
              "Group not available."
            );
          }

          return {
            ...await readGroupDetails(
              context,

              groupId
            ),

            skippedRooms: [],
          };
        }
      );
    },

    [
      readGroupDetails,

      runAction,
    ]
  );

  // ==========================================
  // 12. GRUP OLUŞTUR
  // ==========================================

  const createGroup = useCallback(
    async (
      settings: CloudGroupSettings,

      displayName: string,

      budget = 0
    ): Promise<boolean> => {
      return runAction(
        "create",

        async (context) => {
          const created =
            await createHousingGroup(
              settings,

              displayName,

              budget,

              context.userId
            );

          if (
            !isCurrent(context)
          ) {
            return {};
          }

          // Grup oluşturulduktan sonra
          // yeni grubun temel bilgisini
          // hemen state'e aktar.

          publish({
            group: created,

            selectedGroupId:
              created.id,

            invites: [],

            invitationToken: null,

            notice: "created",
          });

          return {
            ...await readAccount(
              context,

              created.id
            ),

            notice: "created",
          };
        }
      );
    },

    [
      isCurrent,

      publish,

      readAccount,

      runAction,
    ]
  );

  // ==========================================
  // 13. GRUP AYARLARINI GÜNCELLE
  // ==========================================

  const updateGroup = useCallback(
    async (
      settings: CloudGroupSettings,

      expectedUpdatedAt: string
    ): Promise<boolean> => {
      return runAction(
        "update",

        async (
          context,

          previous
        ) => {
          const group =
            previous.group;

          if (
            !group ||

            group.ownerId !==
              context.userId ||

            group.archived
          ) {
            throw new Error(
              "Group settings cannot be edited."
            );
          }

          if (
            group.updatedAt !==
              expectedUpdatedAt
          ) {
            throw new Error(
              "Group changed. Reload before saving."
            );
          }

          const updated =
            await updateHousingGroup(
              group.id,

              settings,

              expectedUpdatedAt,

              context.userId
            );

          return {
            group: updated,

            groups:
              previous.groups.map(
                (item) =>
                  item.id ===
                    updated.id

                    ? {
                        ...item,

                        name:
                          updated.name,

                        city:
                          updated.city,

                        currency:
                          updated.currency,

                        dates:
                          updated.dates,

                        capacity:
                          updated.capacity,

                        monthlyCost:
                          updated.monthlyCost,

                        updatedAt:
                          updated.updatedAt,
                      }

                    : item
              ),

            notice: "updated",
          };
        }
      );
    },

    [runAction]
  );

  // ==========================================
  // 14. GRUBU ARŞİVLE VEYA GERİ AÇ
  // ==========================================

  const archiveGroup = useCallback(
    async (
      archived: boolean,

      confirmed: boolean,

      confirmedGroupId: string
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "archive",

        async (
          context,

          previous
        ) => {
          const group =
            previous.group;

          if (
            !group ||

            group.id !==
              confirmedGroupId ||

            group.ownerId !==
              context.userId
          ) {
            throw new Error(
              "Group archive access denied."
            );
          }

          const updated =
            await setHousingGroupArchived(
              group.id,

              archived,

              confirmed,

              group.updatedAt,

              context.userId
            );

          return {
            group: updated,

            groups:
              previous.groups.map(
                (item) =>
                  item.id ===
                    updated.id

                    ? {
                        ...item,

                        archived:
                          updated.archived,

                        updatedAt:
                          updated.updatedAt,
                      }

                    : item
              ),

            invitationToken: null,

            notice:
              archived
                ? "archived"
                : "reopened",
          };
        }
      );
    },

    [runAction]
  );

  // ==========================================
  // 15. DAVET KODU OLUŞTUR
  // ==========================================

  const createInvite = useCallback(
    async (): Promise<boolean> => {
      return runAction(
        "invite",

        async (
          context,

          previous
        ) => {
          const group =
            previous.group;

          if (
            !group ||

            group.archived ||

            group.ownerId !==
              context.userId
          ) {
            throw new Error(
              "Invitation access denied."
            );
          }

          const token =
            await createHousingInvite(
              group.id,

              context.userId
            );

          if (
            !isCurrent(context)
          ) {
            return {};
          }

          // Davet oluşturulmuşsa
          // kodu hemen kullanıcıya göster.

          publish({
            invitationToken:
              token,

            notice:
              "invite_created",
          });

          try {
            const invites =
              await getHousingInvites(
                group.id,

                context.userId
              );

            return {
              invites,

              invitationToken:
                token,

              notice:
                "invite_created",
            };
          } catch (reason) {
            return {
              invitationToken:
                token,

              notice:
                "invite_created",

              error:
                errorMessage(reason),
            };
          }
        }
      );
    },

    [
      isCurrent,

      publish,

      runAction,
    ]
  );

  // ==========================================
  // 16. DAVETİ İPTAL ET
  // ==========================================

  const revokeInvite = useCallback(
    async (
      inviteId: string,

      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "revoke",

        async (
          context,

          previous
        ) => {
          const group =
            previous.group;

          if (
            !group ||

            group.ownerId !==
              context.userId
          ) {
            throw new Error(
              "Invitation access denied."
            );
          }

          const success =
            await revokeHousingInvite(
              inviteId,

              group.id,

              context.userId
            );

          if (!success) {
            throw new Error(
              "Invitation could not be revoked."
            );
          }

          const revoked =
            previous.invites.find(
              (invite) =>
                invite.id ===
                  inviteId
            );

          return {
            invites:
              await getHousingInvites(
                group.id,

                context.userId
              ),

            invitationToken:
              previous.invitationToken ===
                revoked?.token

                ? null

                : previous.invitationToken,

            notice:
              "invite_revoked",
          };
        }
      );
    },

    [runAction]
  );

  // ==========================================
  // 17. DAVETLE GRUBA KATIL
  // ==========================================

  const joinGroup = useCallback(
    async (
      token: string,

      displayName: string,

      budget = 0
    ): Promise<boolean> => {
      return runAction(
        "join",

        async (context) => {
          const joined =
            await joinHousingGroup(
              token,

              displayName,

              budget,

              context.userId
            );

          if (
            !isCurrent(context)
          ) {
            return {};
          }

          publish({
            group: joined,

            selectedGroupId:
              joined.id,

            invites: [],

            invitationToken: null,

            notice: "joined",
          });

          return {
            ...await readAccount(
              context,

              joined.id
            ),

            notice: "joined",
          };
        }
      );
    },

    [
      isCurrent,

      publish,

      readAccount,

      runAction,
    ]
  );

  // ==========================================
  // 18. KENDİ ÜYELİK BİLGİLERİNİ GÜNCELLE
  // ==========================================

  const updateMembership =
    useCallback(
      async (
        displayName: string,

        budget: number
      ): Promise<boolean> => {
        return runAction(
          "membership",

          async (
            context,

            previous
          ) => {
            const group =
              previous.group;

            if (
              !group ||

              group.archived ||

              !group.members.some(
                (member) =>
                  member.id ===
                    context.userId
              )
            ) {
              throw new Error(
                "Membership unavailable."
              );
            }

            const updated =
              await updateMyGroupMembership(
                group.id,

                displayName,

                budget,

                context.userId
              );

            return {
              group: {
                ...group,

                members:
                  group.members.map(
                    (member) =>
                      member.id ===
                        updated.id

                        ? updated

                        : member
                  ),
              },

              notice:
                "membership_updated",
            };
          }
        );
      },

      [runAction]
    );

  // ==========================================
  // 19. ORTAK İLAN LİSTESİNİ GÜNCELLE
  // ==========================================

  const setRoom = useCallback(
    async (
      roomId: GroupRoomId,

      active: boolean
    ): Promise<boolean> => {
      return runAction(
        "shortlist",

        async (
          context,

          previous
        ) => {
          const group =
            previous.group;

          if (
            !group ||

            group.archived ||

            !group.members.some(
              (member) =>
                member.id ===
                  context.userId
            )
          ) {
            throw new Error(
              "Group listing access denied."
            );
          }

          const operation =
            active

              ? addHousingGroupRoom

              : removeHousingGroupRoom;

          const success =
            await operation(
              group.id,

              roomId,

              context.userId
            );

          if (!success) {
            throw new Error(
              "Group listing could not be updated."
            );
          }

          const updated =
            await getHousingGroup(
              group.id,

              context.userId
            );

          return {
            group: updated,

            notice:
              active

                ? "room_added"

                : "room_removed",
          };
        }
      );
    },

    [runAction]
  );

  const addRoom = useCallback(
    (
      roomId: GroupRoomId
    ) =>
      setRoom(
        roomId,

        true
      ),

    [setRoom]
  );

  const removeRoom = useCallback(
    (
      roomId: GroupRoomId
    ) =>
      setRoom(
        roomId,

        false
      ),

    [setRoom]
  );

  // ==========================================
  // 20. OYLAMA SİSTEMİ
  // ==========================================

  const vote = useCallback(
    async (
      roomId: GroupRoomId,

      choice: GroupVoteChoice | null
    ): Promise<boolean> => {
      return runAction(
        "vote",

        async (
          context,

          previous
        ) => {
          const group =
            previous.group;

          if (
            !group ||

            group.archived ||

            !group.members.some(
              (member) =>
                member.id ===
                  context.userId
            )
          ) {
            throw new Error(
              "Voting access denied."
            );
          }

          if (
            !group.shortlist.some(
              (id) =>
                String(id) ===
                  String(roomId)
            )
          ) {
            throw new Error(
              "Listing is not in the active shortlist."
            );
          }

          const success =
            await setHousingGroupVote(
              group.id,

              roomId,

              choice,

              context.userId
            );

          if (!success) {
            throw new Error(
              "Vote could not be saved."
            );
          }

          return {
            group:
              await getHousingGroup(
                group.id,

                context.userId
              ),

            notice:
              choice === null

                ? "vote_removed"

                : "vote_saved",
          };
        }
      );
    },

    [runAction]
  );

  // Aynı oy tekrar seçilirse
  // kullanıcının kendi oyunu kaldır.

  const toggleVote = useCallback(
    async (
      roomId: GroupRoomId,

      choice: GroupVoteChoice
    ): Promise<boolean> => {
      const current =
        stateRef.current;

      const previousVote =
        current.group?.votes.find(
          (item) =>
            item.memberId ===
              current.userId &&

            String(item.roomId) ===
              String(roomId)
        );

      return vote(
        roomId,

        previousVote?.choice ===
          choice

          ? null

          : choice
      );
    },

    [vote]
  );

  // ==========================================
  // 21. GRUP MESAJI GÖNDER
  // ==========================================

  const sendMessage = useCallback(
    async (
      text: string
    ): Promise<boolean> => {
      if (
        !text.trim() ||

        text.trim().length > 1000
      ) {
        return false;
      }

      return runAction(
        "message",

        async (
          context,

          previous
        ) => {
          const group =
            previous.group;

          if (
            !group ||

            group.archived ||

            !group.members.some(
              (member) =>
                member.id ===
                  context.userId
            )
          ) {
            throw new Error(
              "Group messaging access denied."
            );
          }

          const message =
            await sendHousingGroupNote(
              group.id,

              text.trim(),

              context.userId
            );

          // Mesaj veritabanına kaydedildiği
          // doğrulandıktan sonra ekrana ekle.

          return {
            group: {
              ...group,

              notes: [
                ...group.notes.filter(
                  (item) =>
                    item.id !==
                      message.id
                ),

                message,
              ],
            },

            notice:
              "message_sent",
          };
        }
      );
    },

    [runAction]
  );

  // ==========================================
  // 22. ESKİ GRUP VERİLERİNİ ARŞİVLE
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
        "import",

        async (
          context,

          previous
        ) => {
          if (
            context.userId !==
              confirmedUserId ||

            !previous.migrationAvailable
          ) {
            throw new Error(
              "Confirm the import for your current account."
            );
          }

          // Eski üyeler, oylar,
          // notlar ve Backup Plan verileri
          // ham JSON olarak saklanır.

          await migrateLegacyGroup(
            true,

            context.userId
          );

          const archives =
            await getLegacyGroupArchives(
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
  // 23. ESKİ ARŞİVDEN GERÇEK GRUP OLUŞTUR
  // ==========================================

  const convertLegacy = useCallback(
    async (
      archiveId: string,

      displayName: string,

      budget: number,

      confirmed: boolean,

      confirmedUserId: string
    ): Promise<boolean> => {
      if (!confirmed) {
        return false;
      }

      return runAction(
        "convert",

        async (
          context,

          previous
        ) => {
          if (
            context.userId !==
              confirmedUserId ||

            !previous.archives.some(
              (item) =>
                item.id ===
                  archiveId
            )
          ) {
            throw new Error(
              "Legacy archive access denied."
            );
          }

          const result =
            await createGroupFromLegacyArchive(
              archiveId,

              displayName,

              budget,

              true,

              context.userId
            );

          if (
            !isCurrent(context)
          ) {
            return {};
          }

          publish({
            group:
              result.group,

            selectedGroupId:
              result.group.id,

            invites: [],

            invitationToken: null,

            skippedRooms:
              result.skippedRooms,

            notice:
              "legacy_converted",
          });

          return {
            ...await readAccount(
              context,

              result.group.id
            ),

            skippedRooms:
              result.skippedRooms,

            notice:
              "legacy_converted",
          };
        }
      );
    },

    [
      isCurrent,

      publish,

      readAccount,

      runAction,
    ]
  );

  // ==========================================
  // 24. ORİJİNAL GRUP ARŞİVİNİ DIŞA AKTAR
  // ==========================================

  const exportLegacyArchive =
    useCallback(
      (
        archiveId: string
      ): boolean => {
        const current =
          stateRef.current;

        if (
          typeof window ===
            "undefined" ||

          current.mode !== "cloud" ||

          !current.userId ||

          current.loading ||

          current.busy ||

          current.userId !==
            userIdRef.current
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
          const file = new Blob(
            [archive.rawData],

            {
              type:
                "application/json;charset=utf-8",
            }
          );

          const url =
            URL.createObjectURL(
              file
            );

          const link =
            document.createElement(
              "a"
            );

          link.href = url;

          link.download =
            `rooma-group-backup-${archive.id}.json`;

          document.body.appendChild(
            link
          );

          link.click();

          link.remove();

          setTimeout(() => {
            URL.revokeObjectURL(
              url
            );
          }, 1000);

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
  // 25. GRUP VERİLERİNİ PERİYODİK YENİLE
  // ==========================================

  // Realtime altyapısına geçene kadar
  // açık olan grup ekranını 15 saniyede
  // bir yenile.
  //
  // Kullanıcının form düzenleme işlemleri
  // sonraki arayüz dosyasında ayrı
  // taslak olarak yönetilecek.

  useEffect(() => {
    if (
      state.mode !== "cloud" ||

      !state.userId ||

      !state.selectedGroupId
    ) {
      return;
    }

    const groupId =
      state.selectedGroupId;

    let active = true;

    let fetching = false;

    async function syncGroup() {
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

        previous.selectedGroupId !==
          groupId ||

        document.visibilityState !==
          "visible"
      ) {
        return;
      }

      fetching = true;

      try {
        const group =
          await getHousingGroup(
            groupId,

            context.userId
          );

        const current =
          stateRef.current;

        // Yenileme sırasında başka işlem
        // tamamlandıysa eski sorgu sonucunu
        // yeni state üzerine yazma.

        if (
          !active ||

          !isCurrent(context) ||

          current.busy ||

          current.loading ||

          current.selectedGroupId !==
            groupId ||

          current.group !==
            previous.group
        ) {
          return;
        }

        publish({
          group,

          groups:
            current.groups.map(
              (item) =>
                item.id === group.id

                  ? {
                      ...item,

                      name:
                        group.name,

                      city:
                        group.city,

                      currency:
                        group.currency,

                      dates:
                        group.dates,

                      capacity:
                        group.capacity,

                      monthlyCost:
                        group.monthlyCost,

                      archived:
                        group.archived,

                      updatedAt:
                        group.updatedAt,
                    }

                  : item
            ),
        });
      } catch (reason) {
        if (
          active &&

          isCurrent(context) &&

          !stateRef.current.busy &&

          !stateRef.current.loading &&

          stateRef.current.selectedGroupId ===
            groupId &&

          stateRef.current.group ===
            previous.group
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
          void syncGroup();
        },

        15000
      );

    function handleFocus() {
      void syncGroup();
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
    state.mode,

    state.userId,

    state.selectedGroupId,

    getContext,

    isCurrent,

    publish,
  ]);

  // ==========================================
  // 26. BİLDİRİMLERİ TEMİZLE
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

  const clearInvitationToken =
    useCallback(
      () => {
        publish({
          invitationToken: null,
        });
      },

      [publish]
    );

  // ==========================================
  // 27. GRUP YETKİLERİNİ HESAPLA
  // ==========================================

  const isOwner =
    Boolean(
      state.group &&

      state.userId &&

      state.group.ownerId ===
        state.userId
    );

  const myMembership =
    state.group?.members.find(
      (member) =>
        member.id ===
          state.userId
    ) ?? null;

  const isMember =
    myMembership !== null;

  const canEdit =
    Boolean(
      state.group &&

      isOwner &&

      !state.group.archived &&

      !state.loading &&

      !state.busy
    );

  const canParticipate =
    Boolean(
      state.group &&

      isMember &&

      !state.group.archived &&

      !state.loading &&

      !state.busy
    );

  const budget =
    state.group

      ? calculateCloudGroupBudget(
          state.group
        )

      : null;

  // ==========================================
  // 28. FRONTEND API
  // ==========================================

  return {
    ...state,

    ready:
      state.mode !== "loading" &&

      !state.loading,

    authenticated:
      state.mode === "cloud" &&

      state.userId !== null,

    activeGroups:
      state.groups.filter(
        (group) =>
          !group.archived
      ),

    archivedGroups:
      state.groups.filter(
        (group) =>
          group.archived
      ),

    isOwner,

    isMember,

    myMembership,

    canEdit,

    canParticipate,

    budget,

    creating:
      state.action === "create",

    updating:
      state.action === "update",

    archiving:
      state.action === "archive",

    inviting:
      state.action === "invite",

    joining:
      state.action === "join",

    voting:
      state.action === "vote",

    sending:
      state.action === "message",

    migrating:
      state.action === "import",

    converting:
      state.action === "convert",

    refresh,

    selectGroup,

    createGroup,

    updateGroup,

    archiveGroup,

    createInvite,

    revokeInvite,

    joinGroup,

    updateMembership,

    addRoom,

    removeRoom,

    vote,

    toggleVote,

    sendMessage,

    importLegacy,

    convertLegacy,

    exportLegacyArchive,

    clearNotice,

    clearError,

    clearInvitationToken,
  };
}
