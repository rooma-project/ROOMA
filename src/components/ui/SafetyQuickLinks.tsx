
"use client";

import Link from "next/link";
import { useLanguage } from "@/lib/useLanguage";
import { useTrust } from "@/lib/useTrust";

type Props = {
  variant?: "profile" | "dashboard";
};

export default function SafetyQuickLinks({
  variant = "profile",
}: Props) {
  const { locale, dir } = useLanguage();
  const trust = useTrust();
  const tr = locale === "tr";

  const links = [
    {
      href: "/safety",
      title: tr
        ? "Güvenlik merkezi"
        : "Safety center",
      description: tr
        ? "Şikâyetlerini ve güvenlik kayıtlarını yönet."
        : "Manage your reports and safety records.",
      icon: "shield",
    },
    {
      href: "/safety#safety-section-reviews",
      title: tr
        ? "Değerlendirmelerim"
        : "My reviews",
      description: tr
        ? "Konaklama deneyimlerini değerlendir."
        : "Review your accommodation experiences.",
      icon: "star",
    },
    {
      href: "/safety#safety-center",
      title: variant === "dashboard"
        ? tr
          ? "İlan doğrulama"
          : "Listing verification"
        : tr
          ? "Engellenen kullanıcılar"
          : "Blocked users",
      description: variant === "dashboard"
        ? tr
          ? "İlanlarının doğrulama durumunu yönet."
          : "Manage listing verification requests."
        : tr
          ? "Engelleme tercihlerini yönet."
          : "Manage your blocked users.",
      icon: variant === "dashboard"
        ? "check"
        : "user",
    },
  ];

  if (
    trust.authenticated &&
    trust.isModerator &&
    !trust.loading &&
    !trust.error &&
    !trust.needsRefresh
  ) {
    links.push({
      href: "/moderation",
      title: tr
        ? "Moderasyon merkezi"
        : "Moderation center",
      description: tr
        ? "Yetkili güvenlik ve değerlendirme yönetimi."
        : "Authorized safety and review management.",
      icon: "shield",
    });
  }

  return (
    <section
      dir={dir}
      lang={locale}
      className="mx-auto w-full max-w-[1160px] px-4 py-8 sm:px-8"
    >
      <div className="grid gap-5 rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-5 text-[var(--rooma-ink)] sm:p-6">

        <header className="grid gap-2">
          <h2 className="text-xl font-semibold">
            {tr
              ? "Güvenlik ve güvenilirlik"
              : "Safety and trust"}
          </h2>

          <p className="text-sm text-[var(--rooma-muted)]">
            {tr
              ? "ROOMA hesabının güvenlik işlemlerine tek noktadan ulaş."
              : "Access your ROOMA account safety tools in one place."}
          </p>
        </header>

        <div className="grid gap-3 sm:grid-cols-2">
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group flex min-w-0 items-start gap-4 rounded-[12px] border border-[var(--rooma-line)] p-4 transition-colors hover:bg-[var(--rooma-raised)] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-[var(--rooma-soft)]">
                <QuickLinkIcon name={item.icon} />
              </span>

              <span className="grid min-w-0 flex-1 gap-2">
                <strong className="text-sm font-semibold">
                  {item.title}
                </strong>

                <span className="text-sm leading-relaxed text-[var(--rooma-muted)]">
                  {item.description}
                </span>
              </span>

              <span
                aria-hidden="true"
                className="text-lg text-[var(--rooma-muted)]"
              >
                {dir === "rtl" ? "←" : "→"}
              </span>
            </Link>
          ))}
        </div>

        {trust.mode === "guest" && (
          <p className="text-sm text-[var(--rooma-muted)]">
            {tr
              ? "Hesabına özel güvenlik işlemleri için giriş yapman gerekir."
              : "Sign in to manage account-specific safety settings."}
          </p>
        )}

      </div>
    </section>
  );
}

function QuickLinkIcon({
  name,
}: {
  name: string;
}) {
  return (
    <svg
      aria-hidden="true"
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {name === "shield" && (
        <>
          <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
          <path d="m9 12 2 2 4-4" />
        </>
      )}

      {name === "star" && (
        <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2-6.2 3.2L7 14.2 2 9.3l6.9-1L12 2Z" />
      )}

      {name === "check" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m8 12 3 3 5-6" />
        </>
      )}

      {name === "user" && (
        <>
          <circle cx="9" cy="7" r="4" />
          <path d="M2 21v-3a7 7 0 0 1 12-5" />
          <path d="m16 15 6 6m0-6-6 6" />
        </>
      )}
    </svg>
  );
}
