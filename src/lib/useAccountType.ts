"use client";

import { useEffect, useState } from "react";

import { supabase } from "@/lib/supabase/client";
import type { AuthRole } from "@/components/ui/AuthRolePicker";

// profiles.account_type değeri.
// null: oturum yok veya henüz yüklenmedi.
export type AccountType = AuthRole | null;

export const ACCOUNT_TYPE_EVENT =
  "rooma:account-type-change";

// Profil sayfası hesap türünü kaydettiğinde
// açık olan menülerin güncellenmesi için çağrılır.
export function notifyAccountTypeChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new Event(ACCOUNT_TYPE_EVENT)
    );
  }
}

// Giriş yapmış kullanıcının hesap türünü
// Supabase profiles tablosundan okur.
//
// Yalnızca arayüz uyarlaması içindir.
// Yetki kontrolleri RLS ve RPC'lerde kalır.
export async function fetchAccountType(): Promise<AccountType> {
  const { data: auth } =
    await supabase.auth.getUser();

  if (!auth.user) {
    return null;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("account_type")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data.account_type === "landlord"
    ? "landlord"
    : "student";
}

export function useAccountType(): AccountType {
  const [accountType, setAccountType] =
    useState<AccountType>(null);

  useEffect(() => {
    let active = true;
    let request = 0;

    const load = () => {
      const current = ++request;

      void fetchAccountType()
        .then((value) => {
          if (active && current === request) {
            setAccountType(value);
          }
        })
        .catch(() => {
          if (active && current === request) {
            setAccountType(null);
          }
        });
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event) => {
        if (event === "SIGNED_OUT") {
          request++;
          setAccountType(null);
          return;
        }

        // Supabase dokümantasyonu bu callback içinde
        // doğrudan await kullanılmamasını önerir.
        setTimeout(load, 0);
      }
    );

    window.addEventListener(
      ACCOUNT_TYPE_EVENT,
      load
    );

    return () => {
      active = false;
      subscription.unsubscribe();
      window.removeEventListener(
        ACCOUNT_TYPE_EVENT,
        load
      );
    };
  }, []);

  return accountType;
}
