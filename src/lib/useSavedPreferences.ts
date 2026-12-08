
"use client";

import { useEffect, useState } from "react";

import { supabase } from "@/lib/supabase/client";

import {
  isCompletePreferences,
  type RoommatePreferences,
} from "@/data/roommatePreferences";

export function useSavedPreferences() {
  const [preferences, setPreferences] =
    useState<RoommatePreferences | null>(null);

  useEffect(() => {
    let active = true;
    let requestId = 0;

    async function loadPreferences() {
      const currentRequest = ++requestId;

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          if (
            active &&
            currentRequest === requestId
          ) {
            setPreferences(null);
          }
          return;
        }

        const { data, error } = await supabase
          .from("roommate_preferences")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();

        if (error) throw error;

        if (
          !active ||
          currentRequest !== requestId
        ) {
          return;
        }

        if (!data) {
          setPreferences(null);
          return;
        }

        const value = {
          cleanliness: data.cleanliness,
          sleep: data.sleep,
          smoking: data.smoking,
          social: data.social,
          guests: data.guests,
          cooking: data.cooking,
          hasPet: data.has_pet,
          smokerPolicy: data.smoker_policy,
          petPolicy: data.pet_policy,
        };

        setPreferences(
          isCompletePreferences(value)
            ? value
            : null
        );

      } catch (error) {
        console.error(
          "Preferences load error:",
          error
        );

        if (
          active &&
          currentRequest === requestId
        ) {
          setPreferences(null);
        }
      }
    }

    void loadPreferences();

    let authTimer: ReturnType<typeof setTimeout>;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event) => {
        if (
          event === "SIGNED_OUT" ||
          event === "SIGNED_IN" ||
          event === "INITIAL_SESSION"
        ) {
          requestId++;
          setPreferences(null);

          clearTimeout(authTimer);

          if (event !== "SIGNED_OUT") {
            authTimer = setTimeout(() => {
              void loadPreferences();
            }, 0);
          }
        }
      }
    );

    const refresh = () => {
      void loadPreferences();
    };

    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener(
      "rooma:preferences-updated",
      refresh
    );

    return () => {
      active = false;

      clearTimeout(authTimer);

      subscription.unsubscribe();

      window.removeEventListener(
        "focus",
        refresh
      );

      window.removeEventListener(
        "pageshow",
        refresh
      );

      window.removeEventListener(
        "rooma:preferences-updated",
        refresh
      );
    };
  }, []);

  return preferences;
}
