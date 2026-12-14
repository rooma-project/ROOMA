
"use client";

import Link from "next/link";
import AuthRolePicker, {
  useAuthRoleCopy,
  type AuthRole,
} from "@/components/ui/AuthRolePicker";
import AuthScene from "@/components/ui/AuthScene";
import { useRef, useState, type FormEvent } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { loginCopy } from "@/lib/authCopy";
import { registerCopy } from "@/lib/registerCopy";
import { supabase } from "@/lib/supabase/client";

type IconName =
  | "user"
  | "mail"
  | "lock"
  | "eye"
  | "eyeOff"
  | "arrow"
  | "info"
  | "check";

const paths: Record<IconName, string> = {
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2",
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  eyeOff: "m3 3 18 18M10.6 5.1C17 4 22 12 22 12a17 17 0 0 1-3.2 3.8M6.2 6.2C3.5 8.2 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4-.8M10 10a2.8 2.8 0 0 0 4 4",
  arrow: "M7 17 17 7M7 7h10v10",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5M12 7h.01",
  check: "m5 12 4 4L19 6",
};

function Icon({
  name,
  size = 20,
}: {
  name: IconName;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      data-directional={
        name === "arrow" ? "true" : undefined
      }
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
      <path d={paths[name]} />
    </svg>
  );
}

const inputClass =
  "min-h-12 w-full min-w-0 bg-transparent py-3 text-base text-[color:var(--rooma-ink)] placeholder:text-[color:var(--rooma-muted)] focus:outline-none";

const fieldClass =
  "flex items-center gap-3 rounded-[10px] border border-[var(--rooma-control)] bg-[var(--rooma-surface)] px-4 text-[color:var(--rooma-muted)] focus-within:border-[var(--rooma-focus)] focus-within:ring-1 focus-within:ring-[var(--rooma-focus)]";

