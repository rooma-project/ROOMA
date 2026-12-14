
"use client";

import {
  useEffect,
  useState,
  type FormEvent,
} from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import DesignSelect from "@/components/ui/DesignSelect";
import FormStyles from "@/components/ui/FormStyles";

import AccountIcon, {
  IconTile,
  type AccountIconName,
} from "@/components/ui/AccountIcon";

import { accountCopy } from "@/lib/accountCopy";
import { registerCopy } from "@/lib/registerCopy";
import { useLanguage } from "@/lib/useLanguage";
import { toast } from "@/lib/toast";

import LogoutButton from "@/components/ui/LogoutButton";
import AuthRolePicker, {
  type AuthRole,
} from "@/components/ui/AuthRolePicker";
import { supabase } from "@/lib/supabase/client";
import { notifyAccountTypeChange } from "@/lib/useAccountType";

const currencies = [
  "TRY",
  "EUR",
  "USD",
  "GBP",
  "CAD",
  "AUD",
  "CHF",
  "NOK",
  "SEK",
  "DKK",
  "PLN",
  "UAH",
  "RUB",
  "JPY",
  "KRW",
  "CNY",
  "AED",
  "SAR",
  "BRL",
  "INR",
  "NZD",
  "MXN",
  "ZAR",
];

const panel = "rf-panel min-w-0 p-5 sm:p-8";

