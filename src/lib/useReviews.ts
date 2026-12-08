
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { supabase } from "@/lib/supabase/client";

import {
  reviewCategories,
  reviewSummary,
  type ReviewKind,
  type ReviewDraft,
  type ScoreKey,
} from "@/lib/trustPlan";

import {
  subscribeCloudTrust,
} from "@/lib/supabase/trust";

import {
  getReviewWorkspace,
  getModerationCloudReviews,
  createCloudReview,
  createReviewEditorDraft,
  saveCloudReview,
  submitCloudReview,
  withdrawCloudReview,
  reopenCloudReview,
  moderateCloudReview,
  getCloudReviewHistory,
  getPublicReviewWorkspace,
  getReviewOpportunities,
  getCloudReviewCounts,
  getReviewCategoryAverages,
  prepareLegacyReviewDraft,
  exportMyCloudReview,
  subscribeCloudReviews,
  setReviewScore,
  reviewDraftChanged,
  isValidReviewEditor,
  canEditReview,
  canSubmitReview,
  canWithdrawReview,
  canReopenReview,
  canModerateReview,

  type CloudReview,
  type CloudReviewHistory,
  type ReviewWorkspace,
  type ReviewEditorDraft,
  type RentalReviewKind,
  type ReviewDecision,
  type PublicReviewWorkspace,
} from "@/lib/supabase/reviews";

// ============================================
// 1. STATE MODELLERİ
// ============================================

export type ReviewsMode =
  | "loading"
  | "guest"
  | "cloud";

export type ReviewOperation =
  | "create"
  | "save"
  | "submit"
  | "withdraw"
  | "reopen"
  | "moderate"
  | "moderation"
  | "history"
  | "export"
  | null;

export type ReviewsState = {
  mode: ReviewsMode;
  userId: string | null;

  workspace: ReviewWorkspace | null;

  moderationReviews: CloudReview[];
  moderationLoaded: boolean;
  moderationPendingOnly: boolean;

  draft: ReviewEditorDraft | null;

  history: CloudReviewHistory[];
  historyReviewId: string | null;
  historyLoaded: boolean;

  loading: boolean;
  busy: boolean;
  action: ReviewOperation;

  error: string | null;
  notice: string | null;

  needsRefresh: boolean;
};

type Options = {
  moderation?: boolean;
};

type Context = {
  generation: number;
  userId: string;
};

type Patch = Partial<ReviewsState>;

// ============================================
// 2. BAŞLANGIÇ DURUMU
// ============================================

