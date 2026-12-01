"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/useLanguage";

// Frontend preview only. No authenticated session is created or ended here.
// Replace this navigation with real sign-out when authentication is integrated.
const copy = {
  en: ["Sign out", "Demo: returns to the sign-in screen."],
  tr: ["Çıkış yap", "Demo: giriş ekranına döner."],
  de: ["Abmelden", "Demo: zurück zur Anmeldung."],
  es: ["Cerrar sesión", "Demo: vuelve a la pantalla de inicio de sesión."],
  fr: ["Se déconnecter", "Démo : retour à l’écran de connexion."],
  it: ["Esci", "Demo: torna alla schermata di accesso."],
  ru: ["Выйти", "Демо: переход к экрану входа."],
  nb: ["Logg ut", "Demo: går tilbake til innlogging."],
  ar: ["تسجيل الخروج", "نسخة تجريبية: العودة إلى شاشة تسجيل الدخول."],
  pt: ["Terminar sessão", "Demo: regressa ao ecrã de início de sessão."],
  pl: ["Wyloguj się", "Demo: powrót do ekranu logowania."],
  nl: ["Uitloggen", "Demo: terug naar het inlogscherm."],
  uk: ["Вийти", "Демо: повернення до екрана входу."],
  ko: ["로그아웃", "데모: 로그인 화면으로 돌아갑니다."],
  hr: ["Odjava", "Demo: povratak na zaslon za prijavu."],
  ja: ["ログアウト", "デモ：ログイン画面に戻ります。"],
  zh: ["退出登录", "演示：返回登录页面。"],
  el: ["Αποσύνδεση", "Δοκιμή: επιστροφή στην οθόνη σύνδεσης."],
  bg: ["Изход", "Демо: връщане към екрана за вход."],
} as const;

export default function LogoutButton() {
  const { locale, dir } = useLanguage();
  const [label, note] = copy[locale as keyof typeof copy] ?? copy.en;

  return (
    <div lang={locale} dir={dir} className="grid min-w-0 gap-2">
      <Link
        href="/login"
        replace
        className="rooma-motion-press flex min-h-12 w-full items-center justify-center gap-3 rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] px-4 py-3 text-sm font-semibold text-[color:var(--rooma-ink)] transition-colors hover:bg-[var(--rooma-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rooma-focus)]"
      >
        <svg aria-hidden="true" data-directional="true" className="shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 17l5-5-5-5M15 12H3M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
        </svg>
        <span className="min-w-0 break-words">{label}</span>
      </Link>
      <p className="px-1 text-center text-xs leading-relaxed text-[color:var(--rooma-muted)]">{note}</p>
    </div>
  );
}
