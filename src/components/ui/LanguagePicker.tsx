"use client";

import { useId, useState } from "react";
import { supportedLanguages } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";

const aliases: Record<(typeof supportedLanguages)[number]["code"], string> = {
  "en": "English İngilizce",
  "tr": "Turkish Türkçe",
  "de": "German Almanca",
  "es": "Spanish İspanyolca",
  "fr": "French Fransızca",
  "it": "Italian İtalyanca",
  "ru": "Russian Rusça",
  "nb": "Norwegian Norveççe Bokmål",
  "ar": "Arabic Arapça",
  "pt": "Portuguese Portekizce",
  "pl": "Polish Lehçe",
  "nl": "Dutch Hollandaca Felemenkçe",
  "uk": "Ukrainian Ukraynaca",
  "ko": "Korean Korece",
  "hr": "Croatian Hırvatça",
  "ja": "Japanese Japonca",
  "zh": "Chinese Mandarin Çince Simplified Chinese",
  "el": "Greek Yunanca",
  "bg": "Bulgarian Bulgarca"
};

function normalize(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
}

export default function LanguagePicker() {
  const { locale, t, setLanguage } = useLanguage();
  const [query, setQuery] = useState("");
  const id = useId();
  const term = normalize(query.trim());
  const matches = supportedLanguages.filter(language =>
    normalize(`${language.name} ${language.code} ${language.locale} ${aliases[language.code]}`).includes(term)
  );
  return (
    <div className="rlp-picker" lang={locale}>
      <style>{styles}</style>
      <div className="rlp-title">
        <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>
        {t("language")}
      </div>
      <label className="rlp-search" htmlFor={id}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>
        <input id={id} type="search" dir="auto" aria-label={t("languageSearch")} placeholder={t("languageSearch")} value={query} onChange={event => setQuery(event.target.value)} autoComplete="off" />
      </label>
      <div className="rlp-options" role="group" aria-label={t("language")}>
        {matches.map(language => (
          <button key={language.code} type="button" lang={language.locale} aria-pressed={locale === language.code} onClick={() => { setLanguage(language.code); setQuery(""); }}>
            <bdi dir={language.dir}>{language.name}</bdi>
            {locale === language.code && <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 4 4L19 6"/></svg>}
          </button>
        ))}
        {matches.length === 0 && <p role="status">{t("noLanguages")}</p>}
      </div>
      <p>{t("languageNote")}</p>
    </div>
  );
}

const styles = `
.rlp-picker{margin-block:8px;padding:8px 0;color:var(--rooma-ink);min-width:0;}
.rlp-title{display:flex;align-items:center;gap:8px;font-size:.85rem;font-weight:700;margin-bottom:10px;}
.rlp-search{display:flex;align-items:center;gap:10px;padding:0 13px;min-height:46px;border:1px solid var(--rooma-line);border-radius:10px;background:var(--rooma-canvas);color:var(--rooma-muted);}
.rlp-search:focus-within{outline:2px solid var(--rooma-focus);outline-offset:2px;}
.rlp-search input{min-width:0;width:100%;background:transparent;border:0;color:var(--rooma-ink);font:inherit;font-size:.9rem;outline:none;padding-block:10px;}
.rlp-search input:focus-visible{outline:none;}
.rlp-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:12px;max-height: min(320px,45vh);overflow:auto;touch-action:pan-y;padding:3px;}
.rlp-options button{display:flex;align-items:center;justify-content:space-between;text-align:start;gap:8px;min-height:48px;padding:10px 13px;border:1px solid var(--rooma-line);border-radius:10px;background:var(--rooma-surface);color:var(--rooma-ink);font:inherit;font-size:.9rem;cursor:pointer;transition:background .18s,border-color .18s,transform .18s;}
.rlp-options button:hover{background:var(--rooma-canvas);}
.rlp-options button[aria-pressed=true]{background:var(--rooma-soft);border-color:var(--rooma-focus);font-weight:700;}
.rlp-options button:active{transform:none;}
.rlp-options button:focus-visible{outline:2px solid var(--rooma-ink);outline-offset:2px;}
.rlp-options button svg{flex-shrink:0;}
.rlp-options button bdi{min-width:0;overflow-wrap:anywhere;}
.rlp-picker p{font-size:.78rem;line-height:1.6;color:var(--rooma-muted);margin:12px 0 0;}
.rlp-options p{grid-column:1/-1;}
@media(max-width:380px){.rlp-options{grid-template-columns:1fr;}}
@media(prefers-reduced-motion:reduce){.rlp-options button{transition:none;}.rlp-options button:active{transform:none;}}
`;
