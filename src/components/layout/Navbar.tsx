
"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMessageNotifications } from "@/lib/useMessageNotifications";
import RoomaIcon from "@/components/ui/RoomaIcon";
import ThemePicker from "@/components/ui/ThemePicker";

import { supabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/useLanguage";
import {
  useAccountType,
  type AccountType,
} from "@/lib/useAccountType";
import { planningCopy } from "@/lib/planningCopy";
import { trustCopy } from "@/lib/trustCopy";
import { groupCopy } from "@/lib/groupCopy";
import { exchangeCopy } from "@/lib/exchangeCopy";

import type { Language } from "@/lib/i18n";
import type { MessageKey } from "@/messages/en";

type Icon =
  | "search"
  | "people"
  | "map"
  | "spark"
  | "heart"
  | "chat"
  | "compare"
  | "arrow"
  | "globe"
  | "user"
  | "menu"
  | "chevron"
  | "home"
  | "settings"
  | "plus"
  | "dashboard"
  | "compass"
  | "dna"
  | "shield";

function NavIcon({ name }: { name: Icon }) {
  return (
    <RoomaIcon
      name={
        name === "arrow"
          ? "external"
          : name === "spark"
            ? "search"
            : name
      }
    />
  );
}

type NavItem = {
  href: string;
  label:
    | MessageKey
    | "livingTools"
    | "exchange"
    | "findTogether"
    | "safety";
  icon: Icon;
};

const main: NavItem[] = [
  { href: "/rooms", label: "rooms", icon: "search" },
  { href: "/roommates", label: "roommates", icon: "people" },
  { href: "/map", label: "map", icon: "map" },
];

const discover: NavItem[] = [
  { href: "/smart-search", label: "smartSearch", icon: "spark" },
  { href: "/vibe", label: "vibe", icon: "compass" },
  { href: "/dna", label: "dna", icon: "dna" },
  { href: "/compare", label: "compare", icon: "compare" },
  { href: "/living-tools", label: "livingTools", icon: "home" },
  { href: "/exchange", label: "exchange", icon: "globe" },
  { href: "/find-together", label: "findTogether", icon: "people" },
  { href: "/#how-it-works", label: "how", icon: "arrow" },
];

const saved: NavItem[] = [
  { href: "/favorites", label: "saved", icon: "heart" },
];

const account: NavItem[] = [
  { href: "/profile", label: "profile", icon: "user" },
  { href: "/preferences", label: "preferences", icon: "settings" },
  { href: "/rooms/create", label: "listRoom", icon: "plus" },
  { href: "/dashboard", label: "dashboard", icon: "dashboard" },
  { href: "/safety", label: "safety", icon: "shield" },
];

const region: NavItem = {
  href: "/settings",
  label: "globalSettings",
  icon: "globe",
};

const messages: NavItem = {
  href: "/messages",
  label: "messages",
  icon: "chat",
};

// Hesap menüsünü profildeki hesap türüne göre uyarla.
// Oturum yoksa (null) bütün bağlantılar korunur.
// Bu yalnızca arayüz düzenidir; yetki kontrolü değildir.
function accountItems(type: AccountType): NavItem[] {
  if (type === "landlord") {
    return account.filter(
      (item) => item.href !== "/preferences"
    );
  }

  if (type === "student") {
    // Öğrencide ilan yönetimi yerine
    // oda arama ve harita bağlantıları.
    const [profile, ...rest] = account.filter(
      (item) =>
        item.href !== "/rooms/create" &&
        item.href !== "/dashboard"
    );

    return [
      profile,
      ...main.filter(
        (item) =>
          item.href === "/rooms" ||
          item.href === "/map"
      ),
      ...rest,
    ];
  }

  return account;
}

type Panel = "discover" | "account" | "mobile";

const navCopy = {
  en: ["Map", "Breadcrumb", "Room details", "Roommate profile", "Edit listing", "Conversation"],
  tr: ["Harita", "Sayfa yolu", "Oda detayları", "Ev arkadaşı profili", "İlanı düzenle", "Sohbet"],
  de: ["Karte", "Navigationspfad", "Zimmerdetails", "Mitbewohnerprofil", "Anzeige bearbeiten", "Unterhaltung"],
  es: ["Mapa", "Ruta de navegación", "Detalles de la habitación", "Perfil de compañero", "Editar anuncio", "Conversación"],
  fr: ["Carte", "Fil d’Ariane", "Détails de la chambre", "Profil du colocataire", "Modifier l’annonce", "Conversation"],
  it: ["Mappa", "Percorso di navigazione", "Dettagli della stanza", "Profilo del coinquilino", "Modifica annuncio", "Conversazione"],
  ru: ["Карта", "Путь навигации", "Описание комнаты", "Профиль соседа", "Редактировать объявление", "Переписка"],
  nb: ["Kart", "Brødsmulesti", "Romdetaljer", "Bofellerprofil", "Rediger annonse", "Samtale"],
  ar: ["الخريطة", "مسار التنقل", "تفاصيل الغرفة", "ملف رفيق السكن", "تعديل الإعلان", "المحادثة"],
  pt: ["Mapa", "Percurso de navegação", "Detalhes do quarto", "Perfil do colega de casa", "Editar anúncio", "Conversa"],
  pl: ["Mapa", "Ścieżka nawigacji", "Szczegóły pokoju", "Profil współlokatora", "Edytuj ogłoszenie", "Rozmowa"],
  nl: ["Kaart", "Broodkruimelpad", "Kamerdetails", "Profiel huisgenoot", "Advertentie bewerken", "Gesprek"],
  uk: ["Карта", "Шлях навігації", "Деталі кімнати", "Профіль співмешканця", "Редагувати оголошення", "Розмова"],
  ko: ["지도", "탐색 경로", "방 상세 정보", "룸메이트 프로필", "매물 수정", "대화"],
  hr: ["Karta", "Putanja navigacije", "Detalji sobe", "Profil cimera", "Uredi oglas", "Razgovor"],
  ja: ["地図", "パンくずリスト", "部屋の詳細", "ルームメイトのプロフィール", "掲載情報を編集", "会話"],
  zh: ["地图", "面包屑导航", "房间详情", "室友资料", "编辑房源", "会话"],
  el: ["Χάρτης", "Διαδρομή πλοήγησης", "Στοιχεία δωματίου", "Προφίλ συγκατοίκου", "Επεξεργασία αγγελίας", "Συνομιλία"],
  bg: ["Карта", "Път за навигация", "Детайли за стаята", "Профил на съквартирант", "Редактиране на обява", "Разговор"],
} as const satisfies Record<
  Language,
  readonly [string, string, string, string, string, string]
>;

const logoutCopy = {
  en: ["Sign out", "Signing out...", "Unable to sign out."],
  tr: ["Çıkış yap", "Çıkış yapılıyor...", "Çıkış yapılamadı."],
  de: ["Abmelden", "Abmeldung läuft...", "Abmeldung fehlgeschlagen."],
  es: ["Cerrar sesión", "Cerrando sesión...", "No se pudo cerrar la sesión."],
  fr: ["Se déconnecter", "Déconnexion...", "Impossible de se déconnecter."],
  it: ["Esci", "Disconnessione...", "Impossibile disconnettersi."],
  ru: ["Выйти", "Выход...", "Не удалось выйти."],
  nb: ["Logg ut", "Logger ut...", "Kunne ikke logge ut."],
  ar: ["تسجيل الخروج", "جارٍ تسجيل الخروج...", "تعذر تسجيل الخروج."],
  pt: ["Terminar sessão", "A terminar sessão...", "Não foi possível terminar a sessão."],
  pl: ["Wyloguj się", "Wylogowywanie...", "Nie udało się wylogować."],
  nl: ["Uitloggen", "Uitloggen...", "Uitloggen is mislukt."],
  uk: ["Вийти", "Вихід...", "Не вдалося вийти."],
  ko: ["로그아웃", "로그아웃 중...", "로그아웃하지 못했습니다."],
  hr: ["Odjava", "Odjava u tijeku...", "Odjava nije uspjela."],
  ja: ["ログアウト", "ログアウト中...", "ログアウトできませんでした。"],
  zh: ["退出登录", "正在退出...", "退出登录失败。"],
  el: ["Αποσύνδεση", "Αποσύνδεση...", "Η αποσύνδεση απέτυχε."],
  bg: ["Изход", "Излизане...", "Неуспешно излизане."],
} as const satisfies Record<
  Language,
  readonly [string, string, string]
>;

export default function Navbar() {
  const { locale, t } = useLanguage();

  const { unreadCount } = useMessageNotifications();

  const accountType = useAccountType();
  const accountLinks = accountItems(accountType);

  const labels = navCopy[locale];
  const logoutLabels = logoutCopy[locale];

  const pathname = usePathname() ?? "";
  const router = useRouter();

  const id = useId();

  const header = useRef<HTMLElement>(null);

  const triggers = useRef<
    Partial<Record<Panel, HTMLButtonElement | null>>
  >({});

  const [opened, setOpened] = useState<{
    panel: Panel;
    path: string;
  } | null>(null);

  const [isLoggedIn, setIsLoggedIn] =
    useState<boolean | null>(null);

  const [loggingOut, setLoggingOut] =
    useState(false);

  const [logoutError, setLogoutError] =
    useState("");

  const panel =
    opened?.path === pathname
      ? opened.panel
      : null;

  const close = () => setOpened(null);

  const toggle = (next: Panel) =>
    setOpened((current) =>
      current?.panel === next &&
      current.path === pathname
        ? null
        : {
            panel: next,
            path: pathname,
          }
    );

  const navLabel = (key: NavItem["label"]) =>
    key === "safety"
      ? trustCopy(locale).safety
      : key === "findTogether"
        ? groupCopy[locale][0]
        : key === "exchange"
          ? exchangeCopy[locale][0]
          : key === "livingTools"
            ? planningCopy[locale].title
            : key === "map"
              ? labels[0]
              : t(key);

  // Gerçek Supabase oturum durumunu takip et.
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setIsLoggedIn(Boolean(session));
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  // Gerçek oturum kapatma işlemi.
  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setLogoutError("");

    try {
      const { error } =
        await supabase.auth.signOut({
          scope: "local",
        });

      if (error) throw error;

      setIsLoggedIn(false);
      close();

      router.replace("/login");
      router.refresh();
    } catch {
      setLogoutError(logoutLabels[2]);
    } finally {
      setLoggingOut(false);
    }
  }

  function active(href: string) {
    if (href.includes("#")) return false;

    if (
      href === "/rooms" &&
      (
        pathname === "/rooms/create" ||
        /^\/rooms\/[^/]+\/edit(?:\/|$)/.test(pathname)
      )
    ) {
      return false;
    }

    return href === "/"
      ? pathname === "/"
      : pathname === href ||
          pathname.startsWith(`${href}/`);
  }

  const current = (href: string) =>
    active(href)
      ? pathname === href
        ? ("page" as const)
        : ("location" as const)
      : undefined;

  // Menü dışında tıklanınca menüyü kapat.
  useEffect(() => {
    if (!panel) return;

    function outside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !header.current?.contains(event.target)
      ) {
        setOpened(null);
      }
    }

    const desktop = window.matchMedia(
      "(min-width: 1200px)"
    );

    const resized = () => setOpened(null);

    document.addEventListener(
      "pointerdown",
      outside
    );

    desktop.addEventListener(
      "change",
      resized
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        outside
      );

      desktop.removeEventListener(
        "change",
        resized
      );
    };
  }, [panel]);

  function itemLink(
    item: NavItem,
    mobile = false
  ) {
    return (
      <Link
        key={item.href}
        href={item.href}
        className={
          mobile
            ? "rnx-mobileLink"
            : "rnx-menuLink"
        }
        aria-current={current(item.href)}
        onClick={close}
      >
        <span className="rnx-iconBubble">
          <NavIcon name={item.icon} />
        </span>

        
<span
  className="rnx-itemText"
  style={{
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
  }}
>
  {navLabel(item.label)}

  {item.href === "/messages" && unreadCount > 0 && (
    <span
      style={{
        background: "#DC2626",
        color: "#FFFFFF",
        borderRadius: "999px",
        minWidth: "20px",
        height: "20px",
        padding: "0 5px",
        fontSize: "11px",
        fontWeight: 700,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {unreadCount > 99 ? "99+" : unreadCount}
    </span>
  )}
</span>

      </Link>
    );
  }

  function authLinks() {
    if (isLoggedIn === null) {
      return null;
    }

    return (
      <>
        <div className="rnx-mobileAccount">
          {isLoggedIn ? (
            <>
              <Link
                href="/profile"
                className="rnx-signin"
                onClick={close}
              >
                {t("profile")}
              </Link>

              <button
                type="button"
                className="rnx-join"
                onClick={handleLogout}
                disabled={loggingOut}
                aria-busy={loggingOut}
              >
                {loggingOut
                  ? logoutLabels[1]
                  : logoutLabels[0]}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rnx-signin"
                onClick={close}
              >
                {t("signin")}
              </Link>

              <Link
                href="/register"
                className="rnx-join"
                onClick={close}
              >
                {t("join")}

                <NavIcon name="arrow" />
              </Link>
            </>
          )}
        </div>

        {logoutError && (
          <p
            role="alert"
            className="rnx-authError"
          >
            {logoutError}
          </p>
        )}
      </>
    );
  }

  function dropdown(
    name: Exclude<Panel, "mobile">,
    label: MessageKey,
    items: NavItem[],
    icon?: Icon
  ) {
    const shown = panel === name;
    const isAccount = name === "account";

    // Ana menüde zaten görünen bağlantılar
    // (ör. öğrenci menüsündeki Odalar/Harita)
    // hesap düğmesini seçili göstermesin.
    const selected =
      items.some(
        (item) =>
          !(isAccount && main.includes(item)) &&
          active(item.href)
      ) ||
      (
        isAccount &&
        (
          ["/login", "/register"].some(active) ||
          /^\/rooms\/[^/]+\/edit(?:\/|$)/.test(pathname)
        )
      );

    return (
      <div
        className={`rnx-group rnx-panel-${name}`}
        onBlur={(e) => {
          if (
            shown &&
            e.relatedTarget instanceof Node &&
            !e.currentTarget.contains(
              e.relatedTarget
            )
          ) {
            close();
          }
        }}
      >
        <button
          ref={(el) => {
            triggers.current[name] = el;
          }}
          type="button"
          className={
            name === "discover"
              ? "rnx-link rnx-discoverButton"
              : `rnx-iconButton ${
                  isAccount
                    ? "rnx-accountButton"
                    : ""
                }`
          }
          aria-label={t(label)}
          title={t(label)}
          aria-expanded={shown}
          aria-controls={`${id}-${name}`}
          data-active={selected || undefined}
          onClick={() => toggle(name)}
        >
          {icon && <NavIcon name={icon} />}

          {name === "discover" ? (
            <>
              <span>{t("discover")}</span>
              <NavIcon name="chevron" />
            </>
          ) : isAccount ? (
            <NavIcon name="menu" />
          ) : null}
        </button>

        <div
          id={`${id}-${name}`}
          className="rnx-popover"
          hidden={!shown}
        >
          <p className="rnx-eyebrow">
            {t(label)}
          </p>

          <div className="rnx-menuGrid">
            {items.map((item) =>
              itemLink(item)
            )}
          </div>

          {isAccount && (
            <>
              <ThemePicker compact />
              {authLinks()}
            </>
          )}
        </div>
      </div>
    );
  }

  const crumbs: {
    label: string;
    href?: string;
  }[] = [];

  const parts = pathname
    .split("/")
    .filter(Boolean);

  if (
    parts[0] === "rooms" &&
    parts.length === 2 &&
    parts[1] === "create"
  ) {
    crumbs.push(
      {
        label: t("dashboard"),
        href: "/dashboard",
      },
      {
        label: t("listRoom"),
      }
    );
  } else if (
    parts[0] === "rooms" &&
    parts.length === 3 &&
    parts[2] === "edit"
  ) {
    crumbs.push(
      {
        label: t("dashboard"),
        href: "/dashboard",
      },
      {
        label: labels[2],
        href: `/rooms/${parts[1]}`,
      },
      {
        label: labels[4],
      }
    );
  } else if (
    parts[0] === "rooms" &&
    parts.length === 2
  ) {
    crumbs.push(
      {
        label: t("rooms"),
        href: "/rooms",
      },
      {
        label: labels[2],
      }
    );
  } else if (
    parts[0] === "roommates" &&
    parts.length === 2
  ) {
    crumbs.push(
      {
        label: t("roommates"),
        href: "/roommates",
      },
      {
        label: labels[3],
      }
    );
  } else if (
    parts[0] === "messages" &&
    parts.length === 2
  ) {
    crumbs.push(
      {
        label: t("messages"),
        href: "/messages",
      },
      {
        label: labels[5],
      }
    );
  }

  return (
    <>
      <header
        lang={locale}
        ref={header}
        className="rnx-header"
        onKeyDown={(event) => {
          if (
            event.key === "Escape" &&
            panel
          ) {
            event.preventDefault();
            close();

            triggers.current[panel]?.focus();
          }
        }}
        onBlur={(e) => {
          if (
            panel &&
            e.relatedTarget instanceof Node &&
            !e.currentTarget.contains(
              e.relatedTarget
            )
          ) {
            close();
          }
        }}
      >
        <style>{styles}</style>

        <div className="rnx-shell">
          <Link
            href="/"
            dir="ltr"
            className="rnx-logo"
            aria-label={t("home")}
            onClick={close}
          >
            <span className="rnx-word">
              rooma<span>.</span>
            </span>
          </Link>

          <nav
            className="rnx-desktop"
            aria-label={t("mainNav")}
          >
            {main.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rnx-link"
                aria-current={current(item.href)}
                onClick={close}
              >
                <span>
                  {navLabel(item.label)}
                </span>
              </Link>
            ))}

            {dropdown(
              "discover",
              "discover",
              discover
            )}
          </nav>

          <nav
            className="rnx-account"
            aria-label={t("yourSpace")}
          >
            <Link
              href={region.href}
              aria-label={navLabel(region.label)}
              title={navLabel(region.label)}
              className="rnx-iconButton"
              aria-current={current(region.href)}
              onClick={close}
            >
              <NavIcon name={region.icon} />
            </Link>

            <Link
              href="/favorites"
              aria-label={t("saved")}
              title={t("saved")}
              className="rnx-iconButton"
              aria-current={current("/favorites")}
              onClick={close}
            >
              <NavIcon name="heart" />
            </Link>

            <Link
              href={messages.href}
              aria-label={navLabel(messages.label)}
              title={navLabel(messages.label)}
              className="rnx-iconButton"
              aria-current={current(messages.href)}
              onClick={close}
            >
              
<span style={{ position: "relative", display: "inline-flex" }}>
  <NavIcon name={messages.icon} />

  {unreadCount > 0 && (
    <span
      style={{
        position: "absolute",
        top: "-8px",
        right: "-10px",
        minWidth: "18px",
        height: "18px",
        padding: "0 4px",
        borderRadius: "999px",
        background: "#DC2626",
        color: "#FFFFFF",
        fontSize: "10px",
        fontWeight: 700,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        boxSizing: "border-box",
        pointerEvents: "none",
      }}
      aria-label={`${unreadCount} unread messages`}
    >
      {unreadCount > 99 ? "99+" : unreadCount}
    </span>
  )}
</span>

            </Link>

            {dropdown(
              "account",
              "yourAccount",
              accountLinks,
              "user"
            )}
          </nav>

          <button
            ref={(el) => {
              triggers.current.mobile = el;
            }}
            type="button"
            className="rnx-toggle"
            aria-expanded={panel === "mobile"}
            aria-controls={`${id}-mobile`}
            aria-label={
              panel === "mobile"
                ? t("closeNav")
                : t("openNav")
            }
            onClick={() => toggle("mobile")}
          >
            <span>
              {panel === "mobile"
                ? t("close")
                : t("menu")}
            </span>

            <span
              className="rnx-menuIcon"
              aria-hidden="true"
            >
              <i />
              <i />
            </span>
          </button>
        </div>

        <nav
          id={`${id}-mobile`}
          className="rnx-mobile"
          aria-label={t("mobileNav")}
          hidden={panel !== "mobile"}
        >
          <div className="rnx-mobileInner">
            {[
              {
                label: "findSpace",
                items: main,
              },
              {
                label: "discover",
                items: discover,
              },
              {
                label: "yourSpace",
                items: [
                  ...saved,
                  messages,
                  region,
                ],
              },
              {
                label: "account",
                items: accountLinks,
              },
            ].map((group) => (
              <div
                className="rnx-mobileGroup"
                key={group.label}
              >
                <p className="rnx-eyebrow">
                  {t(group.label as MessageKey)}
                </p>

                {group.items.map((item) =>
                  itemLink(item, true)
                )}
              </div>
            ))}

            <ThemePicker compact />

            {authLinks()}
          </div>
        </nav>
      </header>

      {crumbs.length > 0 && (
        <nav
          className="rnx-crumbs"
          aria-label={labels[1]}
          lang={locale}
        >
          <ol>
            <li>
              <Link href="/">
                {t("home")}
              </Link>
            </li>

            {crumbs.map((crumb, i) => (
              <li key={i}>
                <span
                  aria-hidden="true"
                  className="rnx-crumb-separator"
                >
                  /
                </span>

                {crumb.href ? (
                  <Link href={crumb.href}>
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page">
                    {crumb.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
    </>
  );
}

const styles = `
.rnx-header{
  --rnx-bg:var(--rooma-surface,#fff);
  --rnx-ink:var(--rooma-ink,#242424);
  --rnx-muted:var(--rooma-muted,#595959);
  --rnx-line:var(--rooma-line,#d5d2ca);
  --rnx-hover:var(--rooma-raised,#f0efea);
  --rnx-link:var(--rooma-link,#435d20);
  --rnx-focus:var(--rooma-focus,#435d20);
  --rnx-accent:var(--rooma-lime,#c8e66b);
  position:relative;
  z-index:40;
  background:var(--rnx-bg);
  color:var(--rnx-ink);
  border-block-end:1px solid var(--rnx-line);
  font-family:inherit;
}

.rnx-header *,
.rnx-header *::before,
.rnx-header *::after{
  box-sizing:border-box;
}

.rnx-header a,
.rnx-crumbs a{
  color:inherit;
  text-decoration:none;
}

.rnx-header button{
  font:inherit;
  color:inherit;
  cursor:pointer;
}

.rnx-header :is(a,button):focus-visible,
.rnx-crumbs a:focus-visible{
  outline:2px solid var(--rooma-focus,#435d20);
  outline-offset:3px;
}

.rnx-shell{
  max-width:1440px;
  margin-inline:auto;
  min-height:70px;
  padding:8px clamp(16px,3.1vw,48px);
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:16px;
}

.rnx-logo{
  display:inline-flex;
  align-items:center;
  flex:none;
  min-height:44px;
}

.rnx-word{
  font-size:clamp(1.9rem,2.4vw,2.45rem);
  line-height:1;
  letter-spacing:-.085em;
  font-weight:850;
}

.rnx-word>span{
  color:var(--rnx-link);
}

.rnx-desktop,
.rnx-account{
  display:none;
  align-items:center;
}

.rnx-desktop{
  gap:3px;
  min-width:0;
}

.rnx-link{
  position:relative;
  display:flex;
  align-items:center;
  justify-content:center;
  gap:6px;
  min-height:44px;
  padding:8px 12px;
  border:0;
  border-radius:8px;
  font-size:.875rem;
  font-weight:600;
  line-height:1.3;
  text-align:center;
  background:transparent;
  transition:background .12s;
}

.rnx-link:is([aria-current],[data-active=true]){
  color:var(--rnx-link);
}

.rnx-link:is([aria-current],[data-active=true])::after{
  content:"";
  position:absolute;
  inset-inline:12px;
  inset-block-end:3px;
  height:2px;
  background:currentColor;
}

.rnx-link[aria-expanded=true]{
  background:var(--rnx-hover);
}

.rnx-discoverButton>svg{
  width:14px;
  height:14px;
  transition:transform .12s;
}

.rnx-discoverButton[aria-expanded=true]>svg{
  transform:rotate(180deg);
}

.rnx-account{
  gap:3px;
  flex:none;
}

.rnx-group{
  position:relative;
  flex:none;
}

.rnx-iconButton{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:7px;
  width:44px;
  min-height:44px;
  border:1px solid transparent;
  border-radius:10px;
  background:transparent;
  transition:background .12s;
}

.rnx-iconButton:is(
  [aria-expanded=true],
  [aria-current],
  [data-active=true]
){
  border-color:var(--rnx-line);
  background:var(--rnx-hover);
}

.rnx-accountButton.rnx-iconButton{
  width:66px;
  margin-inline-start:6px;
  border-color:var(--rnx-line);
}

.rnx-accountButton svg:last-child{
  width:16px;
}

.rnx-popover{
  position:absolute;
  z-index:2;
  inset-block-start:calc(100% + 9px);
  inset-inline-end:0;
  width:300px;
  max-height:min(70dvh,620px);
  overflow-y:auto;
  overscroll-behavior-y:contain;
  padding:10px;
  border:1px solid var(--rnx-line);
  border-radius:14px;
  background:var(--rnx-bg);
  box-shadow:0 8px 25px #00000018;
}

.rnx-popover[hidden],
.rnx-mobile[hidden]{
  display:none;
}

.rnx-panel-discover .rnx-popover{
  width:270px;
  left:50%;
  right:auto;
  translate:-50% 0;
}

.rnx-eyebrow{
  font-size:.75rem;
  font-weight:650;
  line-height:1.4;
  color:var(--rnx-muted);
  margin:6px 8px;
}

.rnx-menuGrid{
  display:grid;
  gap:2px;
}

.rnx-menuLink,
.rnx-mobileLink{
  display:grid;
  grid-template-columns:24px minmax(0,1fr);
  align-items:center;
  gap:10px;
  min-height:44px;
  padding:7px 9px;
  border:1px solid transparent;
  border-radius:8px;
  font-size:.875rem;
  font-weight:500;
}

.rnx-iconBubble{
  display:grid;
  place-items:center;
  width:24px;
  height:24px;
  color:var(--rnx-muted);
}

.rnx-itemText{
  min-width:0;
  overflow-wrap:anywhere;
  line-height:1.4;
}

.rnx-menuLink[aria-current],
.rnx-mobileLink[aria-current]{
  background:var(--rnx-hover);
  color:var(--rnx-link);
}

.rnx-mobileAccount{
  display:grid;
  grid-template-columns:1fr 1fr;
  gap:8px;
  border-block-start:1px solid var(--rnx-line);
  padding-block-start:12px;
  margin-block-start:10px;
}

.rnx-signin,
.rnx-join,
.rnx-toggle{
  display:inline-flex;
  align-items:center;
  justify-content:center;
  gap:7px;
  min-height:44px;
  padding:8px 12px;
  border-radius:10px;
  font-size:.85rem;
  font-weight:600;
  text-align:center;
  line-height:1.35;
  overflow-wrap:anywhere;
}

.rnx-signin,
.rnx-toggle{
  border:1px solid var(--rnx-line);
  background:var(--rnx-bg);
}

.rnx-join{
  background:var(--rnx-accent);
  border:1px solid transparent;
}

.rnx-header a.rnx-join,
.rnx-header button.rnx-join{
  color:var(--rooma-on-accent,#242424);
}

.rnx-header button.rnx-join:disabled{
  opacity:.6;
  cursor:not-allowed;
}

.rnx-join svg{
  width:16px;
  height:16px;
}

.rnx-authError{
  margin-block-start:8px;
  padding:10px;
  border:1px solid #f1b5b5;
  border-radius:10px;
  background:#fff1f1;
  color:#9a2929;
  font-size:.8rem;
  line-height:1.5;
  overflow-wrap:anywhere;
}

.rnx-menuIcon{
  position:relative;
  width:20px;
  height:20px;
  flex:none;
}

.rnx-menuIcon i{
  position:absolute;
  left:1px;
  right:1px;
  height:1.7px;
  border-radius:2px;
  top:6px;
  background:currentColor;
  transition:transform .12s;
}

.rnx-menuIcon i+i{
  top:13px;
}

.rnx-toggle[aria-expanded=true] .rnx-menuIcon i:first-child{
  transform:translateY(3.5px) rotate(45deg);
}

.rnx-toggle[aria-expanded=true] .rnx-menuIcon i+i{
  transform:translateY(-3.5px) rotate(-45deg);
}

.rnx-mobile{
  max-height:70vh;
  max-height:70dvh;
  overflow-y:auto;
  overscroll-behavior-y:contain;
  -webkit-overflow-scrolling:touch;
  touch-action:pan-y pinch-zoom;
  padding:0 clamp(12px,3vw,40px) 14px;
}

.rnx-mobileInner{
  display:grid;
  gap:8px;
  padding:10px;
  border:1px solid var(--rnx-line);
  border-radius:14px;
  background:var(--rnx-bg);
}

.rnx-mobileGroup+.rnx-mobileGroup{
  border-block-start:1px solid var(--rnx-line);
  padding-block-start:8px;
}

.rnx-crumbs{
  max-width:1440px;
  margin-inline:auto;
  padding:4px clamp(16px,3.1vw,48px);
  color:var(--rooma-muted,#595959);
  font-size:.8rem;
}

.rnx-crumbs ol{
  display:flex;
  flex-wrap:wrap;
  align-items:center;
  gap:4px 9px;
  list-style:none;
  margin:0;
  padding:0;
}

.rnx-crumbs li{
  display:flex;
  align-items:center;
  gap:9px;
  min-width:0;
  max-width:100%;
  overflow-wrap:anywhere;
}

.rnx-crumbs a{
  display:inline-flex;
  align-items:center;
  min-height:44px;
}

.rnx-crumbs [aria-current]{
  color:var(--rooma-ink,#242424);
  font-weight:600;
}

.rnx-crumb-separator{
  color:var(--rooma-muted,#595959);
}

@media(min-width:1200px){
  .rnx-desktop,
  .rnx-account{
    display:flex;
  }

  .rnx-toggle,
  .rnx-mobile{
    display:none;
  }
}

@media(max-width:767px){
  .rnx-shell{
    min-height:62px;
    gap:10px;
  }

  .rnx-mobile{
    max-height:max(
      100px,
      min(
        70dvh,
        calc(
          100dvh -
          var(--rooma-dock-space,92px) -
          72px
        )
      )
    );
  }
}

@media(max-width:360px){
  .rnx-toggle>span:first-child{
    display:none;
  }

  .rnx-mobileAccount{
    grid-template-columns:1fr;
  }
}

@media(hover:hover) and (pointer:fine){
  .rnx-header :is(
    .rnx-link,
    .rnx-iconButton,
    .rnx-menuLink,
    .rnx-mobileLink,
    .rnx-signin,
    .rnx-toggle
  ):hover{
    background:var(--rnx-hover);
  }

  .rnx-join:hover{
    background:var(
      --rooma-accent-hover,
      #d6ed95
    );
  }

  .rnx-crumbs a:hover{
    text-decoration:underline;
    text-underline-offset:3px;
  }
}

@media(prefers-reduced-motion:reduce){
  .rnx-header *,
  .rnx-header *::before,
  .rnx-header *::after{
    animation:none!important;
    transition:none!important;
  }
}
`;
