"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import type { Conversation, DemoMessage } from "@/data/messages";
import { useMessages } from "@/lib/useMessages";
import { useLanguage } from "@/lib/useLanguage";
import { getLanguageInfo } from "@/lib/i18n";
import { chatCopy } from "@/lib/chatCopy";
import { toast } from "@/lib/toast";

type Copy = ReturnType<typeof chatCopy>;
const icons = {
  chat:"M21 11.5a9 9 0 0 1-9 9 9 9 0 0 1-4-.9L3 21l1.4-4.6A9 9 0 1 1 21 11.5Z",
  search:"M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm6-2 4 4",
  house:"m3 10 9-7 9 7v11h-6v-7H9v7H3Z",
  back:"M20 12H4m7-7-7 7 7 7",
  arrow:"M4 12h16m-7-7 7 7-7 7",
  send:"m3 3 18 9-18 9 4-9-4-9Zm4 9h14",
  spark:"m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z",
  info:"M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-11v6m0-10h.01",
  check:"m5 12 4 4L19 6",
} as const;
function Icon({name,size=20}:{name:keyof typeof icons;size?:number}) {
  return <svg aria-hidden="true" data-directional={name === "back" || name === "arrow" || name === "send" ? "true" : undefined} className="shrink-0" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]}/></svg>;
}
function isRoom(conversation: Conversation) { return conversation.id.startsWith("room-"); }
function displayName(conversation: Conversation, copy: Copy) {
  return isRoom(conversation) ? `${copy.landlord} · ${conversation.name.split(" · ").slice(1).join(" · ") || conversation.subtitle}` : conversation.name;
}
function initials(name: string) { return name.trim().split(/\s+/).filter(Boolean).slice(0,2).map(w=>Array.from(w)[0]).join("").toUpperCase(); }
function Avatar({conversation,large=false}:{conversation:Conversation;large?:boolean}) {
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-2xl font-extrabold text-[#202820] ${large?"h-14 w-14":"h-12 w-12"} ${isRoom(conversation)?"bg-[#CFE5F5]":"bg-[#DCD6FA]"}`}>{isRoom(conversation)?<Icon name="house" size={22}/>:initials(conversation.name)}</span>;
}
function ChatPanel({conversation,history,send,copy,locale,messagesLabel,demoLabel}:{conversation:Conversation;history:DemoMessage[];send:(id:string,text:string)=>boolean;copy:Copy;locale:string;messagesLabel:string;demoLabel:string}) {
  const [draft,setDraft]=useState("");
  const [failed,setFailed]=useState(false);
  const scrollArea=useRef<HTMLDivElement>(null);
  const input=useRef<HTMLTextAreaElement>(null);
  const time=new Intl.DateTimeFormat(locale,{hour:"2-digit",minute:"2-digit"});
  const date=new Intl.DateTimeFormat(locale,{day:"numeric",month:"short",year:"numeric"});
  const number=new Intl.NumberFormat(locale);
  const name=displayName(conversation,copy);
  const suggestion=isRoom(conversation)?copy.starterRoom:copy.starterPerson;
  const target=isRoom(conversation)?`/rooms/${conversation.id.slice(5)}`:`/roommates/${conversation.id.slice(9)}`;
  useEffect(()=>{const area=scrollArea.current;if(area && window.matchMedia("(min-width: 1024px)").matches) area.scrollTop=area.scrollHeight;},[history.length]);
  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!draft.trim()||draft.length>2000)return;
    try {
      if(send(conversation.id,draft)) {setDraft("");setFailed(false);toast.success(copy.saved);return;}
    } catch { /* unavailable browser storage or crypto */ }
    setFailed(true);toast.error(copy.failed);
  }
  return <section aria-label={`${messagesLabel} — ${name}`} className="rooma-chat-panel flex min-h-0 min-w-0 flex-col bg-white lg:h-[680px]">
    <header className="flex flex-wrap items-center gap-3 border-b border-[#D5D8CB] p-4 sm:p-5">
      <Link href="/messages" aria-label={copy.back} title={copy.back} className="rooma-motion-press grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[#D5D8CB] lg:hidden"><Icon name="back"/></Link>
      <Avatar conversation={conversation} large/>
      <div className="min-w-0 flex-1"><h2 dir="auto" className="break-words text-lg font-extrabold [overflow-wrap:anywhere]">{name}</h2><p dir="auto" className="break-words text-xs text-[#666E61]">{conversation.subtitle}</p></div>
      <Link href={target} className="rooma-motion-press inline-flex min-h-11 items-center gap-2 rounded-full border border-[#D5D8CB] px-4 py-2 text-xs font-bold hover:bg-[#EAF3CF]"><Icon name={isRoom(conversation)?"house":"arrow"} size={16}/>{isRoom(conversation)?copy.viewRoom:copy.viewProfile}</Link>
    </header>
    <div ref={scrollArea} role="log" aria-label={messagesLabel} aria-live="polite" tabIndex={0} className="rooma-chat-history min-h-[220px] space-y-3 bg-[#F3F1EB] p-4 outline-offset-[-3px] sm:p-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
      {!history.length&&<div className="grid min-h-full place-items-center"><div className="max-w-sm text-center"><span className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-3xl bg-[#DCD6FA]"><Icon name="chat" size={30}/></span><p className="text-sm font-semibold text-[#666E61]">{copy.noMessages}</p></div></div>}
      {history.map((message,index)=>{
        const mine=message.sender==="me";
        const stamp=date.format(new Date(message.sentAt));
        return <div key={message.id}>
          {(index===0||date.format(new Date(history[index-1].sentAt))!==stamp)&&<p className="my-4 text-center text-xs font-medium text-[#666E61]"><bdi className="rounded-full bg-white px-3 py-1">{stamp}</bdi></p>}
          <div className={`flex ${mine?"justify-end":"justify-start"}`}><div className={`max-w-[88%] min-w-0 rounded-[22px] px-4 py-3 sm:max-w-[78%] ${mine?"bg-[#D4F65A] [border-end-end-radius:5px]":"border border-[#D5D8CB] bg-white [border-end-start-radius:5px]"}`}>
            <p dir="auto" className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{message.text}</p>
            <p className="mt-2 text-end text-[11px] text-[#50594D]"><time dateTime={message.sentAt}><bdi>{time.format(new Date(message.sentAt))}</bdi></time></p>
          </div></div>
        </div>;
      })}
    </div>
    <form onSubmit={submit} className="shrink-0 space-y-3 border-t border-[#D5D8CB] p-4 sm:p-5">
      {!draft&&<button type="button" onClick={()=>{setDraft(suggestion);input.current?.focus();}} className="rooma-motion-press inline-flex min-h-11 max-w-full items-center gap-2 rounded-2xl bg-[#DCD6FA] px-3 py-2 text-start text-xs font-semibold" aria-label={`${copy.useStarter}: ${suggestion}`}><Icon name="spark" size={17}/><span>{suggestion}</span></button>}
      {failed&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{copy.failed}</p>}
      <div className="flex items-end gap-2">
        <label htmlFor="message-draft" className="sr-only">{copy.draft}</label>
        <textarea ref={input} id="message-draft" enterKeyHint="send" onKeyDown={e=>{if(e.key!=="Enter"||e.shiftKey||e.nativeEvent.isComposing||e.keyCode===229)return;e.preventDefault();if(!e.repeat&&draft.trim())e.currentTarget.form?.requestSubmit();}} dir="auto" rows={2} maxLength={2000} value={draft} onChange={e=>{setDraft(e.target.value);setFailed(false);}} placeholder={copy.draft} className="min-h-[56px] min-w-0 flex-1 resize-none rounded-2xl lg:resize-y border border-[#D5D8CB] bg-[#FAF7F2] px-4 py-3 text-base outline-offset-2 focus-visible:outline-[#527118]"/>
        <button type="submit" disabled={!draft.trim()} aria-label={copy.send} title={copy.send} className="rooma-motion-press flex min-h-14 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#202820] px-4 py-3 font-bold text-white hover:bg-[#3C4938] disabled:opacity-40"><Icon name="send"/><span className="hidden text-sm sm:inline">{copy.send}</span></button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#666E61]"><span className="inline-flex items-center gap-1"><Icon name="info" size={14}/>{demoLabel}</span><bdi>{number.format(draft.length)}/{number.format(2000)}</bdi></div>
    </form>
  </section>;
}

export default function MessageCenter({selectedId}:{selectedId?:string}) {
  const {conversations,messages,sendMessage,markRead,loading,error}=useMessages();
  const {locale,dir,t}=useLanguage();
  const localeTag=getLanguageInfo(locale).locale;
  const copy=chatCopy(locale);
  const [search,setSearch]=useState("");
  const [unreadOnly,setUnreadOnly]=useState(false);
  const selected=conversations.find(item=>item.id===selectedId);
  const unreadCount=(id:string)=>(messages[id]??[]).filter(m=>m.sender==="other"&&!m.read).length;
  const unread=conversations.reduce((sum,item)=>sum+unreadCount(item.id),0);
  const fold=(value:string)=>value.normalize("NFKC").toLocaleLowerCase(localeTag);
  const query=fold(search.trim());
  const visible=conversations.filter(item=>(!unreadOnly||unreadCount(item.id)>0)&&fold(`${displayName(item,copy)} ${item.name} ${item.subtitle}`).includes(query)).sort((a,b)=>(Date.parse(messages[b.id]?.at(-1)?.sentAt??"")||0)-(Date.parse(messages[a.id]?.at(-1)?.sentAt??"")||0));
  const time=new Intl.DateTimeFormat(localeTag,{hour:"2-digit",minute:"2-digit"});
  const number=new Intl.NumberFormat(localeTag);
  useEffect(()=>{if(selectedId) markRead(selectedId);},[selectedId,markRead,messages]);
  return <section dir={dir} className="mx-auto max-w-[1440px] px-4 py-6 text-[#202820] sm:px-6 md:px-12 md:py-12">
    <div className={`${selected?"hidden lg:flex":"flex"} mb-5 flex-wrap items-center justify-between gap-5 rounded-[28px] bg-[#202820] p-6 text-[#FAF7F2] sm:p-8`}>
      <div className="min-w-0 flex-1"><p className="mb-3 text-xs font-semibold text-[#D4F65A]">ROOMA / {t("messages")}</p><h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">{copy.headline}</h1><p className="mt-3 max-w-xl text-sm text-[#D0D8CB]">{copy.intro}</p></div>
      <div className="hidden h-24 w-24 shrink-0 rotate-[-7deg] place-items-center rounded-[30px] bg-[#DCD6FA] text-[#202820] sm:grid"><Icon name="chat" size={48}/></div>
    </div>
    {loading&&<p role="status" className="mb-4 rounded-2xl bg-[#FAF7F2] p-3 text-sm">{locale==="tr"?"Demo sohbetler yükleniyor...":"Loading demo conversations..."}</p>}
    {error&&<p role="alert" className="mb-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div role="note" className="mb-4 flex items-start gap-2 rounded-2xl bg-[#EAE3CF] p-3 text-xs leading-relaxed"><Icon name="info" size={17}/><p>{copy.notice}</p></div>
    <div className="rooma-chat-shell grid min-w-0 rounded-[26px] border border-[#D5D8CB] bg-white shadow-[0_12px_40px_#2028200D] lg:overflow-hidden lg:grid-cols-[minmax(270px,1fr)_minmax(0,2fr)]">
      <aside className={`${selected?"hidden lg:flex":"flex"} min-w-0 flex-col lg:h-[680px] lg:border-e lg:border-[#D5D8CB]`}>
        <div className="space-y-4 border-b border-[#D5D8CB] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-extrabold">{copy.inbox}</h2><span aria-live="polite" className="rounded-full bg-[#D4F65A] px-3 py-1 text-xs font-bold">{copy.unread}: {number.format(unread)}</span></div>
          <label className="flex min-h-12 items-center gap-2 rounded-2xl border border-[#D5D8CB] bg-[#FAF7F2] px-3 focus-within:ring-2 focus-within:ring-[#527118]"><Icon name="search" size={18}/><span className="sr-only">{copy.search}</span><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={copy.search} className="w-full min-w-0 bg-transparent py-3 text-base outline-none"/></label>
          <div className="flex flex-wrap gap-2">{[false,true].map(value=><button key={String(value)} type="button" aria-pressed={unreadOnly===value} onClick={()=>setUnreadOnly(value)} className={`rooma-motion-press min-h-11 rounded-full px-4 py-2 text-sm font-semibold ${unreadOnly===value?"bg-[#202820] text-white":"border border-[#D5D8CB] bg-[#FAF7F2]"}`}>{value?copy.unread:copy.all}</button>)}</div>
        </div>
        <nav aria-label={copy.inbox} className="min-h-0 space-y-1 p-2 lg:flex-1 lg:overflow-y-auto">
          {visible.map(item=>{const last=messages[item.id]?.at(-1);const count=unreadCount(item.id);const active=item.id===selectedId;return <Link key={item.id} href={`/messages/${item.id}`} aria-current={active?"page":undefined} className={`flex min-h-[78px] items-center gap-3 rounded-[19px] p-3 transition-colors ${active?"bg-[#EAF3CF]":"hover:bg-[#FAF7F2]"}`}>
            <Avatar conversation={item}/><div className="min-w-0 flex-1"><p dir="auto" className="truncate text-sm font-bold">{displayName(item,copy)}</p><p dir="auto" className="mt-1 truncate text-xs text-[#666E61]">{last?.text??item.subtitle}</p></div><div className="flex shrink-0 flex-col items-end gap-2">{last&&<time dateTime={last.sentAt} className="text-[11px] text-[#666E61]"><bdi>{time.format(new Date(last.sentAt))}</bdi></time>}{count>0&&<span className="rounded-full bg-[#202820] px-2 py-1 text-xs font-bold text-white" aria-label={`${copy.unread}: ${count}`}>{number.format(count)}</span>}</div>
          </Link>})}
          {!visible.length&&<p className="p-6 text-center text-sm text-[#666E61]">{copy.empty}</p>}
        </nav>
      </aside>
      {selected?<ChatPanel key={selected.id} conversation={selected} history={messages[selected.id]??[]} send={sendMessage} copy={copy} locale={localeTag} messagesLabel={t("messages")} demoLabel={t("demo")}/>:<div className="hidden min-h-[680px] flex-col items-center justify-center bg-[#FAF7F2] p-8 text-center lg:flex"><span className="mb-5 grid h-24 w-24 place-items-center rounded-[30px] bg-[#DCD6FA]"><Icon name="chat" size={44}/></span><h2 className="max-w-sm text-2xl font-extrabold">{copy.choose}</h2></div>}
    </div>
  </section>;
}
