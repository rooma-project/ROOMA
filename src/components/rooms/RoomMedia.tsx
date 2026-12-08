"use client";
import { localizeRoomTitle, localizedPrice } from "@/lib/sampleContentCopy";

import { useLanguage } from "@/lib/useLanguage";
import { discoveryCopy } from "@/lib/discoveryCopy";
import { accountCopy } from "@/lib/accountCopy";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import RoomaIcon from "@/components/ui/RoomaIcon";
import type { Language } from "@/lib/i18n";
import type { Room } from "@/data/rooms";
type Mode = "photo" | "stories";
const photoNote: Record<Language,string> = {
 en:"Illustrative photo, not a verified listing image.", tr:"Temsili fotoğraf; ilana ait doğrulanmış bir görüntü değildir.", de:"Beispielfoto, kein verifiziertes Bild des Angebots.", es:"Foto ilustrativa, no verificada como imagen del anuncio.", fr:"Photo illustrative, non vérifiée comme image de l’annonce.", it:"Foto illustrativa, non verificata come immagine dell’annuncio.", ru:"Иллюстративное фото, не подтверждённое для этого объявления.", nb:"Illustrasjonsfoto, ikke et verifisert bilde av annonsen.", ar:"صورة توضيحية وليست صورة موثّقة للعقار المعروض.", pt:"Fotografia ilustrativa, não verificada como imagem do anúncio.", pl:"Zdjęcie poglądowe, niezweryfikowane jako zdjęcie ogłoszenia.", nl:"Illustratieve foto, geen geverifieerde foto van de advertentie.", uk:"Ілюстративне фото, не підтверджене для цього оголошення.", ko:"예시 사진이며 해당 매물의 실제 사진으로 확인되지 않았습니다.", hr:"Ilustrativna fotografija, nije potvrđena fotografija oglasa.", ja:"イメージ写真です。掲載物件の実際の写真として確認されたものではありません。", zh:"示意照片，未经核实为该房源的实景照片。", el:"Ενδεικτική φωτογραφία, όχι επαληθευμένη εικόνα της αγγελίας.", bg:"Илюстративна снимка, непотвърдена като снимка на обявата."
};
const control = "inline-flex min-h-11 items-center justify-center rounded-[10px] border border-white/30 bg-[#242424] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#C8E66B] hover:text-[#242424] disabled:opacity-40 disabled:cursor-not-allowed";

