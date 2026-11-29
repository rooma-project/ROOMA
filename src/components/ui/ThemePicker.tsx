"use client";
import { useId } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { useTheme } from "@/lib/useTheme";
import { themeModes, type ThemeMode } from "@/lib/theme";
import type { Language } from "@/lib/i18n";
const copy: Record<Language, readonly [string,string,string,string]> = {
 en:["Light","Dark","System","Follow your device’s appearance or choose your own."],
 tr:["Açık","Koyu","Sistem","Cihazının görünüm ayarını kullanabilir veya kendi temanı seçebilirsin."],
 de:["Hell","Dunkel","System","Übernimm die Einstellung deines Geräts oder wähle dein eigenes Design."],
 es:["Claro","Oscuro","Sistema","Usa el aspecto de tu dispositivo o elige el que prefieras."],
 fr:["Clair","Sombre","Système","Suis les réglages de ton appareil ou choisis ton propre thème."],
 it:["Chiaro","Scuro","Sistema","Segui le impostazioni del dispositivo o scegli il tema che preferisci."],
 ru:["Светлая","Тёмная","Системная","Используй настройки устройства или выбери тему самостоятельно."],
 nb:["Lys","Mørk","System","Følg innstillingene på enheten din, eller velg tema selv."],
 ar:["فاتح","داكن","النظام","استخدم إعدادات المظهر في جهازك أو اختر المظهر الذي يناسبك."],
 pt:["Claro","Escuro","Sistema","Segue as definições do dispositivo ou escolhe o teu tema."],
 pl:["Jasny","Ciemny","Systemowy","Dostosuj wygląd do ustawień urządzenia lub wybierz własny motyw."],
 nl:["Licht","Donker","Systeem","Volg de instellingen van je apparaat of kies zelf een thema."],
 uk:["Світла","Темна","Системна","Використовуй налаштування пристрою або вибери власну тему."],
 ko:["라이트","다크","시스템","기기 설정을 따르거나 원하는 테마를 선택하세요."],
 hr:["Svijetla","Tamna","Sustav","Prati postavke uređaja ili odaberi vlastitu temu."],
 ja:["ライト","ダーク","システム","端末の設定に合わせるか、好きなテーマを選べます。"],
 zh:["浅色","深色","跟随系统","跟随设备的外观设置，或选择你喜欢的主题。"],
 el:["Φωτεινό","Σκούρο","Συστήματος","Ακολούθησε τις ρυθμίσεις της συσκευής σου ή διάλεξε το θέμα σου."],
 bg:["Светла","Тъмна","Системна","Следвай настройките на устройството си или избери своя тема."],
};
function ThemeIcon({ mode }: { mode: ThemeMode }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{mode === "light" ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></> : mode === "dark" ? <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z"/> : <><rect x="3" y="3" width="18" height="13" rx="2"/><path d="M12 16v5m-5 0h10"/></>}</svg>;
}
export default function ThemePicker({ compact = false }: { compact?: boolean }) {
  const name = useId();
  const { locale, t } = useLanguage();
  const { mode, setTheme } = useTheme();
  const labels = copy[locale] ?? copy.en;
  if (compact) return <fieldset className="rooma-nav-theme"><legend className="rooma-nav-theme-title">{t("appearance")}</legend><div className="rooma-nav-theme-track" data-mode={mode}><span className="rooma-nav-theme-indicator" aria-hidden="true" />{themeModes.map((option,i)=><label className="rooma-nav-theme-choice" key={option}><input type="radio" name={name} value={option} checked={mode===option} onChange={()=>setTheme(option)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", margin: 0, zIndex: 1, cursor: "pointer", opacity: 0 }}/><ThemeIcon mode={option}/><span>{labels[i]}</span></label>)}</div></fieldset>;
  return <fieldset className="rooma-theme-picker"><legend className="sr-only">{t("appearance")}</legend><div className="rooma-theme-options">{themeModes.map((option,i)=><label className="rooma-theme-option" key={option}><input type="radio" name={name} value={option} checked={mode===option} onChange={()=>setTheme(option)}/><span className={`rooma-theme-mini rooma-theme-mini-${option}`} aria-hidden="true"><span className="rooma-mini-bar"/><span className="rooma-mini-cards"><i/><i/></span><span className="rooma-mini-button"/></span><span className="rooma-theme-option-label"><ThemeIcon mode={option}/><span>{labels[i]}</span></span></label>)}</div><p className="rooma-theme-note">{labels[3]}</p></fieldset>;
}
