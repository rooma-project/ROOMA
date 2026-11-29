
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import FormStyles from "@/components/ui/FormStyles";
import AccountIcon, {
  IconTile,
  type AccountIconName,
} from "@/components/ui/AccountIcon";
import { accountCopy } from "@/lib/accountCopy";
import { registerCopy } from "@/lib/registerCopy";
import { useLanguage } from "@/lib/useLanguage";
import { toast } from "@/lib/toast";
import { supabase } from "@/lib/supabase/client";

const currencies = [
  "TRY", "EUR", "USD", "GBP", "CAD", "AUD",
  "CHF", "NOK", "SEK", "DKK", "PLN", "UAH",
  "RUB", "JPY", "KRW", "CNY", "AED", "SAR",
  "BRL", "INR", "NZD", "MXN", "ZAR",
];

const panel = "rf-panel min-w-0 p-5 sm:p-8";

export default function ProfileForm() {
  const router = useRouter();
  const { locale, dir, t } = useLanguage();
  const c = accountCopy[locale];

  const [userId, setUserId] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [university, setUniversity] = useState("");
  const [studyField, setStudyField] = useState("");
  const [budget, setBudget] = useState("");
  const [currency, setCurrency] = useState("TRY");
  const [bio, setBio] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState<
    "profileSaved" | "profileInvalid" | null
  >(null);

  // 1. Giriş yapan kullanıcının profilini getir.
  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setLoading(true);
      setErrorMessage("");

      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user) {
          router.replace("/login");
          return;
        }

        const currentUserId = authData.user.id;

        const { data: profile, error: profileError } =
          await supabase
            .from("profiles")
            .select(
              "full_name, university, study_field, " +
              "monthly_budget, preferred_currency, bio"
            )
            .eq("id", currentUserId)
            .single();

        if (profileError) {
          throw profileError;
        }

        if (!active) return;

        setUserId(currentUserId);
        setFullName(profile.full_name ?? "");
        setUniversity(profile.university ?? "");
        setStudyField(profile.study_field ?? "");
        setBudget(
          profile.monthly_budget == null
            ? ""
            : String(profile.monthly_budget)
        );
        setCurrency(profile.preferred_currency ?? "TRY");
        setBio(profile.bio ?? "");
      } catch (error) {
        if (!active) return;

        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Profil bilgileri yüklenemedi."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, [router]);

  // 2. Profil değişikliklerini Supabase'e kaydet.
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (saving || loading) return;

    setNotice(null);
    setErrorMessage("");

    if (
      !userId ||
      !fullName.trim() ||
      !budget.trim() ||
      !Number.isFinite(Number(budget)) ||
      Number(budget) < 0
    ) {
      setNotice("profileInvalid");
      return;
    }

    setSaving(true);

    try {
      // Kaydetmeden önce oturumu yeniden doğrula.
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (
        authError ||
        !authData.user ||
        authData.user.id !== userId
      ) {
        throw new Error(
          "Oturum doğrulanamadı. Lütfen tekrar giriş yap."
        );
      }

      const { data, error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          university: university.trim(),
          study_field: studyField.trim(),
          monthly_budget: Number(budget),
          preferred_currency: currency,
          bio: bio.trim(),
        })
        .eq("id", authData.user.id)
        .select("id")
        .single();

      if (error) {
        throw error;
      }

      if (!data) {
        throw new Error("Profil güncellenemedi.");
      }

      setNotice("profileSaved");
      toast.info(c.profileSaved);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Profil kaydedilirken hata oluştu."
      );
    } finally {
      setSaving(false);
    }
  }

  const initials = fullName
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toLocaleUpperCase(locale);

  const shortcuts: {
    href: string;
    title: string;
    icon: AccountIconName;
    color: string;
  }[] = [
    {
      href: "/preferences",
      title: t("preferences"),
      icon: "sliders",
      color: "#D4F65A",
    },
    {
      href: "/dna",
      title: t("dna"),
      icon: "dna",
      color: "#DCD6FA",
    },
    {
      href: "/favorites",
      title: t("saved"),
      icon: "heart",
      color: "#F5B39B",
    },
    {
      href: "/messages",
      title: t("messages"),
      icon: "message",
      color: "#CFE5F5",
    },
  ];

  const fields = [
    {
      id: "fullName",
      label: registerCopy[locale][2],
      icon: "user",
      value: fullName,
      set: setFullName,
      max: 80,
      required: true,
    },
    {
      id: "university",
      label: c.university,
      icon: "campus",
      value: university,
      set: setUniversity,
      max: 120,
      required: false,
    },
    {
      id: "studyField",
      label: c.field,
      icon: "book",
      value: studyField,
      set: setStudyField,
      max: 120,
      required: false,
    },
  ] as const;

  return (
    <section
      lang={locale}
      dir={dir}
      className="rf-form mx-auto max-w-[1160px] px-4 py-8 sm:px-8 sm:py-14"
    >
      <FormStyles />

      <div className="mb-7 grid gap-4 rounded-[30px] bg-[#202820] p-6 text-[#FAF7F2] sm:grid-cols-[1fr_auto] sm:p-10">
        <div className="min-w-0">
          <p className="mb-4 text-xs font-semibold text-[#D4F65A]">
            ROOMA / {t("yourAccount")}
          </p>

          <h1 className="break-words text-4xl font-bold tracking-tight sm:text-6xl">
            {t("profile")}
          </h1>

          <p className="mt-4 text-sm leading-relaxed text-[#D9E0D5]">
            Profil bilgilerini düzenleyebilir ve kaydedebilirsin.
          </p>
        </div>

        <svg
          aria-hidden="true"
          viewBox="0 0 130 100"
          className="h-24 w-32 self-center justify-self-start sm:h-32 sm:w-44"
        >
          <circle cx="58" cy="49" r="42" fill="#DCD6FA" />
          <circle cx="89" cy="60" r="31" fill="#D4F65A" />
          <circle
            cx="58"
            cy="40"
            r="12"
            fill="none"
            stroke="#202820"
            strokeWidth="2"
          />
          <path
            d="M35 72c0-24 46-24 46 0M78 59l7 7 16-16"
            fill="none"
            stroke="#202820"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="106" cy="15" r="9" fill="#F5B39B" />
        </svg>
      </div>

      {loading && (
        <p role="status" className="mb-5 rounded-2xl bg-white p-4">
          Profil bilgileri yükleniyor...
        </p>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="mb-5 rounded-2xl bg-red-50 p-4 text-red-800"
        >
          {errorMessage}
        </p>
      )}

      {!loading && (
        <div className="grid items-start gap-5 lg:grid-cols-[.78fr_1.22fr]">
          <aside className="grid min-w-0 gap-4">
            <div className={panel}>
              <div className="flex items-center gap-4">
                <span
                  className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[24px] bg-[#D4F65A] text-3xl font-black"
                  aria-hidden="true"
                >
                  {initials || "?"}
                </span>

                <div className="min-w-0">
                  <h2
                    dir="auto"
                    className="break-words text-2xl font-bold"
                  >
                    {fullName || registerCopy[locale][2]}
                  </h2>

                  <p className="mt-1 text-sm text-[#666E61]">
                    ROOMA
                  </p>
                </div>
              </div>

              <p
                dir="auto"
                className="mt-5 break-words text-sm text-[#666E61]"
              >
                {university}
                {university && studyField ? " · " : ""}
                {studyField}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {shortcuts.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rooma-motion-press flex min-h-[76px] min-w-0 items-center gap-3 rounded-[22px] border border-[#D5D8CB] bg-white p-3 hover:border-[#527118] focus-visible:outline-2 focus-visible:outline-offset-3"
                >
                  <IconTile
                    name={item.icon}
                    color={item.color}
                  />
                  <span className="min-w-0 flex-1 break-words text-sm font-semibold">
                    {item.title}
                  </span>
                  <AccountIcon name="arrow" size={18} />
                </Link>
              ))}
            </div>
          </aside>

          <div className={panel}>
            <div className="mb-6 flex items-center gap-3">
              <IconTile name="user" />
              <h2 className="break-words text-2xl font-bold tracking-tight">
                {c.personal}
              </h2>
            </div>

            <form
              onSubmit={submit}
              onChange={() => setNotice(null)}
              autoComplete="off"
              className="grid gap-5"
            >
              <div className="grid gap-5 sm:grid-cols-2">
                {fields.map((f) => (
                  <div key={f.id} className="min-w-0">
                    <label
                      htmlFor={f.id}
                      className="mb-2 flex items-center gap-2 text-sm font-semibold"
                    >
                      <AccountIcon
                        name={f.icon}
                        size={18}
                      />
                      {f.label}
                    </label>

                    <input
                      id={f.id}
                      className="rf-field"
                      dir="auto"
                      value={f.value}
                      maxLength={f.max}
                      required={f.required}
                      onChange={(e) =>
                        f.set(e.target.value)
                      }
                    />
                  </div>
                ))}

                <div className="min-w-0">
                  <label
                    htmlFor="budget"
                    className="mb-2 flex items-center gap-2 text-sm font-semibold"
                  >
                    <AccountIcon
                      name="wallet"
                      size={18}
                    />
                    {c.budget}
                  </label>

                  <div className="flex min-w-0 gap-2">
                    <input
                      id="budget"
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={budget}
                      onChange={(e) =>
                        setBudget(e.target.value)
                      }
                      className="rf-field flex-1"
                    />

                    <select
                      aria-label={t("currencyTitle")}
                      value={currency}
                      dir="ltr"
                      onChange={(e) =>
                        setCurrency(e.target.value)
                      }
                      className="rf-field !w-[94px] shrink-0 !px-2"
                    >
                      {currencies.map((code) => (
                        <option
                          key={code}
                          value={code}
                        >
                          {code}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="bio"
                  className="mb-2 flex items-center gap-2 text-sm font-semibold"
                >
                  <AccountIcon
                    name="note"
                    size={18}
                  />
                  {c.bio}
                </label>

                <textarea
                  id="bio"
                  dir="auto"
                  rows={5}
                  maxLength={500}
                  value={bio}
                  onChange={(e) =>
                    setBio(e.target.value)
                  }
                  className="rf-field"
                />

                <p className="mt-2 text-end text-xs text-[#666E61]">
                  <bdi>{bio.length}/500</bdi>
                </p>
              </div>

              <button
                type="submit"
                disabled={saving || !userId}
                className="rf-submit gap-2 sm:justify-self-start disabled:opacity-50"
              >
                <span>
                  {saving ? "Kaydediliyor..." : c.save}
                </span>
                <AccountIcon name="check" size={18} />
              </button>

              {notice && (
                <p
                  role={
                    notice === "profileInvalid"
                      ? "alert"
                      : "status"
                  }
                  className={`rounded-2xl p-4 text-sm ${
                    notice === "profileInvalid"
                      ? "bg-red-50 text-red-800"
                      : "bg-[#EAF3CF]"
                  }`}
                >
                  {c[notice]}
                </p>
              )}
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