export default function RoomMedia({ room, allRooms }: { room: Room; allRooms: Room[] }) {
  const {locale, t, dir, arrow} = useLanguage();
  const c=discoveryCopy(locale); const a=accountCopy[locale];
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const [mode, setMode] = useState<Mode>("photo");
  const [index, setIndex] = useState(0);
  const list = allRooms.length ? allRooms : [room];
  const current = mode === "photo" ? room : list[index] ?? room;

  function open(nextMode: Mode, trigger: HTMLButtonElement) {
    if (!dialog.current || dialog.current.open) return;
    opener.current = trigger;
    setMode(nextMode);
    setIndex(Math.max(0, list.findIndex(item => item.id === room.id)));
    dialog.current.showModal();
  }
  function step(direction: number) {
    setIndex(previous => Math.max(0, Math.min(list.length - 1, previous + direction)));
  }
  return (
    <section aria-label={c.gallery}>
      <div className="relative overflow-hidden rounded-[16px] bg-[var(--rooma-raised)]">
        <button type="button" className="relative block aspect-[4/3] w-full overflow-hidden text-start sm:aspect-[16/10]" aria-label={`${c.gallery}: ${localizeRoomTitle(locale, room)}`} onClick={event => open("photo", event.currentTarget)}>
          <Image src={room.image} alt={localizeRoomTitle(locale, room)} width={1000} height={750} sizes="(max-width: 1024px) 100vw, 60vw" className="h-full w-full object-cover" />
          <span className="absolute start-4 top-4 rounded-[8px] bg-[#FFFFFF] px-3 py-2 text-xs font-semibold text-[#242424]">{t("sampleListing")}</span>
          <span className="absolute bottom-4 end-4 flex items-center gap-2 rounded-[10px] bg-[#FFFFFF] px-3 py-2.5 text-sm font-medium text-[#242424] shadow-sm"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg> {c.gallery}</span>
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--rooma-muted)]">
        <p>{photoNote[locale]}</p>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--rooma-link)] underline underline-offset-4" onClick={event => open("stories", event.currentTarget)}><RoomaIcon name="photo" size={18}/>{c.stories}</button>
      </div>
      <dialog ref={dialog} aria-labelledby="room-media-heading" className="rm-dialog m-auto w-[calc(100%_-_24px)] max-w-[1200px] max-h-[calc(100dvh_-_24px)] overflow-auto rounded-[14px] bg-[#242424] p-4 text-white sm:p-6" onClose={() => opener.current?.focus()} onClick={event => { if (event.target !== event.currentTarget) return; const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.current?.close(); }} onKeyDown={event => { if (mode === "stories" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) { event.preventDefault(); step((event.key === "ArrowLeft" ? -1 : 1) * (dir === "rtl" ? -1 : 1)); } }}>
        <style>{`.rm-dialog::backdrop{background:#000d}.rm-dialog:not([open]){display:none}body:has(.rm-dialog[open]){overflow:hidden}.rm-dialog[open]{overscroll-behavior:contain;touch-action:pan-y}.rm-dialog :is(button,a):focus-visible{outline:2px solid #C8E66B;outline-offset:3px}`}</style>
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-widest text-[#C8E66B]">{mode === "photo" ? `${c.gallery} · 1/1` : c.stories}</p><h2 id="room-media-heading" className="mt-1 text-xl font-bold">{localizeRoomTitle(locale, current)}</h2></div>
          <button type="button" className={control} onClick={() => dialog.current?.close()}>{t("close")} ×</button>
        </div>
        {mode === "stories" && <div className="my-4 flex gap-2" aria-label={c.stories}>{list.map((item, position) => <button key={item.id} type="button" aria-label={`${c.stories} ${position + 1}: ${localizeRoomTitle(locale, item)}`} aria-current={position === index ? "step" : undefined} className="flex min-h-8 flex-1 items-center" onClick={() => setIndex(position)}><span className={`h-1.5 w-full rounded-full ${position <= index ? "bg-[#C8E66B]" : "bg-white/30"}`} /></button>)}</div>}
        <div className="mt-4 overflow-hidden rounded-[10px] bg-[#171717]" key={`${mode}-${current.id}`}><Image src={current.image} alt={localizeRoomTitle(locale, current)} width={1000} height={750} sizes="(max-width: 900px) 95vw, 1120px" className="max-h-[68dvh] w-full object-contain" /></div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="text-sm text-[#d5d5d5]">{mode === "stories" ? `${index + 1} / ${list.length} · ` : "1 / 1 · "}{current.location} · <bdi>{localizedPrice(locale, current.price)}</bdi> {t("monthRent")}</p>
          {mode === "stories" && <Link href={`/rooms/${current.id}`} className="rounded-[10px] bg-[#C8E66B] px-4 py-3 text-sm font-medium text-[#242424]" onClick={() => dialog.current?.close()}>{t("viewRoom", {title:localizeRoomTitle(locale, current)})} {arrow}</Link>}
        </div>
        {mode === "stories" && <div className="mt-4 flex justify-between gap-2"><button type="button" className={control} disabled={index===0} onClick={() => step(-1)}>{dir === "rtl" ? "→" : "←"} {a.back}</button><button type="button" className={control} disabled={index===list.length-1} onClick={() => step(1)}>{a.next} {dir === "rtl" ? "←" : "→"}</button></div>}
        <p className="mt-3 text-xs text-[#d5d5d5]">{mode === "stories" ? c.storyNote : photoNote[locale]}</p>
      </dialog>
    </section>
  );
}
