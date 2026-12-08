
"use client";

import { useState } from "react";
import Link from "next/link";

import CloudSafetyDashboard from "@/components/ui/CloudTrustPanels";

import {
  CloudReviewsDashboard,
} from "@/components/ui/CloudReviewPanel";

import { useTrust } from "@/lib/useTrust";
import { useLanguage } from "@/lib/useLanguage";

// ============================================
// 1. MODELLER
// ============================================

type SafetyCenterTab =
  | "safety"
  | "reviews";

// ============================================
// 2. ROOMA TASARIM SINIFLARI
// ============================================

const panel =
  "min-w-0 rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-4 sm:p-6";

const button =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-[var(--rooma-line)] px-4 py-2 text-sm font-semibold hover:bg-[var(--rooma-raised)] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50";

const muted =
  "text-sm leading-relaxed text-[var(--rooma-muted)]";

// ============================================
// 3. GÜVENLİK SİMGESİ
// ============================================

function ShieldIcon({
  size = 24,
}: {
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

// ============================================
// 4. DEĞERLENDİRME SİMGESİ
// ============================================

function StarIcon() {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    >
      <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2-6.2 3.2L7 14.2 2 9.3l6.9-1L12 2Z" />
    </svg>
  );
}

// ============================================
// 5. MODERATÖR BAĞLANTISI
// ============================================

function ModeratorAccessLink() {
  const trust = useTrust();

  const { locale } = useLanguage();

  const tr = locale === "tr";

  if (
    !trust.authenticated ||
    !trust.isModerator ||
    trust.loading ||
    trust.error ||
    trust.needsRefresh
  ) {
    return null;
  }

  return (
    <Link
      href="/moderation"
      className={`${button} border-[var(--rooma-focus)] bg-[var(--rooma-soft)]`}
    >
      <ShieldIcon size={19} />

      {tr
        ? "Moderasyon merkezi"
        : "Moderation center"}
    </Link>
  );
}

// ============================================
// 6. GÜVENLİK MERKEZİ
// ============================================

export default function SafetyCenter() {
  const { locale, dir } = useLanguage();

  const tr = locale === "tr";

  const [tab, setTab] =
    useState<SafetyCenterTab>("safety");

  const tabs: {
    id: SafetyCenterTab;
    label: string;
  }[] = [
    {
      id: "safety",
      label: tr
        ? "Güvenlik işlemleri"
        : "Safety management",
    },
    {
      id: "reviews",
      label: tr
        ? "Değerlendirmelerim"
        : "My reviews",
    },
  ];

  return (
    <section
      id="cloud-safety-center"
      lang={locale}
      dir={dir}
      className="mx-auto grid w-full max-w-[1160px] min-w-0 gap-6 px-4 py-8 text-[var(--rooma-ink)] sm:px-8 sm:py-12"
    >
      <header className="grid gap-4 border-b border-[var(--rooma-line)] pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="grid min-w-0 gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--rooma-link)]">
              <ShieldIcon size={19} />

              ROOMA Safety &amp; Trust
            </div>

            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              {tr
                ? "Güvenlik ve güvenilirlik"
                : "Safety and trust"}
            </h1>

            <p className={muted}>
              {tr
                ? "Güvenli konaklama deneyimin için şikâyetlerini, değerlendirmelerini ve ilan doğrulama işlemlerini yönet."
                : "Manage reports, reviews and listing verification for a safer accommodation experience."}
            </p>
          </div>

          <ModeratorAccessLink />
        </div>
      </header>

      <nav
        className="flex flex-wrap gap-2"
        aria-label={
          tr
            ? "Güvenlik merkezi bölümleri"
            : "Safety center sections"
        }
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={tab === item.id}
            aria-controls={`safety-section-${item.id}`}
            className={[
              button,

              tab === item.id
                ? "border-[var(--rooma-focus)] bg-[var(--rooma-soft)]"
                : "",
            ].join(" ")}
            onClick={() => {
              setTab(item.id);
            }}
          >
            {item.id === "safety"
              ? <ShieldIcon size={20} />
              : <StarIcon />}

            {item.label}
          </button>
        ))}

        <a
          href="#main-content"
          className={button}
        >
          {tr
            ? "Eski yerel kayıtlar ve rehber"
            : "Local records and guidance"}
        </a>
      </nav>

      {/* Sekme değiştirildiğinde
          kaydedilmemiş taslaklar korunur. */}

      <div
        id="safety-section-safety"
        hidden={tab !== "safety"}
        className="min-w-0"
      >
        <CloudSafetyDashboard />
      </div>

      <div
        id="safety-section-reviews"
        hidden={tab !== "reviews"}
        className="min-w-0"
      >
        <CloudReviewsDashboard />
      </div>

      <aside className={`${panel} grid gap-3`}>
        <h2 className="flex items-center gap-2 font-semibold">
          <ShieldIcon size={21} />

          {tr
            ? "Mevcut kayıtların korunması"
            : "Preserving existing records"}
        </h2>

        <p className={muted}>
          {tr
            ? "Önceki ROOMA sürümünde tarayıcıya kaydedilen güvenlik ve değerlendirme taslakları silinmez. Eski kayıtlar bölümünden uygun verilerini hesabına özel olarak arşivleyebilirsin."
            : "Safety and review drafts saved in previous versions of ROOMA are retained. Eligible records can be archived privately in your account from the legacy records section."}
        </p>

        <p className={muted}>
          {tr
            ? "Yerel şikâyet taslakları gerçek moderasyon başvurusu değildir. Gerçek şikâyet göndermek için yukarıdaki güvenlik işlemlerini kullan."
            : "Local report drafts are not actual moderation submissions. Use the safety management section above to submit real reports."}
        </p>
      </aside>
    </section>
  );
}