function initialState(): ReviewsState {
  return {
    mode: "loading",
    userId: null,

    workspace: null,

    moderationReviews: [],
    moderationLoaded: false,
    moderationPendingOnly: true,

    draft: null,

    history: [],
    historyReviewId: null,
    historyLoaded: false,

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

  return "Review operation failed.";
}

function sortReviews(
  reviews: CloudReview[]
): CloudReview[] {
  return [...reviews].sort(
    (first, second) =>
      second.updatedAt.localeCompare(
        first.updatedAt
      ) ||
      first.id.localeCompare(second.id)
  );
}

function upsertReview(
  reviews: CloudReview[],
  saved: CloudReview
): CloudReview[] {
  const existing = reviews.find(
    (review) => review.id === saved.id
  );

  if (
    existing &&
    existing.revision > saved.revision
  ) {
    return reviews;
  }

  return sortReviews([
    ...reviews.filter(
      (review) => review.id !== saved.id
    ),
    saved,
  ]);
}

function findOwnReview(
  state: ReviewsState,
  reviewId: string
): CloudReview | null {
  return state.workspace?.reviews.find(
    (review) =>
      review.id === reviewId &&
      review.reviewerId === state.userId
  ) ?? null;
}

function findVisibleReview(
  state: ReviewsState,
  reviewId: string
): CloudReview | null {
  const own = findOwnReview(
    state,
    reviewId
  );

  const moderated =
    state.workspace?.isModerator &&
    !state.needsRefresh
      ? state.moderationReviews.find(
          (review) => review.id === reviewId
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
// 4. JSON DIŞA AKTARMA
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

// Kullanıcı değerlendirmeleri:
// useReviews()
//
// Moderatör yönetimi:
// useReviews({ moderation: true })

export function useReviews(
  options: Options = {}
) {
  const enableModeration =
    options.moderation === true;

  const [state, setState] =
    useState<ReviewsState>(
      initialState
    );

  const stateRef = useRef(state);

  const mounted = useRef(false);
  const authKnown = useRef(false);

  const generation = useRef(0);
  const operationVersion = useRef(0);

  const userIdRef =
    useRef<string | null>(null);

  // ==========================================
  // 6. STATE YÖNETİMİ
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
  // 7. ÖZEL MODERASYON VERİLERİNİ TEMİZLE
  // ==========================================

  const clearModeration = useCallback(
    (): Patch => {
      const workspace =
        stateRef.current.workspace;

      return {
        workspace: workspace
          ? {
              ...workspace,
              isModerator: false,
            }
          : null,

        moderationReviews: [],
        moderationLoaded: false,

        history: [],
        historyReviewId: null,
        historyLoaded: false,
      };
    },
    []
  );

  // ==========================================
  // 8. SUPABASE VERİLERİNİ OKU
  // ==========================================

  const readWorkspace = useCallback(
    async (
      context: Context,
      pendingOnly =
        stateRef.current.moderationPendingOnly
    ): Promise<Patch> => {
      const workspace =
        await getReviewWorkspace(
          context.userId
        );

      if (!isCurrent(context)) {
        return {};
      }

      const shouldModerate =
        enableModeration &&
        workspace.isModerator;

      const moderationReviews =
        shouldModerate
          ? await getModerationCloudReviews(
              context.userId,
              pendingOnly
            )
          : [];

      if (!isCurrent(context)) {
        return {};
      }

      return {
        workspace,

        moderationReviews,

        moderationLoaded:
          shouldModerate,

        moderationPendingOnly:
          pendingOnly,

        needsRefresh: false,

        ...(!workspace.isModerator
          ? {
              history: [],
              historyReviewId: null,
              historyLoaded: false,
            }
          : {}),
      };
    },
    [
      enableModeration,
      isCurrent,
    ]
  );

  // ==========================================
  // 9. OTURUM YÖNETİMİ
  // ==========================================

  useEffect(() => {
    mounted.current = true;
    authKnown.current = false;
    userIdRef.current = null;

    generation.current += 1;
    operationVersion.current += 1;

    publish(initialState());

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

      // Önceki hesabın özel değerlendirmeleri
      // ve moderasyon kayıtları temizlenir.

      publish({
        ...initialState(),

        mode: userId
          ? "cloud"
          : "guest",

        userId,

        loading:
          Boolean(userId),
      });

      if (!userId) return;

      const context: Context = {
        generation: generation.current,
        userId,
      };

      // Auth callback içerisinde
      // doğrudan Supabase sorgusu başlatma.

      timer = setTimeout(() => {
        timer = null;

        void (async () => {
          try {
            const patch =
              await readWorkspace(context);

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
                ...clearModeration(),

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
    publish,
    isCurrent,
    readWorkspace,
    clearModeration,
  ]);

  // ==========================================
  // 10. ORTAK İŞLEM YÖNETİMİ
  // ==========================================

  const runAction = useCallback(
    async (
      action: Exclude<ReviewOperation, null>,

      operation: (
        context: Context,
        previous: ReviewsState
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
            "Reload current reviews before making changes.",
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
            ...clearModeration(),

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
      clearModeration,
    ]
  );

  // ==========================================
  // 11. MANUEL VERİ YENİLEME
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

        moderationReviews: [],
        moderationLoaded: false,

        history: [],
        historyReviewId: null,
        historyLoaded: false,
      });

      try {
        const patch =
          await readWorkspace(context);

        if (!isCurrent(context)) {
          return false;
        }

        publish({
          ...patch,

          needsRefresh: false,

          notice: "refreshed",
        });

        return true;
      } catch (reason) {
        if (isCurrent(context)) {
          publish({
            ...clearModeration(),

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
      clearModeration,
    ]
  );

  // ==========================================
  // 12. KAYIT SONRASI VERİ GÜNCELLEME
  // ==========================================

  const reloadAfterWrite = useCallback(
    async (
      context: Context,
      saved: CloudReview,
      notice: string,
      extra: Patch = {}
    ): Promise<Patch> => {
      if (!isCurrent(context)) {
        return {};
      }

      const previous =
        stateRef.current;

      const workspace =
        previous.workspace;

      const updatedWorkspace =
        workspace &&
        saved.reviewerId === context.userId
          ? {
              ...workspace,

              reviews: upsertReview(
                workspace.reviews,
                saved
              ),
            }
          : workspace;

      let moderationReviews =
        previous.moderationReviews;

      if (
        enableModeration &&
        workspace?.isModerator
      ) {
        moderationReviews =
          upsertReview(
            moderationReviews,
            saved
          );

        moderationReviews =
          moderationReviews.filter(
            (review) =>
              previous.moderationPendingOnly
                ? review.status === "pending"
                : review.status !== "draft"
          );
      }

      // Başarılı RPC sonucu hemen gösterilir.
      // Sonraki veri yükleme başarısız olursa
      // aynı işlem otomatik tekrar gönderilmez.

      publish({
        workspace: updatedWorkspace,
        moderationReviews,

        history: [],
        historyReviewId: null,
        historyLoaded: false,

        notice,
        needsRefresh: true,

        ...extra,
      });

      try {
        const patch =
          await readWorkspace(context);

        if (!isCurrent(context)) {
          return {};
        }

        return {
          ...extra,
          ...patch,
          notice,
        };
      } catch (reason) {
        if (!isCurrent(context)) {
          return {};
        }

        return {
          ...extra,
          ...clearModeration(),

          notice,

          error:
            `Saved, but refresh failed: ${errorMessage(reason)}`,

          needsRefresh: true,
        };
      }
    },
    [
      enableModeration,
      isCurrent,
      publish,
      readWorkspace,
      clearModeration,
    ]
  );

  // ==========================================
  // 13. DEĞERLENDİRME TASLAĞINI AÇ
  // ==========================================

  const beginEdit = useCallback(
    (
      reviewId: string,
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

      const review =
        findOwnReview(
          current,
          reviewId
        );

      if (
        !review ||
        !canEditReview(
          review,
          current.userId
        )
      ) {
        return false;
      }

      if (current.draft) {
        if (
          current.draft.reviewId ===
            reviewId &&
          !replaceExistingDraft
        ) {
          return true;
        }

        if (!replaceExistingDraft) {
          return false;
        }
      }

      publish({
        draft:
          createReviewEditorDraft(
            review
          ),

        notice: null,
      });

      return true;
    },
    [publish]
  );

  // ==========================================
  // 14. GERÇEK DEĞERLENDİRME OLUŞTUR
  // ==========================================

  const createReview = useCallback(
    async (
      rentalRequestId: string,
      kind: RentalReviewKind,
      confirmed: boolean,
      replaceExistingDraft = false
    ): Promise<boolean> => {
      if (!confirmed) return false;

      return runAction(
        "create",

        async (context, previous) => {
          if (
            previous.draft &&
            !replaceExistingDraft
          ) {
            throw new Error(
              "An existing review draft is open."
            );
          }

          const eligible =
            previous.workspace?.eligibleRentals.some(
              (rental) =>
                rental.rentalRequestId ===
                rentalRequestId
            );

          if (!eligible) {
            throw new Error(
              "Accommodation is not eligible for review."
            );
          }

          const saved =
            await createCloudReview(
              rentalRequestId,
              kind,
              true,
              context.userId
            );

          const draft =
            canEditReview(
              saved,
              context.userId
            )
              ? createReviewEditorDraft(
                  saved
                )
              : null;

          return reloadAfterWrite(
            context,
            saved,
            "review_created",
            { draft }
          );
        }
      );
    },
    [
      runAction,
      reloadAfterWrite,
    ]
  );

  // ==========================================
  // 15. TEK KRİTERE YILDIZ PUANI VER
  // ==========================================

  const setScore = useCallback(
    (
      category: ScoreKey,
      value: number
    ): boolean => {
      const current =
        stateRef.current;

      const draft =
        current.draft;

      if (
        !draft ||
        !current.userId ||
        current.busy ||
        current.loading ||
        current.needsRefresh
      ) {
        return false;
      }

      const review =
        findOwnReview(
          current,
          draft.reviewId
        );

      if (
        !review ||
        review.revision !== draft.revision ||
        !canEditReview(
          review,
          current.userId
        )
      ) {
        return false;
      }

      try {
        const scores =
          setReviewScore(
            draft.scores,
            review.kind,
            category,
            value
          );

        publish({
          draft: {
            ...draft,
            scores,
          },
        });

        return true;
      } catch {
        return false;
      }
    },
    [publish]
  );

  // Aynı yıldız tekrar seçilirse
  // o kategori değerlendirilmemiş olur.

  const toggleScore = useCallback(
    (
      category: ScoreKey,
      value: number
    ): boolean => {
      const draft =
        stateRef.current.draft;

      if (!draft) return false;

      return setScore(
        category,

        draft.scores[category] === value
          ? 0
          : value
      );
    },
    [setScore]
  );

  // ==========================================
  // 16. DEĞERLENDİRME YORUMUNU DÜZENLE
  // ==========================================

  const setComment = useCallback(
    (comment: string): boolean => {
      const current =
        stateRef.current;

      const draft =
        current.draft;

      if (
        !draft ||
        !current.userId ||
        current.busy ||
        current.loading ||
        current.needsRefresh ||
        Array.from(comment).length > 1500
      ) {
        return false;
      }

      const review =
        findOwnReview(
          current,
          draft.reviewId
        );

      if (
        !review ||
        review.revision !== draft.revision ||
        !canEditReview(
          review,
          current.userId
        )
      ) {
        return false;
      }

      publish({
        draft: {
          ...draft,
          comment,
        },
      });

      return true;
    },
    [publish]
  );

  // ==========================================
  // 17. ESKİ YEREL TASLAĞI KULLAN
  // ==========================================

  // Arayüz eski taslağın gerçek ilanla
  // ilişkisini kullanıcıya doğrulatmalıdır.
  //
  // Bu fonksiyon localStorage verisini
  // değiştirmez ve Supabase'e göndermez.

  const applyLegacyDraft = useCallback(
    (
      legacy: ReviewDraft,
      legacyKind: ReviewKind,
      confirmed: boolean
    ): boolean => {
      const current =
        stateRef.current;

      const draft =
        current.draft;

      if (
        !confirmed ||
        !draft ||
        !current.userId ||
        current.loading ||
        current.busy ||
        current.needsRefresh
      ) {
        return false;
      }

      const review =
        findOwnReview(
          current,
          draft.reviewId
        );

      if (
        !review ||
        review.revision !== draft.revision ||
        !canEditReview(
          review,
          current.userId
        )
      ) {
        return false;
      }

      try {
        const prepared =
          prepareLegacyReviewDraft(
            review,
            legacy,
            legacyKind,
            true
          );

        publish({
          draft: prepared,

          notice:
            "legacy_draft_prepared",
        });

        return true;
      } catch (reason) {
        publish({
          error: errorMessage(reason),
        });

        return false;
      }
    },
    [publish]
  );

  // ==========================================
  // 18. TASLAĞI KAPAT
  // ==========================================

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
        draft: null,
        notice: null,
      });

      return true;
    },
    [publish]
  );

  // ==========================================
  // 19. TASLAĞI GÜNCEL SÜRÜMDEN AÇ
  // ==========================================

  const resetDraft = useCallback(
    (confirmed: boolean): boolean => {
      const draft =
        stateRef.current.draft;

      if (!confirmed || !draft) {
        return false;
      }

      return beginEdit(
        draft.reviewId,
        true
      );
    },
    [beginEdit]
  );

  // ==========================================
  // 20. DEĞERLENDİRME TASLAĞINI KAYDET
  // ==========================================

  const saveDraft = useCallback(
    async (): Promise<boolean> => {
      return runAction(
        "save",

        async (context, previous) => {
          const draft =
            previous.draft;

          if (!draft) {
            throw new Error(
              "Review draft unavailable."
            );
          }

          const current =
            findOwnReview(
              previous,
              draft.reviewId
            );

          if (
            !current ||
            current.revision !== draft.revision ||
            !canEditReview(
              current,
              context.userId
            )
          ) {
            throw new Error(
              "Review changed. Reload required."
            );
          }

          if (
            !isValidReviewEditor(
              draft,
              current.kind
            )
          ) {
            throw new Error(
              "Invalid review draft."
            );
          }

          const saved =
            await saveCloudReview(
              draft,
              context.userId
            );

          return reloadAfterWrite(
            context,
            saved,
            "review_saved",

            {
              draft:
                createReviewEditorDraft(
                  saved
                ),
            }
          );
        }
      );
    },
    [
      runAction,
      reloadAfterWrite,
    ]
  );

  // ==========================================
  // 21. DEĞERLENDİRMEYİ MODERASYONA GÖNDER
  // ==========================================

  // Henüz kaydedilmemiş değişiklikler
  // varsa kullanıcı önce taslağı kaydetmelidir.

  const submitReview = useCallback(
    async (
      reviewId: string,
      revision: number,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) return false;

      return runAction(
        "submit",

        async (context, previous) => {
          const review =
            findOwnReview(
              previous,
              reviewId
            );

          if (
            !review ||
            review.revision !== revision ||
            !canSubmitReview(
              review,
              context.userId
            )
          ) {
            throw new Error(
              "Review submission unavailable."
            );
          }

          if (
            previous.draft?.reviewId ===
              reviewId &&
            reviewDraftChanged(
              review,
              previous.draft
            )
          ) {
            throw new Error(
              "Save current review changes before submitting."
            );
          }

          const saved =
            await submitCloudReview(
              reviewId,
              revision,
              true,
              context.userId
            );

          return reloadAfterWrite(
            context,
            saved,
            "review_submitted",

            {
              draft:
                previous.draft?.reviewId ===
                  reviewId
                  ? null
                  : previous.draft,
            }
          );
        }
      );
    },
    [
      runAction,
      reloadAfterWrite,
    ]
  );

  // ==========================================
  // 22. KAYDET VE MODERASYONA GÖNDER
  // ==========================================

  // Bu işlem iki ayrı RPC kullanır.
  //
  // İlk kayıt başarılı fakat gönderim
  // başarısız olursa kayıtlı taslak korunur.

  const saveAndSubmitDraft = useCallback(
    async (
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) return false;

      return runAction(
        "submit",

        async (context, previous) => {
          const draft =
            previous.draft;

          if (!draft) {
            throw new Error(
              "Review draft unavailable."
            );
          }

          const current =
            findOwnReview(
              previous,
              draft.reviewId
            );

          if (
            !current ||
            current.revision !== draft.revision ||
            !canEditReview(
              current,
              context.userId
            ) ||
            !isValidReviewEditor(
              draft,
              current.kind,
              true
            )
          ) {
            throw new Error(
              "Complete the review before submission."
            );
          }

          const saved =
            await saveCloudReview(
              draft,
              context.userId
            );

          if (!isCurrent(context)) {
            return {};
          }

          const workspace =
            stateRef.current.workspace;

          publish({
            workspace: workspace
              ? {
                  ...workspace,

                  reviews: upsertReview(
                    workspace.reviews,
                    saved
                  ),
                }
              : null,

            draft:
              createReviewEditorDraft(
                saved
              ),

            notice: "review_saved",
          });

          const submitted =
            await submitCloudReview(
              saved.id,
              saved.revision,
              true,
              context.userId
            );

          return reloadAfterWrite(
            context,
            submitted,
            "review_submitted",

            {
              draft: null,
            }
          );
        }
      );
    },
    [
      runAction,
      reloadAfterWrite,
      isCurrent,
      publish,
    ]
  );

  // ==========================================
  // 23. DEĞERLENDİRMEYİ GERİ ÇEK
  // ==========================================

  const withdrawReview = useCallback(
    async (
      reviewId: string,
      revision: number,
      confirmed: boolean
    ): Promise<boolean> => {
      if (!confirmed) return false;

      return runAction(
        "withdraw",

        async (context, previous) => {
          const review =
            findOwnReview(
              previous,
              reviewId
            );

          if (
            !review ||
            review.revision !== revision ||
            !canWithdrawReview(
              review,
              context.userId
            )
          ) {
            throw new Error(
              "Review withdrawal unavailable."
            );
          }

          if (
            previous.draft?.reviewId ===
              reviewId &&
            reviewDraftChanged(
              review,
              previous.draft
            )
          ) {
            throw new Error(
              "Save or discard unsaved changes first."
            );
          }

          const saved =
            await withdrawCloudReview(
              reviewId,
              revision,
              true,
              context.userId
            );

          return reloadAfterWrite(
            context,
            saved,
            "review_withdrawn",

            {
              draft:
                previous.draft?.reviewId ===
                  reviewId
                  ? null
                  : previous.draft,
            }
          );
        }
      );
    },
    [
      runAction,
      reloadAfterWrite,
    ]
  );

  // ==========================================
  // 24. DEĞERLENDİRMEYİ YENİDEN AÇ
  // ==========================================

  const reopenReview = useCallback(
    async (
      reviewId: string,
      revision: number,
      confirmed: boolean,
      replaceExistingDraft = false
    ): Promise<boolean> => {
      if (!confirmed) return false;

      return runAction(
        "reopen",

        async (context, previous) => {
          if (
            previous.draft &&
            !replaceExistingDraft
          ) {
            throw new Error(
              "An existing review draft is open."
            );
          }

          const review =
            findOwnReview(
              previous,
              reviewId
            );

          if (
            !review ||
            review.revision !== revision ||
            !canReopenReview(
              review,
              context.userId
            )
          ) {
            throw new Error(
              "Review cannot be reopened."
            );
          }

          const saved =
            await reopenCloudReview(
              reviewId,
              revision,
              true,
              context.userId
            );

          return reloadAfterWrite(
            context,
            saved,
            "review_reopened",

            {
              draft:
                createReviewEditorDraft(
                  saved
                ),
            }
          );
        }
      );
    },
    [
      runAction,
      reloadAfterWrite,
    ]
  );

  // ==========================================
  // 25. MODERASYON KAYITLARINI YÜKLE
  // ==========================================

  const loadModeration = useCallback(
    async (
      pendingOnly = true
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

          const reviews =
            await getModerationCloudReviews(
              context.userId,
              pendingOnly
            );

          return {
            moderationReviews: reviews,

            moderationLoaded: true,

            moderationPendingOnly:
              pendingOnly,

            history: [],
            historyReviewId: null,
            historyLoaded: false,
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
  // 26. MODERATÖR DEĞERLENDİRME KARARI
  // ==========================================

  const moderateReview = useCallback(
    async (
      reviewId: string,
      decision: ReviewDecision,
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
        "moderate",

        async (context, previous) => {
          const review =
            findVisibleReview(
              previous,
              reviewId
            );

          if (
            !review ||
            review.revision !== revision ||
            !canModerateReview(
              review,
              decision,
              context.userId,
              previous.workspace?.isModerator === true
            )
          ) {
            throw new Error(
              "Invalid moderation action."
            );
          }

          const note =
            moderatorNote.trim();

          if (
            !note ||
            Array.from(note).length > 1000
          ) {
            throw new Error(
              "A valid moderation explanation is required."
            );
          }

          const saved =
            await moderateCloudReview(
              reviewId,
              decision,
              note,
              revision,
              true,
              context.userId
            );

          return reloadAfterWrite(
            context,
            saved,

            saved.status === "published"
              ? "review_published"
              : "review_rejected"
          );
        }
      );
    },
    [
      enableModeration,
      runAction,
      reloadAfterWrite,
    ]
  );

  // ==========================================
  // 27. DEĞERLENDİRMEYİ YAYINLA
  // ==========================================

  const publishReview = useCallback(
    (
      reviewId: string,
      moderatorNote: string,
      revision: number,
      confirmed: boolean
    ) => {
      return moderateReview(
        reviewId,
        "published",
        moderatorNote,
        revision,
        confirmed
      );
    },
    [moderateReview]
  );

  // ==========================================
  // 28. YORUMU REDDET VEYA YAYINDAN KALDIR
  // ==========================================

  const rejectReview = useCallback(
    (
      reviewId: string,
      moderatorNote: string,
      revision: number,
      confirmed: boolean
    ) => {
      return moderateReview(
        reviewId,
        "rejected",
        moderatorNote,
        revision,
        confirmed
      );
    },
    [moderateReview]
  );

  // ==========================================
  // 29. DEĞERLENDİRME GEÇMİŞİ
  // ==========================================

  const loadHistory = useCallback(
    async (
      reviewId: string
    ): Promise<boolean> => {
      return runAction(
        "history",

        async (context, previous) => {
          const review =
            findVisibleReview(
              previous,
              reviewId
            );

          if (!review) {
            throw new Error(
              "Review history unavailable."
            );
          }

          const history =
            await getCloudReviewHistory(
              reviewId,
              context.userId
            );

          return {
            history,
            historyReviewId: reviewId,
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
        historyReviewId: null,
        historyLoaded: false,
      });
    },
    [publish]
  );

  // ==========================================
  // 30. KENDİ DEĞERLENDİRMENİ DIŞA AKTAR
  // ==========================================

  const exportReview = useCallback(
    async (
      reviewId: string
    ): Promise<boolean> => {
      return runAction(
        "export",

        async (context, previous) => {
          const review =
            findOwnReview(
              previous,
              reviewId
            );

          if (!review) {
            throw new Error(
              "Review export access denied."
            );
          }

          const content =
            await exportMyCloudReview(
              reviewId,
              context.userId
            );

          if (!isCurrent(context)) {
            return {};
          }

          downloadJson(
            content,
            `rooma-review-${reviewId}.json`
          );

          return {
            notice: "export_started",
          };
        },

        false
      );
    },
    [
      runAction,
      isCurrent,
    ]
  );

  // ==========================================
  // 31. OTOMATİK SUPABASE SENKRONİZASYONU
  // ==========================================

  // Açık sayfada 20 saniyede bir
  // değerlendirme kayıtları güncellenir.
  //
  // Form taslağı değiştirilmez.
  //
  // Başka cihazda kayıt değişmişse
  // revision uyuşmazlığı gösterilir.

  useEffect(() => {
    if (
      state.mode !== "cloud" ||
      !state.userId
    ) {
      return;
    }

    let active = true;
    let fetching = false;

    async function syncReviews() {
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
            context
          );

        const current =
          stateRef.current;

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
          JSON.stringify(
            patch.workspace
          ) !== JSON.stringify(
            previous.workspace
          ) ||

          JSON.stringify(
            patch.moderationReviews
          ) !== JSON.stringify(
            previous.moderationReviews
          );

        publish({
          ...patch,

          ...(changed
            ? {
                history: [],
                historyReviewId: null,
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
          operationVersion.current === version
        ) {
          publish({
            ...clearModeration(),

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
      void syncReviews();
    }

    function handleVisibility() {
      if (
        document.visibilityState ===
        "visible"
      ) {
        void syncReviews();
      }
    }

    const interval =
      window.setInterval(
        handleFocus,
        20000
      );

    const unsubscribeReviews =
      subscribeCloudReviews(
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

      window.clearInterval(interval);

      unsubscribeReviews();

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
    clearModeration,
  ]);

  // ==========================================
  // 32. BİLDİRİM YÖNETİMİ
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
  // 33. GÖRÜNTÜLENEBİLİR VERİLER
  // ==========================================

  const workspace =
    state.workspace;

  const authenticated =
    state.mode === "cloud" &&
    state.userId !== null;

  const reviews =
    authenticated
      ? workspace?.reviews ?? []
      : [];

  const eligibleRentals =
    authenticated
      ? workspace?.eligibleRentals ?? []
      : [];

  const isModerator =
    authenticated &&
    workspace?.isModerator === true &&
    !state.needsRefresh;

  const moderationReviews =
    isModerator &&
    enableModeration
      ? state.moderationReviews
      : [];

  const opportunities =
    workspace && authenticated
      ? getReviewOpportunities(
          workspace
        )
      : [];

  const draft =
    authenticated
      ? state.draft
      : null;

  const selectedReview =
    draft
      ? reviews.find(
          (review) =>
            review.id === draft.reviewId
        ) ?? null
      : null;

  // ==========================================
  // 34. TASLAK UYUŞMAZLIĞI KONTROLÜ
  // ==========================================

  const draftConflict = Boolean(
    draft &&
    (
      !selectedReview ||

      draft.revision !==
        selectedReview.revision ||

      !state.userId ||

      !canEditReview(
        selectedReview,
        state.userId
      )
    )
  );

  const draftDirty = Boolean(
    draft &&
    selectedReview &&
    reviewDraftChanged(
      selectedReview,
      draft
    )
  );

  const canEdit =
    authenticated &&
    !state.loading &&
    !state.busy &&
    !state.needsRefresh;

  const canModerate =
    canEdit &&
    isModerator &&
    enableModeration;

  const draftValid = Boolean(
    draft &&
    selectedReview &&
    canEdit &&
    !draftConflict &&
    isValidReviewEditor(
      draft,
      selectedReview.kind
    )
  );

  const draftCanSubmit = Boolean(
    draft &&
    selectedReview &&
    draftValid &&
    selectedReview.rentalRequestId &&
    eligibleRentals.some(
      (rental) =>
        rental.rentalRequestId ===
        selectedReview.rentalRequestId
    ) &&
    (
      selectedReview.kind === "room" ||
      selectedReview.kind === "host"
    ) &&
    isValidReviewEditor(
      draft,
      selectedReview.kind,
      true
    )
  );

  const draftSummary =
    draft && selectedReview
      ? reviewSummary(
          draft.scores,
          selectedReview.kind
        )
      : {
          count: 0,
          average: null,
        };

  const draftCategories =
    selectedReview
      ? reviewCategories[
          selectedReview.kind
        ]
      : [];

  // ==========================================
  // 35. DEĞERLENDİRME FİLTRELERİ
  // ==========================================

  const draftReviews =
    reviews.filter(
      (review) =>
        review.status === "draft"
    );

  const pendingReviews =
    reviews.filter(
      (review) =>
        review.status === "pending"
    );

  const publishedReviews =
    reviews.filter(
      (review) =>
        review.status === "published"
    );

  const rejectedReviews =
    reviews.filter(
      (review) =>
        review.status === "rejected"
    );

  const withdrawnReviews =
    reviews.filter(
      (review) =>
        review.status === "withdrawn"
    );

  // ==========================================
  // 36. ARAYÜZ YETKİ FONKSİYONLARI
  // ==========================================

  function canCreate(
    rentalRequestId: string,
    kind: RentalReviewKind
  ): boolean {
    return Boolean(
      canEdit &&

      eligibleRentals.some(
        (rental) =>
          rental.rentalRequestId ===
          rentalRequestId
      ) &&

      !reviews.some(
        (review) =>
          review.rentalRequestId ===
            rentalRequestId &&
          review.kind === kind
      )
    );
  }

  function canEditItem(
    review: CloudReview
  ): boolean {
    return Boolean(
      canEdit &&
      state.userId &&
      canEditReview(
        review,
        state.userId
      )
    );
  }

  function canSubmitItem(
    review: CloudReview
  ): boolean {
    if (
      !canEdit ||
      !state.userId ||
      !canSubmitReview(
        review,
        state.userId
      )
    ) {
      return false;
    }

    if (
      draft?.reviewId === review.id &&
      reviewDraftChanged(
        review,
        draft
      )
    ) {
      return false;
    }

    return eligibleRentals.some(
      (rental) =>
        rental.rentalRequestId ===
        review.rentalRequestId
    );
  }

  function canWithdrawItem(
    review: CloudReview
  ): boolean {
    return Boolean(
      canEdit &&
      state.userId &&
      canWithdrawReview(
        review,
        state.userId
      )
    );
  }

  function canReopenItem(
    review: CloudReview
  ): boolean {
    return Boolean(
      canEdit &&
      state.userId &&
      canReopenReview(
        review,
        state.userId
      ) &&
      eligibleRentals.some(
        (rental) =>
          rental.rentalRequestId ===
          review.rentalRequestId
      )
    );
  }

  function canModerateItem(
    review: CloudReview,
    decision: ReviewDecision
  ): boolean {
    return Boolean(
      canModerate &&
      state.userId &&
      canModerateReview(
        review,
        decision,
        state.userId,
        true
      )
    );
  }

  function reviewFor(
    rentalRequestId: string,
    kind: RentalReviewKind
  ): CloudReview | null {
    return reviews.find(
      (review) =>
        review.rentalRequestId ===
          rentalRequestId &&
        review.kind === kind
    ) ?? null;
  }

  // ==========================================
  // 37. FRONTEND API
  // ==========================================

  return {
    ...state,

    workspace,

    reviews,

    eligibleRentals,

    opportunities,

    draftReviews,
    pendingReviews,
    publishedReviews,
    rejectedReviews,
    withdrawnReviews,

    moderationReviews,

    moderationLoaded:
      isModerator &&
      state.moderationLoaded,

    draft,
    selectedReview,

    draftConflict,
    draftDirty,
    draftValid,
    draftCanSubmit,

    draftSummary,
    draftCategories,

    ready:
      state.mode !== "loading" &&
      !state.loading,

    authenticated,

    isModerator,

    canEdit,
    canModerate,

    counts:
      getCloudReviewCounts(reviews),

    moderationCounts:
      getCloudReviewCounts(
        moderationReviews
      ),

    creating:
      state.action === "create",

    saving:
      state.action === "save",

    submitting:
      state.action === "submit",

    withdrawing:
      state.action === "withdraw",

    reopening:
      state.action === "reopen",

    moderating:
      state.action === "moderate",

    loadingModeration:
      state.action === "moderation",

    loadingHistory:
      state.action === "history",

    exporting:
      state.action === "export",

    refresh,

    createReview,

    beginEdit,

    setScore,
    toggleScore,
    setComment,

    applyLegacyDraft,

    discardDraft,
    resetDraft,

    saveDraft,
    submitReview,
    saveAndSubmitDraft,

    withdrawReview,
    reopenReview,

    loadModeration,
    moderateReview,
    publishReview,
    rejectReview,

    loadHistory,
    clearHistory,

    exportReview,

    reviewFor,

    canCreate,
    canEditItem,
    canSubmitItem,
    canWithdrawItem,
    canReopenItem,
    canModerateItem,

    clearNotice,
    clearError,
  };
}

// ============================================
// 38. HERKESE AÇIK DEĞERLENDİRME HOOK'U
// ============================================

// Kullanım:
//
// usePublicReviews("room", roomId)
//
// usePublicReviews("host", hostId)
//
// Giriş yapmayan kullanıcılar da
// moderatör onaylı yorumları görebilir.

type PublicReviewsState = {
  kind: RentalReviewKind;
  targetId: string | null;

  workspace:
    PublicReviewWorkspace | null;

  loading: boolean;
  error: string | null;
};

export function usePublicReviews(
  kind: RentalReviewKind,
  targetId: string | null
) {
  const [state, setState] =
    useState<PublicReviewsState>({
      kind,
      targetId,

      workspace: null,

      loading:
        Boolean(targetId),

      error: null,
    });

  const generation =
    useRef(0);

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

  // ==========================================
  // 39. HERKESE AÇIK VERİLERİ YÜKLE
  // ==========================================

  useEffect(() => {
    let active = true;

    let fetching = false;
    let queued = false;

    let authVersion = 0;

    let authUserId:
      string | null | undefined;

    let authTimer:
      ReturnType<typeof setTimeout> | null = null;

    const currentGeneration =
      ++generation.current;

    const id = targetId;

    setState({
      kind,
      targetId: id,

      workspace: null,

      loading:
        Boolean(id),

      error: null,
    });

    if (!id) {
      return () => {
        active = false;
      };
    }

    function isCurrent(
      version: number
    ): boolean {
      return (
        active &&
        generation.current ===
          currentGeneration &&
        authVersion === version
      );
    }

    async function load(
      clearExisting = false
    ): Promise<void> {
      if (!active || !id) {
        return;
      }

      if (clearExisting) {
        setState({
          kind,
          targetId: id,

          workspace: null,
          loading: true,
          error: null,
        });
      }

      if (fetching) {
        queued = true;
        return;
      }

      const version =
        authVersion;

      fetching = true;

      try {
        const workspace =
          await getPublicReviewWorkspace(
            kind,
            id
          );

        if (!isCurrent(version)) {
          return;
        }

        setState({
          kind,
          targetId: id,

          workspace,

          loading: false,
          error: null,
        });
      } catch (reason) {
        if (isCurrent(version)) {
          setState({
            kind,
            targetId: id,

            workspace: null,

            loading: false,

            error:
              errorMessage(reason),
          });
        }
      } finally {
        fetching = false;

        if (active && queued) {
          queued = false;

          void load();
        }
      }
    }

    // ========================================
    // 40. OTURUM DEĞİŞİKLİĞİNİ İZLE
    // ========================================

    // Engellenen kullanıcı filtreleri
    // hesaba göre değişebilir.
    //
    // Önceki hesabın aldığı yorumlar
    // yeni hesapta kullanılmaz.

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;

        const nextUserId =
          session?.user.id ?? null;

        if (
          authUserId === nextUserId
        ) {
          return;
        }

        authUserId = nextUserId;
        authVersion += 1;

        setState({
          kind,
          targetId: id,

          workspace: null,
          loading: true,
          error: null,
        });

        if (authTimer !== null) {
          clearTimeout(authTimer);
        }

        authTimer = setTimeout(() => {
          authTimer = null;

          void load(true);
        }, 0);
      }
    );

    // ========================================
    // 41. YAYINLAMA VE ENGELLEME SENKRONİZASYONU
    // ========================================

    function handleFocus() {
      if (authUserId === undefined) {
        return;
      }

      void load();
    }

    function handleTrustChange() {
      if (
        !active ||
        authUserId === undefined
      ) {
        return;
      }

      // Kullanıcı engelleme durumları
      // değiştiğinde önceki public
      // yorum sorgusunu geçersiz kıl.

      authVersion += 1;

      void load(true);
    }

    function handleVisibility() {
      if (
        document.visibilityState ===
        "visible"
      ) {
        handleFocus();
      }
    }

    const interval =
      window.setInterval(() => {
        if (
          document.visibilityState ===
          "visible"
        ) {
          handleFocus();
        }
      }, 20000);

    // notifyReviewChange fonksiyonu
    // zaten notifyTrustChange çağırdığı için
    // burada tek event aboneliği yeterli.

    const unsubscribe =
      subscribeCloudTrust(
        handleTrustChange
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

      generation.current += 1;
      authVersion += 1;

      if (authTimer !== null) {
        clearTimeout(authTimer);
      }

      window.clearInterval(interval);

      subscription.unsubscribe();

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
    kind,
    targetId,
    refreshVersion,
  ]);

  // ==========================================
  // 42. GÜVENLİ GÖRÜNTÜLENEBİLİR VERİLER
  // ==========================================

  const visible =
    state.kind === kind &&
    state.targetId === targetId
      ? state
      : {
          kind,
          targetId,

          workspace: null,

          loading:
            Boolean(targetId),

          error: null,
        };

  const reviews =
    visible.workspace?.reviews ?? [];

  const summary =
    visible.workspace?.summary ?? {
      targetId: targetId ?? "",
      count: 0,
      average: null,
    };

  const categoryAverages =
    getReviewCategoryAverages(
      reviews,
      kind
    );

  // Yorum listesi ve genel özet ayrı
  // SQL sorgularından geldiği için
  // eşzamanlı değişiklik tespit edilebilir.

  const summaryCountMatches =
    summary.count === reviews.length;

  return {
    ...visible,

    reviews,
    summary,

    count:
      summary.count,

    average:
      summary.average,

    categoryAverages,

    summaryCountMatches,

    hasReviews:
      reviews.length > 0,

    ready:
      !visible.loading,

    refresh,
  };
}
