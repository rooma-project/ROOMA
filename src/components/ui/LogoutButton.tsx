
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/lib/useLanguage";
import { supabase } from "@/lib/supabase/client";

const copy = {
  en: [
    "Sign out",
    "Securely sign out of your account.",
    "Signing out...",
    "Unable to sign out. Please try again.",
  ],
  tr: [
    "Çıkış yap",
    "Hesabından güvenli bir şekilde çıkış yap.",
    "Çıkış yapılıyor...",
    "Çıkış yapılamadı. Lütfen tekrar dene.",
  ],
  de: [
    "Abmelden",
    "Sicher vom Konto abmelden.",
    "Abmeldung läuft...",
    "Abmeldung fehlgeschlagen.",
  ],
  es: [
    "Cerrar sesión",
    "Cierra sesión de forma segura.",
    "Cerrando sesión...",
    "No se pudo cerrar la sesión.",
  ],
  fr: [
    "Se déconnecter",
    "Déconnectez-vous en toute sécurité.",
    "Déconnexion...",
    "Impossible de se déconnecter.",
  ],
  it: [
    "Esci",
    "Esci dal tuo account in sicurezza.",
    "Disconnessione...",
    "Impossibile disconnettersi.",
  ],
  ru: [
    "Выйти",
    "Безопасный выход из аккаунта.",
    "Выход...",
    "Не удалось выйти из аккаунта.",
  ],
  nb: [
    "Logg ut",
    "Logg trygt ut av kontoen din.",
    "Logger ut...",
    "Kunne ikke logge ut.",
  ],
  ar: [
    "تسجيل الخروج",
    "سجّل الخروج من حسابك بأمان.",
    "جارٍ تسجيل الخروج...",
    "تعذر تسجيل الخروج.",
  ],
  pt: [
    "Terminar sessão",
    "Termina a sessão em segurança.",
    "A terminar sessão...",
    "Não foi possível terminar a sessão.",
  ],
  pl: [
    "Wyloguj się",
    "Bezpiecznie wyloguj się z konta.",
    "Wylogowywanie...",
    "Nie udało się wylogować.",
  ],
  nl: [
    "Uitloggen",
    "Log veilig uit bij je account.",
    "Uitloggen...",
    "Uitloggen is mislukt.",
  ],
  uk: [
    "Вийти",
    "Безпечно вийдіть зі свого облікового запису.",
    "Вихід...",
    "Не вдалося вийти.",
  ],
  ko: [
    "로그아웃",
    "계정에서 안전하게 로그아웃하세요.",
    "로그아웃 중...",
    "로그아웃하지 못했습니다.",
  ],
  hr: [
    "Odjava",
    "Sigurno se odjavite sa svog računa.",
    "Odjava u tijeku...",
    "Odjava nije uspjela.",
  ],
  ja: [
    "ログアウト",
    "アカウントから安全にログアウトします。",
    "ログアウト中...",
    "ログアウトできませんでした。",
  ],
  zh: [
    "退出登录",
    "安全退出您的账户。",
    "正在退出...",
    "退出登录失败。",
  ],
  el: [
    "Αποσύνδεση",
    "Αποσυνδεθείτε με ασφάλεια.",
    "Αποσύνδεση...",
    "Η αποσύνδεση απέτυχε.",
  ],
  bg: [
    "Изход",
    "Излезте безопасно от профила си.",
    "Излизане...",
    "Неуспешно излизане.",
  ],
} as const;

export default function LogoutButton() {
  const { locale, dir } = useLanguage();
  const router = useRouter();

  const [label, note, loadingLabel, errorLabel] =
    copy[locale as keyof typeof copy] ?? copy.en;

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function logout() {
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      const { error: signOutError } =
        await supabase.auth.signOut({
          scope: "local",
        });

      if (signOutError) {
        throw signOutError;
      }

      router.replace("/login");
      router.refresh();
    } catch {
      setError(errorLabel);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      lang={locale}
      dir={dir}
      className="grid min-w-0 gap-2"
    >
      <button
        type="button"
        onClick={logout}
        disabled={busy}
        aria-busy={busy}
        className="rooma-motion-press flex min-h-12 w-full items-center justify-center gap-3 rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] px-4 py-3 text-sm font-semibold text-[color:var(--rooma-ink)] transition-colors hover:bg-[var(--rooma-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rooma-focus)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <svg
          aria-hidden="true"
          data-directional="true"
          className="shrink-0"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M10 17l5-5-5-5M15 12H3M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
        </svg>

        <span className="min-w-0 break-words">
          {busy ? loadingLabel : label}
        </span>
      </button>

      <p className="px-1 text-center text-xs leading-relaxed text-[color:var(--rooma-muted)]">
        {note}
      </p>

      {error && (
        <p
          role="alert"
          className="rounded-[10px] border border-red-300 bg-red-50 p-3 text-center text-xs text-red-800"
        >
          {error}
        </p>
      )}
    </div>
  );
}