export default function RegisterExperience() {
  const { locale, dir, t } = useLanguage();
  const tr = locale === "tr";

  const [role, setRole] =
    useState<AuthRole>("student");

  const [, , , landlordLabel, landlordHint] =
    useAuthRoleCopy();

  const [
    title,
    intro,
    nameLabel,
    confirmLabel,
    ,
    mismatch,
    ,
    ,
    already,
  ] = registerCopy[locale];

  const [
    ,
    ,
    emailLabel,
    passwordLabel,
    showLabel,
    hideLabel,
  ] = loginCopy[locale];

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const [visible, setVisible] = useState(false);

  const [confirmVisible, setConfirmVisible] =
    useState(false);

  const [submitted, setSubmitted] = useState(false);
  const [checked, setChecked] = useState(false);

  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [hasSession, setHasSession] = useState(false);

  const confirmRef = useRef<HTMLInputElement>(null);

  const mismatchShown =
    checked && password !== confirm;

  function clearFeedback() {
    setSubmitted(false);
    setAuthError("");
    setAuthNotice("");
    setHasSession(false);
  }

  async function submit(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (busy || submitted) return;

    setAuthError("");
    setAuthNotice("");

    if (!name.trim()) {
      setAuthError(
        tr
          ? "Adını ve soyadını girmelisin."
          : "Please enter your full name."
      );
      return;
    }

    if (password.length < 8) {
      setAuthError(
        tr
          ? "Şifren en az 8 karakter olmalı."
          : "Your password must contain at least 8 characters."
      );
      return;
    }

    if (password !== confirm) {
      setChecked(true);
      confirmRef.current?.focus();
      return;
    }

    setBusy(true);

    try {
      const { data, error } =
        await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: name.trim(),
              // Veritabanı trigger'ı yalnızca
              // student/landlord değerlerini kabul eder.
              account_type: role,
            },
            emailRedirectTo:
              `${window.location.origin}/login`,
          },
        });

      if (error) throw error;

      setPassword("");
      setConfirm("");
      setVisible(false);
      setConfirmVisible(false);
      setChecked(false);

      setHasSession(Boolean(data.session));
      setSubmitted(true);

      if (data.session) {
        setAuthNotice(
          tr
            ? "Hesabın oluşturuldu. Giriş yapmış durumdasın."
            : "Your account has been created. You are now signed in."
        );
      } else {
        setAuthNotice(
          tr
            ? "Kayıt isteğin alındı. E-posta adresini doğrulamak için gelen kutunu kontrol et."
            : "Registration request received. Check your inbox to confirm your email address."
        );
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "";

      if (
        message
          .toLowerCase()
          .includes("already registered")
      ) {
        setAuthError(
          tr
            ? "Bu e-posta adresiyle kayıtlı bir hesap bulunuyor."
            : "An account already exists with this email address."
        );
      } else {
        setAuthError(
          message ||
            (tr
              ? "Kayıt sırasında bir hata oluştu."
              : "An error occurred during registration.")
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      id="main-content"
      lang={locale}
      dir={dir}
      className="bg-[var(--rooma-canvas)] text-[color:var(--rooma-ink)]"
    >
      <div
        data-submitted={submitted}
        className="rooma-auth-layout mx-auto grid max-w-[1160px] items-stretch gap-5 px-4 py-8 sm:px-8 sm:py-12 lg:grid-cols-[.95fr_1fr] lg:gap-7 lg:py-10"
      >
        <section className="rooma-auth-art relative isolate flex min-w-0 flex-col justify-between overflow-hidden rounded-[16px] bg-[#E7DED0] p-6 text-[#302824] sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/"
              aria-label={t("home")}
              dir="ltr"
              className="text-3xl font-black tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              rooma
              <span className="text-[#527118]">
                .
              </span>
            </Link>

            <span className="rounded-[10px] border border-[#BBA28C] bg-white/40 px-3 py-2 text-xs font-semibold">
              {role === "landlord"
                ? landlordLabel
                : t("studentLiving")}
            </span>
          </div>

          <AuthScene kind="register" />

          <div>
            <p className="break-words text-3xl font-bold leading-tight tracking-tight sm:text-3xl">
              {role === "landlord"
                ? t("listRoom")
                : t("tagline1")}

              <br />

              <span className="font-medium text-[#77513F]">
                {role === "landlord"
                  ? t("dashboard")
                  : t("tagline2")}
              </span>
            </p>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-[#58483F] sm:text-base">
              {role === "landlord"
                ? landlordHint
                : t("footerDescription")}
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {(
                role === "landlord"
                  ? ([
                      ["/rooms/create", "listRoom"],
                      ["/dashboard", "dashboard"],
                    ] as const)
                  : ([
                      ["/rooms", "rooms"],
                      ["/roommates", "roommates"],
                      ["/dna", "dna"],
                    ] as const)
              ).map(([href, key]) => (
                <Link
                  key={href}
                  href={href}
                  className="rooma-motion-press inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[#BBA28C] bg-white/50 px-4 py-2 text-sm font-semibold hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  {t(key)}
                  <Icon name="arrow" size={15} />
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="rooma-auth-form flex min-w-0 flex-col justify-center rounded-[16px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] p-6 sm:p-7">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-[10px] bg-[var(--rooma-raised)]">
            <Icon name="user" size={25} />
          </div>

          <h1 className="break-words text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            {title}
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-[color:var(--rooma-muted)] sm:text-base">
            {role === "landlord"
              ? landlordHint
              : intro}
          </p>

          <div
            id="register-account-note"
            className="mt-5 flex items-start gap-3 rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-raised)] p-4 text-sm leading-relaxed"
          >
            <Icon name="info" />

            <p>
              {tr
                ? "ROOMA hesabını oluştur. E-posta doğrulaması istenebilir."
                : "Create your ROOMA account. Email confirmation may be required."}
            </p>
          </div>

          <form
            onSubmit={submit}
            aria-describedby="register-account-note"
            aria-busy={busy}
            autoComplete="on"
            className="mt-6 grid gap-4"
          >
            <fieldset
              disabled={busy || submitted}
              className="grid min-w-0 gap-4 disabled:opacity-70"
            >
              <AuthRolePicker
                value={role}
                onChange={(value) => {
                  setRole(value);
                  clearFeedback();
                }}
              />

              <div className="grid gap-2">
                <label
                  htmlFor="rooma-register-name"
                  className="text-sm font-semibold"
                >
                  {nameLabel}
                </label>

                <div className={fieldClass}>
                  <Icon name="user" />

                  <input
                    id="rooma-register-name"
                    name="full_name"
                    dir="auto"
                    type="text"
                    autoComplete="name"
                    required
                    maxLength={100}
                    pattern={".*\\S.*"}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      clearFeedback();
                    }}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <label
                  htmlFor="rooma-register-email"
                  className="text-sm font-semibold"
                >
                  {emailLabel}
                </label>

                <div className={fieldClass}>
                  <Icon name="mail" />

                  <input
                    id="rooma-register-email"
                    name="email"
                    type="email"
                    dir="ltr"
                    autoCapitalize="none"
                    autoComplete="email"
                    spellCheck={false}
                    required
                    maxLength={254}
                    placeholder={
                      tr
                        ? "ornek@email.com"
                        : "you@example.com"
                    }
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFeedback();
                    }}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <label
                  htmlFor="rooma-register-password"
                  className="text-sm font-semibold"
                >
                  {passwordLabel}
                </label>

                <div className={fieldClass}>
                  <Icon name="lock" />

                  <input
                    id="rooma-register-password"
                    name="password"
                    type={visible ? "text" : "password"}
                    dir="ltr"
                    autoComplete="new-password"
                    spellCheck={false}
                    required
                    minLength={8}
                    maxLength={128}
                    aria-describedby="register-password-hint"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFeedback();
                    }}
                    className={inputClass}
                  />

                  <button
                    type="button"
                    onClick={() => setVisible((v) => !v)}
                    aria-label={
                      visible ? hideLabel : showLabel
                    }
                    aria-controls="rooma-register-password"
                    className="rooma-motion-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-[var(--rooma-raised)] focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    <Icon
                      name={
                        visible ? "eyeOff" : "eye"
                      }
                    />
                  </button>
                </div>

                <p
                  id="register-password-hint"
                  className="text-xs leading-relaxed text-[color:var(--rooma-muted)]"
                >
                  {tr
                    ? "En az 8 karakter kullan."
                    : "Use at least 8 characters."}
                </p>
              </div>

              <div className="grid gap-2">
                <label
                  htmlFor="rooma-register-confirm"
                  className="text-sm font-semibold"
                >
                  {confirmLabel}
                </label>

                <div
                  className={`${fieldClass} ${
                    mismatchShown
                      ? "border-[#B43C29]!"
                      : ""
                  }`}
                >
                  <Icon name="lock" />

                  <input
                    ref={confirmRef}
                    id="rooma-register-confirm"
                    name="confirm_password"
                    type={
                      confirmVisible
                        ? "text"
                        : "password"
                    }
                    dir="ltr"
                    autoComplete="new-password"
                    spellCheck={false}
                    required
                    minLength={8}
                    maxLength={128}
                    aria-invalid={mismatchShown}
                    aria-describedby={
                      mismatchShown
                        ? "register-mismatch"
                        : undefined
                    }
                    value={confirm}
                    onChange={(e) => {
                      setConfirm(e.target.value);
                      clearFeedback();
                    }}
                    className={inputClass}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setConfirmVisible((v) => !v)
                    }
                    aria-label={`${confirmLabel}: ${
                      confirmVisible
                        ? hideLabel
                        : showLabel
                    }`}
                    aria-controls="rooma-register-confirm"
                    className="rooma-motion-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-[var(--rooma-raised)] focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    <Icon
                      name={
                        confirmVisible
                          ? "eyeOff"
                          : "eye"
                      }
                    />
                  </button>
                </div>

                {mismatchShown && (
                  <p
                    id="register-mismatch"
                    role="alert"
                    className="flex items-center gap-2 text-sm font-medium text-[#9A3525]"
                  >
                    <Icon name="info" size={16} />
                    {mismatch}
                  </p>
                )}
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={busy || submitted}
              className="rooma-motion-press flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-[var(--rooma-lime)] px-5 py-3 text-center font-bold text-[color:var(--rooma-on-accent)] hover:bg-[var(--rooma-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-4 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy
                ? tr
                  ? "Hesap oluşturuluyor..."
                  : "Creating account..."
                : t("createAccount")}

              <Icon name="arrow" size={18} />
            </button>
          </form>

          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {authError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-[10px] border border-red-300 bg-red-50 p-4 text-sm leading-relaxed text-red-800"
              >
                <Icon name="info" />

                <p>{authError}</p>
              </div>
            )}

            {submitted && authNotice && (
              <div className="mt-4 flex items-start gap-2 rounded-[10px] bg-[var(--rooma-soft)] p-4 text-sm leading-relaxed">
                <Icon name="check" />

                <p>{authNotice}</p>
              </div>
            )}
          </div>

          <div className="mt-5 grid gap-3 border-t border-[var(--rooma-line)] pt-5 text-center">
            <p className="text-sm text-[color:var(--rooma-muted)]">
              {already}{" "}

              <Link
                href="/login"
                className="font-bold text-[color:var(--rooma-link)] underline decoration-transparent underline-offset-4 hover:decoration-current focus-visible:outline-2"
              >
                {t("signin")}
              </Link>
            </p>

            {submitted && (
              <Link
                href={
                  !hasSession
                    ? "/login"
                    : role === "landlord"
                      ? "/dashboard"
                      : "/rooms"
                }
                className="rooma-motion-press inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-[var(--rooma-line)] px-4 py-2 text-sm font-semibold hover:bg-[var(--rooma-raised)] focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                {!hasSession
                  ? t("signin")
                  : role === "landlord"
                    ? t("dashboard")
                    : t("rooms")}

                <Icon name="arrow" size={16} />
              </Link>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
