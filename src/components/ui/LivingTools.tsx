"use client";
import { useState } from "react";
import Link from "next/link";
import { rooms } from "@/data/rooms";
import { useLanguage } from "@/lib/useLanguage";
import { useRegion } from "@/lib/useRegion";
import { SAMPLE_MARKET_ID } from "@/lib/markets";
import { localizeRoomTitle, localizedPrice, localizedNumber } from "@/lib/sampleContentCopy";
import { planningCopy } from "@/lib/planningCopy";
import { usePlanning, toggleTask, clearTasks, splitCosts, type TaskId } from "@/lib/planningStore";
import DesignSelect from "@/components/ui/DesignSelect";
import RoomaIcon from "@/components/ui/RoomaIcon";

export default function LivingTools(){
 const {locale,dir,t}=useLanguage(), c=planningCopy[locale], region=useRegion(), state=usePlanning();
 const [roomId,setRoomId]=useState(String(rooms[0].id));
 const [people,setPeople]=useState("2"),[months,setMonths]=useState("4");
 const [ids,setIds]=useState<number[]>([]),[status,setStatus]=useState(""),[copiedText,setCopiedText]=useState("");
 const room=rooms.find(r=>String(r.id)===roomId)??rooms[0];
 const result=splitCosts(room.price,room.utilities,Number(people),Number(months));
 const available=region.ready&&region.market?.id===SAMPLE_MARKET_ID;
 const task=(id:TaskId,label:string)=><label key={id} className="lt-task"><input type="checkbox" checked={state.tasks.includes(id)} onChange={()=>setStatus(toggleTask(id)?c.saved:c.error)}/><span>{label}</span></label>;
 const selected=rooms.filter(r=>ids.includes(r.id));
 const shareText=copiedText || selected.map(r=>`${localizeRoomTitle(locale,r)} — ${r.location} — ${localizedPrice(locale,r.price+r.utilities)} (${t("estimatedTotal")})`).join("\n");
 async function copyList(){if(!selected.length)return;const text=`ROOMA · ${t("sampleListings")}\n`+selected.map(r=>`${localizeRoomTitle(locale,r)} — ${r.location}\n${window.location.origin}/rooms/${r.id}`).join("\n\n");setCopiedText(text);try{await navigator.clipboard.writeText(text);setStatus(c.copied);}catch{setStatus(c.copyFallback);}}
 return <main id="main-content" className="lt-root" lang={locale} dir={dir}><style>{styles}</style>
  <header className="lt-head"><h1>{c.title}</h1><p>{c.localOnly}</p></header>
  <nav className="lt-nav" aria-label={c.title}><Link href="/rooms"><RoomaIcon name="search"/>{c.savedSearches}</Link><Link href="/roommates"><RoomaIcon name="people"/>{t("roommates")}</Link><Link href="/compare"><RoomaIcon name="compare"/>{t("compare")}</Link><Link href="/vibe"><RoomaIcon name="compass"/>{t("vibe")}</Link></nav>
  <div className="lt-grid">
  {available ? <><section className="lt-panel"><h2>{c.split}</h2><p>{t("sampleListings")} · TRY · {t("rentUtilities")}</p><DesignSelect label={t("rooms")} value={roomId} options={rooms.map(r=>({value:String(r.id),label:localizeRoomTitle(locale,r)}))} onChange={setRoomId} icon="location"/><div className="lt-fields"><DesignSelect label={c.people} value={people} options={Array.from({length:8},(_,i)=>({value:String(i+1),label:localizedNumber(locale,i+1)}))} onChange={setPeople} icon="wallet"/><DesignSelect label={c.months} value={months} options={Array.from({length:12},(_,i)=>({value:String(i+1),label:localizedNumber(locale,i+1)}))} onChange={setMonths} icon="wallet"/></div>{result&&<dl className="lt-cost"><div><dt>{t("estimatedTotal")}</dt><dd><bdi>{localizedPrice(locale,result.monthly)}</bdi></dd></div><div><dt>{c.perPerson}</dt><dd><bdi>{localizedPrice(locale,result.perPerson)}</bdi></dd></div><div><dt>{c.stay}</dt><dd><bdi>{localizedPrice(locale,result.stay)}</bdi></dd></div></dl>}<p>{c.costNote}</p><Link href={`/rooms/${room.id}`}>{t("rooms")} <RoomaIcon name="arrow" size={16}/></Link></section>
  <section className="lt-panel"><h2>{c.shortlist}</h2><p>{c.shareNote}</p>{rooms.map(r=><label className="lt-task" key={r.id}><input type="checkbox" checked={ids.includes(r.id)} onChange={()=>{setCopiedText("");setIds(old=>old.includes(r.id)?old.filter(n=>n!==r.id):[...old,r.id]);}}/><span>{localizeRoomTitle(locale,r)}<small><bdi>{r.location}</bdi></small></span></label>)}<textarea aria-label={c.shortlist} rows={4} value={shareText} readOnly/><button className="lt-primary" type="button" disabled={!selected.length} onClick={copyList}>{c.copy}</button><Link href="/messages"><RoomaIcon name="chat" size={18}/>{t("messages")}</Link></section></> : <section className="lt-panel"><p>{region.ready?t("noCityListings",{city:region.city||t("yourRegion")}):t("checkingRegion")}</p><Link href="/cities">{t("region")}</Link></section>}
  <section className="lt-panel"><h2>{c.moveIn}</h2><p>{localizedNumber(locale,state.tasks.filter(id=>["rules","cleaning","bills","keys"].includes(id)).length)} / 4</p>{task("rules",c.taskRules)}{task("cleaning",c.taskCleaning)}{task("bills",c.taskBills)}{task("keys",c.taskKeys)}</section>
  <section className="lt-panel"><h2>{c.safety}</h2><p>{c.warning}</p>{task("verify",c.taskVerify)}{task("visit",c.taskVisit)}{task("terms",c.taskTerms)}</section>
  </div><div className="lt-actions"><button type="button" onClick={()=>setStatus(clearTasks()?c.saved:c.error)}>{c.reset}</button><p role="status" aria-live="polite">{status}</p></div>
 </main>;
}
const styles=`
.lt-root .rh-select{position:relative;display:grid;gap:6px;min-width:0;align-self:stretch}
.lt-root .rh-select[data-open=true]{z-index:5}
.lt-root .rh-selectLabel{font-size:.85rem;font-weight:600;color:var(--rooma-muted);overflow-wrap:anywhere}
.lt-root .rh-selectTrigger{display:grid;grid-template-columns:20px minmax(0,1fr) 16px;align-items:center;gap:10px;width:100%;min-height:48px;padding:10px 12px;border:1px solid var(--rooma-control);border-radius:10px;background:var(--rooma-canvas);color:var(--rooma-ink);text-align:start;font:inherit;font-weight:550;cursor:pointer;transition:background-color 120ms,border-color 120ms}
.lt-root .rh-selectTrigger:hover{background:var(--rooma-raised)}
.lt-root .rh-select[data-open=true] .rh-selectTrigger{border-color:var(--rooma-link);background:var(--rooma-surface)}
.lt-root .rh-selectIcon,.lt-root .rh-selectChevron{color:var(--rooma-muted);flex:none}
.lt-root .rh-selectChevron{transition:transform 120ms ease}
.lt-root .rh-select[data-open=true] .rh-selectChevron{transform:rotate(180deg)}
.lt-root .rh-selectValue{min-width:0;overflow-wrap:anywhere;font-size:.95rem;line-height:1.35}
.lt-root .rh-selectMenu{position:absolute;inset-inline:0;inset-block-start:calc(100% + 6px);z-index:10;padding:5px;max-height:min(290px,45vh);overflow-y:auto;overscroll-behavior-y:contain;touch-action:pan-y;-webkit-overflow-scrolling:touch;border:1px solid var(--rooma-line);border-radius:12px;background:var(--rooma-surface);color:var(--rooma-ink);box-shadow:0 8px 24px #0002;scrollbar-width:thin}
.lt-root .rh-selectMenu[hidden]{display:none!important}
.lt-root .rh-selectOption{display:grid;grid-template-columns:minmax(0,1fr) 20px;align-items:center;gap:8px;min-height:46px;padding:9px 10px;border-radius:7px;cursor:pointer;touch-action:pan-y;color:var(--rooma-ink)}
.lt-root .rh-selectOption[data-active=true],.lt-root .rh-selectOption[aria-selected=true]{background:var(--rooma-soft)}
.lt-root .rh-optionCopy{min-width:0;display:grid;gap:2px;overflow-wrap:anywhere}
.lt-root .rh-optionCopy strong{font-size:.9rem;font-weight:550;line-height:1.4}
.lt-root .rh-optionCopy small{font-size:.75rem;color:var(--rooma-muted)}
.lt-root .rh-optionCheck{display:grid;place-items:center;background:transparent!important;color:var(--rooma-link)!important;width:20px;height:20px}

.lt-root{width:min(100%,1180px);margin-inline:auto;padding:32px clamp(16px,3vw,40px) 56px;color:var(--rooma-ink,#242424);overflow-wrap:anywhere}.lt-root *{box-sizing:border-box}.lt-root h1{font-size:clamp(28px,4vw,44px);font-weight:700;line-height:1.12;letter-spacing:-.035em}.lt-root h2{font-size:21px;font-weight:650;line-height:1.3}.lt-root p,.lt-root small{color:var(--rooma-muted,#595959);font-size:14px;line-height:1.5}.lt-head{display:grid;gap:8px;margin-bottom:24px}.lt-nav{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:24px}.lt-nav a,.lt-actions button,.lt-panel>button{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;border:1px solid var(--rooma-line,#d5d2ca);border-radius:10px;padding:9px 14px;background:var(--rooma-surface,#fff);color:var(--rooma-ink,#242424);font:inherit;font-size:14px;text-decoration:none}.lt-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.lt-panel{min-width:0;display:grid;align-content:start;gap:14px;padding:24px;border:1px solid var(--rooma-line,#d5d2ca);border-radius:16px;background:var(--rooma-surface,#fff)}.lt-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.lt-cost{display:grid;gap:10px}.lt-cost>div{display:flex;align-items:baseline;justify-content:space-between;gap:12px;border-bottom:1px solid var(--rooma-line,#d5d2ca);padding-block:8px}.lt-cost dt{font-size:14px;color:var(--rooma-muted,#595959)}.lt-cost dd{font-weight:650;font-variant-numeric:tabular-nums;text-align:end}.lt-task{display:flex;align-items:center;gap:12px;min-height:44px;padding:8px 0;border-bottom:1px solid var(--rooma-line,#d5d2ca);font-size:14px;cursor:pointer}.lt-task input{width:20px;height:20px;flex:none;accent-color:#78983f}.lt-task small{display:block}.lt-panel textarea{width:100%;resize:vertical;min-height:100px;border:1px solid var(--rooma-line,#d5d2ca);border-radius:10px;background:var(--rooma-canvas,#f7f6f2);color:inherit;padding:12px;font:inherit;font-size:14px}.lt-panel>button.lt-primary{background:#c8e66b;color:#242424;border-color:transparent;font-weight:600}.lt-panel button:disabled{opacity:.5;cursor:not-allowed}.lt-panel>a{display:inline-flex;align-items:center;gap:6px;min-height:44px;color:var(--rooma-link,#435d20);text-decoration:underline;font-size:14px}.lt-actions{display:flex;align-items:center;flex-wrap:wrap;gap:12px;margin-top:20px}.lt-root :is(a,button,input,textarea):focus-visible{outline:2px solid var(--rooma-focus,#435d20);outline-offset:3px}@media(max-width:760px){.lt-grid{grid-template-columns:1fr}.lt-panel{padding:16px}.lt-root{padding-block:20px 36px}}`;
