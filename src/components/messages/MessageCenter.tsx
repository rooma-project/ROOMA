"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import Link from "next/link";
import { conversations, type Conversation, type DemoMessage } from "@/data/messages";
import { useMessages } from "@/lib/useMessages";
import { useLanguage } from "@/lib/useLanguage";
import { conversationSearchCopy } from "@/lib/conversationSearchCopy";
import type { Language } from "@/lib/i18n";
import RoomaIcon, { type RoomaIconName } from "@/components/ui/RoomaIcon";
import { getLanguageInfo } from "@/lib/i18n";
import { chatCopy } from "@/lib/chatCopy";
import { toast } from "@/lib/toast";

type Copy = ReturnType<typeof chatCopy>;
function Icon({name,size=20}:{name:RoomaIconName|"house"|"send";size?:number}) { return <RoomaIcon name={name==="house"?"home":name==="send"?"arrow":name} size={size}/>; }
function isRoom(conversation: Conversation) { return conversation.id.startsWith("room-"); }
function displayName(conversation: Conversation, copy: Copy) {
  return isRoom(conversation) ? `${copy.landlord} · ${conversation.name.split(" · ").slice(1).join(" · ") || conversation.subtitle}` : conversation.name;
}
function initials(name: string) { return name.trim().split(/\s+/).filter(Boolean).slice(0,2).map(w=>Array.from(w)[0]).join("").toUpperCase(); }
function Avatar({conversation,large=false}:{conversation:Conversation;large?:boolean}) {
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full font-medium text-[color:var(--rooma-ink)] ${large?"h-14 w-14":"h-12 w-12"} bg-[var(--rooma-raised)]`}>{isRoom(conversation)?<Icon name="house" size={22}/>:initials(conversation.name)}</span>;
}
function ChatPanel({conversation,history,send,copy,locale,language,messagesLabel,demoLabel}:{conversation:Conversation;history:DemoMessage[];send:(id:string,text:string)=>boolean;copy:Copy;locale:string;language:Language;messagesLabel:string;demoLabel:string}) {
  const [draft,setDraft]=useState("");
  const [failed,setFailed]=useState(false);
  const [messageQuery,setMessageQuery]=useState("");
  const searchCopy=conversationSearchCopy(language);
  const needle=messageQuery.trim().normalize("NFKC").toLocaleLowerCase(locale);
  const shown=needle?history.filter(m=>m.text.normalize("NFKC").toLocaleLowerCase(locale).includes(needle)):history;
  const scrollArea=useRef<HTMLDivElement>(null);
  const input=useRef<HTMLTextAreaElement>(null);
  const time=new Intl.DateTimeFormat(locale,{hour:"2-digit",minute:"2-digit"});
  const date=new Intl.DateTimeFormat(locale,{day:"numeric",month:"short",year:"numeric"});
  const number=new Intl.NumberFormat(locale);
  const name=displayName(conversation,copy);
  const suggestion=isRoom(conversation)?copy.starterRoom:copy.starterPerson;
  const target=isRoom(conversation)?`/rooms/${conversation.id.slice(5)}`:`/roommates/${conversation.id.slice(9)}`;
  useEffect(()=>{const area=scrollArea.current;if(area && window.matchMedia("(min-width: 1024px)").matches) area.scrollTop=needle?0:area.scrollHeight;},[history.length,needle]);
  function submit(event:SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!draft.trim()||draft.length>2000)return;
    try {
      if(send(conversation.id,draft)) {setDraft("");setMessageQuery("");setFailed(false);toast.success(copy.saved);return;}
    } catch { /* unavailable browser storage or crypto */ }
    setFailed(true);toast.error(copy.failed);
  }
  return <section aria-label={`${messagesLabel} — ${name}`} className="rooma-chat-panel flex min-h-0 min-w-0 flex-col bg-[var(--rooma-surface)] lg:h-[clamp(560px,76dvh,820px)]">
    <header className="flex flex-wrap items-center gap-3 border-b border-[var(--rooma-line)] p-4 sm:p-5">
      <Link href="/messages" aria-label={copy.back} title={copy.back} className="rooma-motion-press grid h-11 w-11 shrink-0 place-items-center rounded-[10px] border border-[var(--rooma-line)] lg:hidden"><Icon name="back"/></Link>
      <Avatar conversation={conversation} large/>
      <div className="min-w-0 flex-1"><h2 dir="auto" className="break-words text-lg font-semibold [overflow-wrap:anywhere]">{name}</h2><p dir="auto" className="break-words text-xs text-[color:var(--rooma-muted)]">{conversation.subtitle}</p></div>
      <Link href={target} className="rooma-motion-press inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-[var(--rooma-line)] px-4 py-2 text-xs font-bold hover:bg-[var(--rooma-soft)]"><Icon name={isRoom(conversation)?"house":"arrow"} size={16}/>{isRoom(conversation)?copy.viewRoom:copy.viewProfile}</Link>
    </header>
    <div className="border-b border-[var(--rooma-line)] px-4 py-2"><label className="flex min-h-11 items-center gap-2 rounded-[10px] border border-[var(--rooma-line)] px-3"><Icon name="search" size={18}/><span className="sr-only">{searchCopy.search}</span><input type="search" value={messageQuery} onChange={e=>setMessageQuery(e.target.value)} placeholder={searchCopy.search} className="min-w-0 flex-1 bg-transparent py-2 text-base"/></label></div>
    <div ref={scrollArea} role="log" aria-label={messagesLabel} aria-live="polite" tabIndex={0} className="rooma-chat-history min-h-[220px] space-y-3 bg-[var(--rooma-canvas)] p-4 outline-offset-[-3px] sm:p-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
      {!needle&&!history.length&&<div className="grid min-h-full place-items-center"><div className="max-w-sm text-center"><span className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-[12px] bg-[var(--rooma-raised)]"><Icon name="chat" size={30}/></span><p className="text-sm font-semibold text-[color:var(--rooma-muted)]">{copy.noMessages}</p></div></div>}
      {needle&&shown.length===0&&<p className="py-8 text-center text-sm text-[color:var(--rooma-muted)]">{searchCopy.empty}</p>}
      {shown.map((message,index)=>{
        const mine=message.sender==="me";
        const stamp=date.format(new Date(message.sentAt));
        return <div key={message.id}>
          {(index===0||date.format(new Date(shown[index-1].sentAt))!==stamp)&&<p className="my-4 text-center text-xs font-medium text-[color:var(--rooma-muted)]"><bdi className="rounded-full bg-[var(--rooma-surface)] px-3 py-1">{stamp}</bdi></p>}
          <div className={`flex ${mine?"justify-end":"justify-start"}`}><div className={`max-w-[88%] min-w-0 rounded-[12px] px-4 py-3 sm:max-w-[78%] ${mine?"bg-[var(--rooma-lime)] text-[#242424] [border-end-end-radius:5px]":"border border-[var(--rooma-line)] bg-[var(--rooma-surface)] [border-end-start-radius:5px]"}`}>
            <p dir="auto" className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{message.text}</p>
            <p className={`mt-1 text-end text-[11px] ${mine?"text-[#414A24]":"text-[color:var(--rooma-muted)]"}`}><time dateTime={message.sentAt}><bdi>{time.format(new Date(message.sentAt))}</bdi></time></p>
          </div></div>
        </div>;
      })}
    </div>
    <form onSubmit={submit} className="shrink-0 space-y-3 border-t border-[var(--rooma-line)] p-4 sm:p-5">
      {!draft&&<button type="button" onClick={()=>{setDraft(suggestion);input.current?.focus();}} className="rooma-motion-press inline-flex min-h-11 max-w-full items-center gap-2 rounded-[10px] bg-[var(--rooma-raised)] px-3 py-2 text-start text-xs font-semibold" aria-label={`${copy.useStarter}: ${suggestion}`}><Icon name="spark" size={17}/><span>{suggestion}</span></button>}
      {failed&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{copy.failed}</p>}
      <div className="flex items-end gap-2">
        <label htmlFor="message-draft" className="sr-only">{copy.draft}</label>
        <textarea ref={input} id="message-draft" enterKeyHint="send" onKeyDown={e=>{if(e.key!=="Enter"||e.shiftKey||e.nativeEvent.isComposing||e.keyCode===229)return;e.preventDefault();if(!e.repeat&&draft.trim())e.currentTarget.form?.requestSubmit();}} dir="auto" rows={2} maxLength={2000} value={draft} onChange={e=>{setDraft(e.target.value);setFailed(false);}} placeholder={copy.draft} className="min-h-[56px] min-w-0 flex-1 resize-none rounded-[10px] lg:resize-none border border-[var(--rooma-line)] bg-[var(--rooma-canvas)] px-4 py-3 text-base outline-offset-2 focus-visible:outline-[var(--rooma-focus)]"/>
        <button type="submit" disabled={!draft.trim()} aria-label={copy.send} title={copy.send} className="rooma-motion-press flex min-h-14 shrink-0 items-center justify-center gap-2 rounded-[10px] bg-[var(--rooma-lime)] px-4 py-3 font-medium text-[#242424] hover:bg-[var(--rooma-accent-hover)] disabled:opacity-40"><Icon name="send"/><span className="hidden text-sm sm:inline">{copy.send}</span></button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[color:var(--rooma-muted)]"><span className="inline-flex items-center gap-1"><Icon name="info" size={14}/>{demoLabel}</span><bdi>{number.format(draft.length)}/{number.format(2000)}</bdi></div>
    </form>
  </section>;
}

export default function MessageCenter({selectedId}:{selectedId?:string}) {
  const {messages,sendMessage,markRead}=useMessages();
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
  return <section dir={dir} className="mx-auto max-w-[1320px] px-4 py-6 text-[color:var(--rooma-ink)] sm:px-6 md:px-12 md:py-8">
    <div className={`${selected?"hidden lg:flex":"flex"} mb-4 flex-wrap items-center justify-between gap-3`}><h1 className="text-3xl font-semibold tracking-tight">{t("messages")}</h1><span className="text-sm text-[color:var(--rooma-muted)]">{t("demo")}</span></div>
    <div role="note" className="mb-4 flex items-start gap-2 rounded-[10px] bg-[var(--rooma-raised)] p-3 text-xs leading-relaxed"><Icon name="info" size={17}/><p>{copy.notice}</p></div>
    <div className="rooma-chat-shell grid min-w-0 rounded-[16px] border border-[var(--rooma-line)] bg-[var(--rooma-surface)] lg:overflow-hidden lg:grid-cols-[minmax(270px,1fr)_minmax(0,2fr)]">
      <aside className={`${selected?"hidden lg:flex":"flex"} min-w-0 flex-col lg:h-[clamp(560px,76dvh,820px)] lg:border-e lg:border-[var(--rooma-line)]`}>
        <div className="space-y-4 border-b border-[var(--rooma-line)] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-semibold">{copy.inbox}</h2><span aria-live="polite" className="rounded-[6px] bg-[var(--rooma-soft)] px-3 py-1 text-xs font-medium">{copy.unread}: {number.format(unread)}</span></div>
          <label className="flex min-h-12 items-center gap-2 rounded-[10px] border border-[var(--rooma-line)] bg-[var(--rooma-canvas)] px-3 focus-within:ring-2 focus-within:ring-[var(--rooma-focus)]"><Icon name="search" size={18}/><span className="sr-only">{copy.search}</span><input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder={copy.search} className="w-full min-w-0 bg-transparent py-3 text-base outline-none"/></label>
          <div className="flex flex-wrap gap-2">{[false,true].map(value=><button key={String(value)} type="button" aria-pressed={unreadOnly===value} onClick={()=>setUnreadOnly(value)} className={`rooma-motion-press min-h-11 rounded-[8px] px-4 py-2 text-sm font-semibold ${unreadOnly===value?"bg-[var(--rooma-ink)] text-[color:var(--rooma-canvas)]":"border border-[var(--rooma-line)] bg-[var(--rooma-canvas)]"}`}>{value?copy.unread:copy.all}</button>)}</div>
        </div>
        <nav aria-label={copy.inbox} className="min-h-0 space-y-1 p-2 lg:flex-1 lg:overflow-y-auto">
          {visible.map(item=>{const last=messages[item.id]?.at(-1);const count=unreadCount(item.id);const active=item.id===selectedId;return <Link key={item.id} href={`/messages/${item.id}`} aria-current={active?"page":undefined} className={`flex min-h-[78px] items-center gap-3 rounded-[10px] p-3 transition-colors ${active?"bg-[var(--rooma-soft)]":"hover:bg-[var(--rooma-canvas)]"}`}>
            <Avatar conversation={item}/><div className="min-w-0 flex-1"><p dir="auto" className="truncate text-sm font-bold">{displayName(item,copy)}</p><p dir="auto" className="mt-1 truncate text-xs text-[color:var(--rooma-muted)]">{last?.text??item.subtitle}</p></div><div className="flex shrink-0 flex-col items-end gap-2">{last&&<time dateTime={last.sentAt} className="text-[11px] text-[color:var(--rooma-muted)]"><bdi>{time.format(new Date(last.sentAt))}</bdi></time>}{count>0&&<span className="rounded-full bg-[var(--rooma-lime)] px-2 py-1 text-xs font-medium text-[#242424]" aria-label={`${copy.unread}: ${count}`}>{number.format(count)}</span>}</div>
          </Link>})}
          {!visible.length&&<p className="p-6 text-center text-sm text-[color:var(--rooma-muted)]">{copy.empty}</p>}
        </nav>
      </aside>
      {selected?<ChatPanel key={selected.id} conversation={selected} history={messages[selected.id]??[]} send={sendMessage} copy={copy} locale={localeTag} language={locale} messagesLabel={t("messages")} demoLabel={t("demo")}/>:<div className="hidden min-h-[480px] flex-col items-center justify-center bg-[var(--rooma-canvas)] p-8 text-center lg:flex"><span className="mb-5 grid h-24 w-24 place-items-center rounded-[14px] bg-[var(--rooma-raised)]"><Icon name="chat" size={44}/></span><h2 className="max-w-sm text-2xl font-semibold">{copy.choose}</h2></div>}
    </div>
  </section>;
}