export default function ProfileForm() {
  const router = useRouter();

  const { locale, dir, t } = useLanguage();

  const c = accountCopy[locale];
  const tr = locale === "tr";

  const [userId, setUserId] =
    useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [university, setUniversity] = useState("");
  const [studyField, setStudyField] = useState("");
  const [budget, setBudget] = useState("");
  const [currency, setCurrency] = useState("TRY");
  const [bio, setBio] = useState("");
  const [accountType, setAccountType] =
    useState<AuthRole>("student");

  // Kısayollar kaydedilmiş hesap türüne göre gösterilir;
  // formda kaydedilmemiş seçim onları değiştirmez.
  const [savedAccountType, setSavedAccountType] =
    useState<AuthRole>("student");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [errorMessage, setErrorMessage] =
    useState("");

  const [notice, setNotice] = useState<
    "profileSaved" | "profileInvalid" | null
  >(null);

  // Supabase üzerinden giriş yapan kullanıcının
  // gerçek profil bilgilerini getir.

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      setLoading(true);
      setErrorMessage("");

      try {
        const {
          data: authData,
          error: authError,
        } = await supabase.auth.getUser();

        if (!active) return;

        if (authError || !authData.user) {
          router.replace("/login");
          return;
        }

        const currentUserId = authData.user.id;

        const {
          data: profile,
          error: profileError,
        } = await supabase
          .from("profiles")
          .select(
            "full_name, university, study_field, monthly_budget, preferred_currency, bio, account_type"
          )
          .eq("id", currentUserId)
          .single();

        if (!active) return;

        if (profileError) {
          throw profileError;
        }

        setUserId(currentUserId);

        setFullName(profile.full_name ?? "");

        setUniversity(profile.university ?? "");

        setStudyField(profile.study_field ?? "");

        setBudget(
          profile.monthly_budget == null
            ? ""
            : String(profile.monthly_budget)
        );

        setCurrency(
          profile.preferred_currency ?? "TRY"
        );

        setBio(profile.bio ?? "");

        const loadedType: AuthRole =
          profile.account_type === "landlord"
            ? "landlord"
            : "student";

        setAccountType(loadedType);
        setSavedAccountType(loadedType);
      } catch (error) {
        if (!active) return;

        setErrorMessage(
          error instanceof Error
            ? error.message
            : tr
              ? "Profil bilgileri yüklenemedi."
              : "Unable to load profile information."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [router, tr]);

  // Profil değişikliklerini gerçek kullanıcı
  // hesabına kaydet.

  async function submit(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (saving || loading) return;

    setNotice(null);
    setErrorMessage("");

    if (
      !userId ||
      !fullName.trim() ||
      !budget.trim() ||
      !Number.isFinite(Number(budget)) ||
      Number(budget) < 0 ||
      !currencies.includes(currency) ||
      (accountType !== "student" &&
        accountType !== "landlord")
    ) {
      setNotice("profileInvalid");
      return;
    }

    setSaving(true);

    try {
      const {
        data: authData,
        error: authError,
      } = await supabase.auth.getUser();

      if (
        authError ||
        !authData.user ||
        authData.user.id !== userId
      ) {
        throw new Error(
          tr
            ? "Oturum doğrulanamadı. Lütfen tekrar giriş yap."
            : "Unable to verify your session. Please sign in again."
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
          account_type: accountType,
        })
        .eq("id", authData.user.id)
        .select("id")
        .single();

      if (error) {
        throw error;
      }

      if (!data) {
        throw new Error(
          tr
            ? "Profil güncellenemedi."
            : "Unable to update your profile."
        );
      }

      setNotice("profileSaved");

      setSavedAccountType(accountType);

      // Menü gibi açık bileşenler yeni
      // hesap türünü hemen yansıtsın.
      notifyAccountTypeChange();

      toast.info(
        tr
          ? "Profil bilgilerin kaydedildi."
          : "Your profile has been saved."
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : tr
            ? "Profil kaydedilirken hata oluştu."
            : "An error occurred while saving your profile."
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
    // Öğrenci: yaşam tercihleri ve ROOMA DNA.
    // Ev sahibi: bunların yerine ilan yönetimi.
    ...(savedAccountType === "landlord"
      ? [
          {
            href: "/dashboard",
            title: tr ? "İlanlarım" : "My listings",
            icon: "listing" as const,
            color: "var(--rooma-lime)",
          },
        ]
      : [
          {
            href: "/preferences",
            title: t("preferences"),
            icon: "sliders" as const,
            color: "var(--rooma-lime)",
          },
          {
            href: "/dna",
            title: t("dna"),
            icon: "dna" as const,
            color: "var(--rooma-raised)",
          },
        ]),
    {
      href: "/favorites",
      title: t("saved"),
      icon: "heart",
      color: "var(--rooma-raised)",
    },
    {
      href: "/messages",
      title: t("messages"),
      icon: "message",
      color: "var(--rooma-raised)",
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
      className="rf-form rooma-profile mx-auto max-w-[1160px] px-4 py-8 sm:px-8 sm:py-14"
    >
      <FormStyles />

      <style>{`
        .rooma-profile .rooma-profile-label,
        .rooma-profile .rooma-profile-budget .rh-selectLabel {
          display: flex;
          align-items: center;
          gap: 8px;
          min-height: 20px;
          margin: 0 0 8px;
          color: var(--rooma-ink);
          font-size: .875rem;
          font-weight: 600;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }

        .rooma-profile .rooma-profile-budget {
          display: grid;
          grid-template-columns: minmax(0,1fr);
          gap: 12px;
          align-items: end;
        }

        html .rooma-profile .rooma-profile-budget .rh-select {
          gap: 0;
        }

        html .rooma-profile .rooma-profile-budget
        :is(.rf-field,.rh-selectTrigger) {
          box-sizing: border-box;
          height: 52px;
          min-height: 52px;
        }

        @media(min-width:480px) {
          .rooma-profile .rooma-profile-budget {
            grid-template-columns:
              repeat(2,minmax(0,1fr));
            gap: 20px;
          }
        }
      `}</style>

      <header className="mb-6 border-b border-[var(--rooma-line)] pb-5">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {t("profile")}
        </h1>

        <p className="mt-2 max-w-2xl text-sm text-[color:var(--rooma-muted)]">
          {tr
            ? "Kişisel bilgilerini, eğitim bilgilerini ve konaklama bütçeni yönet."
            : "Manage your personal information, education details and accommodation budget."}
        </p>
      </header>

      {loading && (
        <div
          role="status"
          className={`${panel} mb-5 flex items-center gap-3`}
        >
          <span
            aria-hidden="true"
            className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--rooma-line)] border-t-[var(--rooma-focus)]"
          />

          <p className="text-sm">
            {tr
              ? "Profil bilgileri yükleniyor..."
              : "Loading your profile..."}
          </p>
        </div>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="mb-5 rounded-[12px] bg-red-50 p-4 text-sm text-red-800"
        >
          {errorMessage}
        </p>
      )}

      {!loading && !userId && (
        <div className={panel}>
          <p className="mb-4 text-sm">
            {tr
              ? "Profiline erişmek için oturumunu kontrol et."
              : "Check your session to access your profile."}
          </p>

          <Link
            href="/login"
            className="rf-submit inline-flex items-center justify-center"
          >
            {t("signin")}
          </Link>
        </div>
      )}

      {!loading && userId && (
        <div className="grid items-start gap-5 lg:grid-cols-[.78fr_1.22fr]">

          <aside className="grid min-w-0 gap-4">
            <div className={panel}>

              <div className="flex items-center gap-4">
                <span
                  className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[var(--rooma-raised)] text-3xl font-semibold"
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

                  <p className="mt-1 text-sm text-[color:var(--rooma-muted)]">
                    {tr
                      ? "ROOMA hesabı"
                      : "ROOMA account"}
                  </p>
                </div>
              </div>

              <p
                dir="auto"
                className="mt-5 break-words text-sm text-[color:var(--rooma-muted)]"
              >
                {university}

                {university && studyField
                  ? " · "
                  : ""}

                {studyField}
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {shortcuts.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="rooma-motion-press flex min-h-[56px] min-w-0 items-center gap-3 rounded-[14px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-3 hover:border-[var(--rooma-focus)] focus-visible:outline-2 focus-visible:outline-offset-3"
                >
                  <IconTile
                    name={item.icon}
                    color={item.color}
                  />

                  <span className="min-w-0 flex-1 break-words text-sm font-semibold">
                    {item.title}
                  </span>

                  <AccountIcon
                    name="arrow"
                    size={18}
                  />
                </Link>
              ))}
            </div>

            <LogoutButton />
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
              onChange={() => {
                setNotice(null);
                setErrorMessage("");
              }}
              autoComplete="off"
              method="post"
              aria-busy={saving}
              className="grid gap-5"
            >

              <fieldset
                disabled={saving}
                className="grid min-w-0 gap-5 border-0 p-0 disabled:opacity-70"
              >

                {/* Hesap türü: kayıt ekranındaki
                    rol seçiciyle aynı bileşen */}

                <AuthRolePicker
                  value={accountType}
                  onChange={(role) => {
                    if (saving) return;

                    setAccountType(role);
                    setNotice(null);
                    setErrorMessage("");
                  }}
                />

                <div className="grid gap-5 sm:grid-cols-2">

                  {fields.map((f) => (
                    <div
                      key={f.id}
                      className={`min-w-0 ${
                        f.id === "studyField"
                          ? "sm:col-span-2"
                          : ""
                      }`}
                    >

                      <label
                        htmlFor={f.id}
                        className="rooma-profile-label"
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
                </div>

                <div className="rooma-profile-budget">

                  <div className="min-w-0">

                    <label
                      htmlFor="budget"
                      className="rooma-profile-label"
                    >
                      <AccountIcon
                        name="wallet"
                        size={18}
                      />

                      {c.budget}
                    </label>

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
                      className="rf-field"
                    />

                  </div>

                  <div className="min-w-0">
                    <DesignSelect
                      label={t("currencyTitle")}
                      value={currency}
                      options={currencies.map(
                        (code) => ({
                          value: code,
                          label: code,
                        })
                      )}
                      icon="wallet"
                      onChange={(code) => {
                        if (
                          saving ||
                          code === currency
                        ) {
                          return;
                        }

                        setCurrency(code);
                        setBudget("");
                        setNotice(null);
                        setErrorMessage("");
                      }}
                    />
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

                  <p className="mt-2 text-end text-xs text-[color:var(--rooma-muted)]">
                    <bdi>
                      {bio.length}/500
                    </bdi>
                  </p>
                </div>
              </fieldset>

              <button
                type="submit"
                disabled={saving || !userId}
                className="rf-submit gap-2 sm:justify-self-start disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>
                  {saving
                    ? tr
                      ? "Kaydediliyor..."
                      : "Saving..."
                    : c.save}
                </span>

                <AccountIcon
                  name="check"
                  size={18}
                />
              </button>

              {notice && (
                <p
                  role={
                    notice === "profileInvalid"
                      ? "alert"
                      : "status"
                  }
                  className={`rounded-[12px] p-4 text-sm ${
                    notice === "profileInvalid"
                      ? "bg-red-50 text-red-800"
                      : "bg-[var(--rooma-soft)] text-[color:var(--rooma-ink)]"
                  }`}
                >
                  {notice === "profileSaved"
                    ? tr
                      ? "Profil bilgilerin başarıyla kaydedildi."
                      : "Your profile has been saved successfully."
                    : c.profileInvalid}
                </p>
              )}
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
