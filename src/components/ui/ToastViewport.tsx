"use client";

import RoomaIcon from "@/components/ui/RoomaIcon";
import { useLanguage } from "@/lib/useLanguage";
import { useSyncExternalStore } from "react";
import { dismissToast, getServerToasts, getToasts, subscribeToasts, type ToastKind } from "@/lib/toast";

const notifications = {en:"Notifications",tr:"Bildirimler",de:"Benachrichtigungen",es:"Notificaciones",fr:"Notifications",it:"Notifiche",ru:"Уведомления",nb:"Varsler",ar:"الإشعارات",pt:"Notificações",pl:"Powiadomienia",nl:"Meldingen",uk:"Сповіщення",ko:"알림",hr:"Obavijesti",ja:"通知",zh:"通知",el:"Ειδοποιήσεις",bg:"Известия"} as const;

const styles: Record<ToastKind, { panel: string; icon: string; detail: string; symbol: "check" | "info" | "x" }> = {
  success: { panel: "bg-white text-foreground border-border", icon: "bg-[#D4F65A] text-[#202820]", detail: "text-muted", symbol: "check" },
  info: { panel: "bg-[var(--rooma-surface)] text-[color:var(--rooma-ink)] border-[var(--rooma-line)]", icon: "bg-[#D4F65A] text-[#202820]", detail: "text-[color:var(--rooma-muted)]", symbol: "info" },
  error: { panel: "bg-white text-foreground border-red-200", icon: "bg-red-100 text-red-800", detail: "text-muted", symbol: "info" },
};

export default function ToastViewport() {
  const { t, locale } = useLanguage();
  const notices = useSyncExternalStore(subscribeToasts, getToasts, getServerToasts);

  return (
    <section aria-label={notifications[locale]} className="rooma-toast-viewport pointer-events-none fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[9999] flex max-h-[80vh] flex-col gap-3 overflow-y-auto sm:left-auto sm:w-[380px]">
      {notices.map((notice) => {
        const style = styles[notice.kind];
        return (
          <div key={notice.id} className={`rooma-motion-toast pointer-events-auto flex items-start gap-3 rounded-[12px] border p-4 shadow-md ${style.panel}`}>
            <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${style.icon}`}><RoomaIcon name={style.symbol}/></span>
            <div role={notice.kind === "error" ? "alert" : "status"} className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              <p className="text-sm font-bold">{notice.title}</p>
              {notice.description && <p className={`mt-1 text-xs leading-relaxed ${style.detail}`}>{notice.description}</p>}
            </div>
            <button type="button" aria-label={`${t("close")}: ${notice.title}`} onClick={() => dismissToast(notice.id)} className="rooma-motion-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xl opacity-70 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2"><RoomaIcon name="x"/></button>
          </div>
        );
      })}
    </section>
  );
}
