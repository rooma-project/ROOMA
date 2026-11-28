"use client";
import { localizeRoomTitle, localizedPrice } from "@/lib/sampleContentCopy";

import { useLanguage } from "@/lib/useLanguage";
import { discoveryCopy } from "@/lib/discoveryCopy";
import { accountCopy } from "@/lib/accountCopy";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import type { Room } from "@/data/rooms";
type Mode = "photo" | "stories";
const control = "inline-flex min-h-11 items-center justify-center rounded-full border border-white/30 bg-[#202820] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#D4F65A] hover:text-[#202820] disabled:opacity-40 disabled:cursor-not-allowed";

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
    <section aria-label={c.stories}>
      <div className="group relative overflow-hidden rounded-[28px] bg-[#e6e8df]">
        <button type="button" className="relative block aspect-[4/3] w-full overflow-hidden text-start sm:aspect-[16/10]" aria-label={`${c.gallery}: ${localizeRoomTitle(locale, room)}`} onClick={event => open("photo", event.currentTarget)}>
          <Image src={room.image} alt={localizeRoomTitle(locale, room)} width={1000} height={750} sizes="(max-width: 1024px) 100vw, 60vw" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025] motion-reduce:transform-none motion-reduce:transition-none" />
          <span className="absolute start-4 top-4 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#202820]">{t("sampleListing")}</span>
          <span className="absolute bottom-4 end-4 flex items-center gap-2 rounded-full bg-white px-4 py-3 text-sm font-bold text-[#202820] shadow-md"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg> {c.gallery}</span>
        </button>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[#d5d8cb] bg-[#DCD6FA] p-4">
        <div><p className="text-xs font-bold uppercase tracking-widest">{c.stories}</p><p className="mt-1 text-sm">{c.storyNote}</p></div>
        <button type="button" className="min-h-11 rounded-full bg-[#202820] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#D4F65A] hover:text-[#202820]" onClick={event => open("stories", event.currentTarget)}>{c.stories} {arrow}</button>
      </div>
      <dialog ref={dialog} aria-labelledby="room-media-heading" className="rm-dialog m-auto w-[calc(100%_-_24px)] max-w-[860px] max-h-[calc(100dvh_-_24px)] overflow-auto rounded-[24px] bg-[#202820] p-4 text-white sm:p-6" onClose={() => opener.current?.focus()} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }} onKeyDown={event => { if (mode === "stories" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) { event.preventDefault(); step((event.key === "ArrowLeft" ? -1 : 1) * (dir === "rtl" ? -1 : 1)); } }}>
        <style>{`.rm-dialog::backdrop{background:rgb(16 23 17 / 83%);backdrop-filter:blur(6px)}.rm-dialog[open]{animation:rm-in .22s cubic-bezier(.2,.8,.2,1)}@keyframes rm-in{from{opacity:0;transform:translateY(12px) scale(.98)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.rm-dialog[open]{animation:none}}`}</style>
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-widest text-[#D4F65A]">{mode === "photo" ? `${c.gallery} · 1/1` : c.stories}</p><h2 id="room-media-heading" className="mt-1 text-xl font-bold">{localizeRoomTitle(locale, current)}</h2></div>
          <button type="button" className={control} onClick={() => dialog.current?.close()}>{t("close")} ×</button>
        </div>
        {mode === "stories" && <div className="my-4 flex gap-2" aria-label={c.stories}>{list.map((item, position) => <button key={item.id} type="button" aria-label={`${c.stories} ${position + 1}: ${localizeRoomTitle(locale, item)}`} aria-current={position === index ? "step" : undefined} className="flex min-h-8 flex-1 items-center" onClick={() => setIndex(position)}><span className={`h-1.5 w-full rounded-full ${position <= index ? "bg-[#D4F65A]" : "bg-white/30"}`} /></button>)}</div>}
        <div className="mt-4 overflow-hidden rounded-[18px] bg-[#101710]" key={`${mode}-${current.id}`}><Image src={current.image} alt={localizeRoomTitle(locale, current)} width={1000} height={750} sizes="(max-width: 900px) 95vw, 820px" className="max-h-[55dvh] w-full object-contain" /></div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="text-sm text-[#d9e0d5]">{mode === "stories" ? `${index + 1} / ${list.length} · ` : "1 / 1 · "}{current.location} · <bdi>{localizedPrice(locale, current.price)}</bdi> {t("monthRent")}</p>
          {mode === "stories" && <Link href={`/rooms/${current.id}`} className="rounded-full bg-[#D4F65A] px-4 py-3 text-sm font-bold text-[#202820]" onClick={() => dialog.current?.close()}>{t("viewRoom", {title:localizeRoomTitle(locale, current)})} {arrow}</Link>}
        </div>
        {mode === "stories" && <div className="mt-4 flex justify-between gap-2"><button type="button" className={control} disabled={index===0} onClick={() => step(-1)}>{dir === "rtl" ? "→" : "←"} {a.back}</button><button type="button" className={control} disabled={index===list.length-1} onClick={() => step(1)}>{a.next} {dir === "rtl" ? "←" : "→"}</button></div>}
        <p className="mt-3 text-xs text-[#d9e0d5]">{mode === "stories" ? c.storyNote : `${t("sampleListing")} · 1/1`}</p>
      </dialog>
    </section>
  );
}
