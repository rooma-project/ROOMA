
"use client";

import Link from "next/link";
import RoomaIcon from "@/components/ui/RoomaIcon";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/lib/useLanguage";
import { useMessageNotifications } from "@/lib/useMessageNotifications";
import {
  mobileActive,
  mobileCopy,
  mobileTabs,
} from "@/lib/mobileNav";

export default function MobileNavigation() {
  const pathname = usePathname() ?? "";
  const { locale, t } = useLanguage();
  const { unreadCount } = useMessageNotifications();
  const labels = mobileCopy[locale];

  return (
    <nav
      className="rooma-mobile-dock"
      aria-label={t("mobileNav")}
      lang={locale}
    >
      {mobileTabs.map((tab, index) => {
        const active = mobileActive(pathname, tab.href);

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={
              active
                ? pathname === tab.href
                  ? "page"
                  : "location"
                : undefined
            }
            aria-label={labels[index]}
            className="rooma-dock-link"
          >
            <span
              className="rooma-dock-icon"
              style={{ position: "relative" }}
            >
              <RoomaIcon name={tab.icon} size={21} />

              {tab.href === "/messages" &&
                unreadCount > 0 && (
                  <span
                    style={{
                      position: "absolute",
                      top: "-7px",
                      right: "-9px",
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
                    {unreadCount > 99
                      ? "99+"
                      : unreadCount}
                  </span>
                )}
            </span>

            <span className="rooma-dock-label">
              {labels[index]}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
