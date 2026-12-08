
"use client";

import { useEffect, useState } from "react";

import { supabase } from "@/lib/supabase/client";

import {
  getUnreadMessageCount,
  subscribeMessagingRealtime,
  subscribeCloudMessages,
} from "@/lib/supabase/messages";

export function useMessageNotifications() {
  const [unreadCount, setUnreadCount] = useState(0);

  const [userId, setUserId] = useState<string | null>(
    null
  );

  const [loading, setLoading] = useState(true);

  // 1. Kullanıcı oturumunu takip et
  useEffect(() => {
    let active = true;
    let authChanged = false;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        authChanged = true;

        if (active) {
          setUserId(session?.user.id ?? null);
          setLoading(false);
        }
      }
    );

    supabase.auth.getSession().then(({ data }) => {
      if (active && !authChanged) {
        setUserId(data.session?.user.id ?? null);
        setLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  // 2. Mesaj bildirimlerini takip et
  useEffect(() => {
    let active = true;
    let requestId = 0;

    setUnreadCount(0);

    if (!userId) {
      return;
    }

    async function refreshUnreadCount() {
      const currentRequest = ++requestId;

      try {
        const count = await getUnreadMessageCount(
          userId!
        );

        if (
          active &&
          currentRequest === requestId
        ) {
          setUnreadCount(count);
        }
      } catch (error) {
        if (active) {
          console.error(
            "Message notification error:",
            error
          );
        }
      }
    }

    // İlk bildirim sayısını getir
    void refreshUnreadCount();

    // Supabase Realtime değişiklikleri
    const unsubscribeRealtime =
      subscribeMessagingRealtime(
        userId,
        () => {
          void refreshUnreadCount();
        },
        (status) => {
          if (status === "connected") {
            void refreshUnreadCount();
          }
        }
      );

    // Uygulama içindeki mesaj değişiklikleri
    const unsubscribeLocal =
      subscribeCloudMessages(() => {
        void refreshUnreadCount();
      });

    // Kullanıcı sekmeye geri döndüğünde güncelle
    const handleFocus = () => {
      void refreshUnreadCount();
    };

    window.addEventListener("focus", handleFocus);

    // Abonelikleri temizle
    return () => {
      active = false;

      unsubscribeRealtime();
      unsubscribeLocal();

      window.removeEventListener(
        "focus",
        handleFocus
      );
    };
  }, [userId]);

  return {
    unreadCount,
    hasUnreadMessages: unreadCount > 0,
    loading,
  };
}
