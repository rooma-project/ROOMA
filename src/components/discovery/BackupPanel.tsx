"use client";
import { useState, type SubmitEvent } from 'react';
import Link from 'next/link';
import DesignSelect from '@/components/ui/DesignSelect';
import DesignCalendar from '@/components/ui/DesignCalendar';
import DesignDateRange from '@/components/ui/DesignDateRange';
import RoomaIcon from '@/components/ui/RoomaIcon';
import RoomCard from '@/components/rooms/RoomCard';
import { rooms } from '@/data/rooms';
import { useLanguage } from '@/lib/useLanguage';
import { exchangeCopy } from '@/lib/exchangeCopy';
import { groupCopy } from '@/lib/groupCopy';
import { planningCopy } from '@/lib/planningCopy';
import { addMember, parseAmount, type GroupPlan } from '@/lib/groupPlan';
import { backupKinds, backupImpact, readBackup, rankCandidates, validBackup, addCandidate, type BackupKind, type BackupPlan } from '@/lib/backupPlan';
import { backupCopy } from '@/lib/backupCopy';
import type { CalendarRange } from '@/lib/calendarDate';

type Props={group:GroupPlan;sampleAllowed:boolean;onSave:(g:GroupPlan)=>boolean};
function newId(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');}
export default function BackupPanel({group,sampleAllowed,onSave}:Props){
 const {locale,t}=useLanguage(), c=backupCopy(locale), g=groupCopy[locale], e=exchangeCopy[locale], p=planningCopy[locale];
 const saved=readBackup(group.backup,group);
 const [draft,setDraft]=useState<Pick<BackupPlan,'kind'|'memberId'|'dates'>|null>(null);
 const [name,setName]=useState(''),[budget,setBudget]=useState(''),[candidateDates,setCandidateDates]=useState<CalendarRange>({start:'',end:''}),[notice,setNotice]=useState('');
 const b={...saved,...draft};
 const isDeparture=b.kind==='departure'||b.kind==='takeover';
 const impact=backupImpact(group,b), ranked=rankCandidates(group,b);
 const money=(n:number|null)=>n===null?'—':new Intl.NumberFormat(locale,{style:'currency',currency:group.currency,currencyDisplay:'code',maximumFractionDigits:2}).format(n);
 const fmt=(s:string)=>new Intl.DateTimeFormat(locale,{dateStyle:'medium',calendar:'gregory',timeZone:'UTC'}).format(new Date(`${s}T00:00:00Z`));
 const change=(next:Partial<Pick<BackupPlan,'kind'|'memberId'|'dates'>>)=>{setDraft({kind:b.kind,memberId:b.memberId,dates:b.dates,...next});setNotice('');};
 function selectKind(kind:BackupKind){change({kind,memberId:group.members[0]?.id??'',dates:{...group.dates}});}
 function persist(next:BackupPlan){if(!validBackup(group,next)){setNotice(g[20]);return false;}const ok=onSave({...group,backup:next});setNotice(ok?p.saved:p.error);if(ok)setDraft(null);return ok;}
 function submitCandidate(ev:SubmitEvent<HTMLFormElement>){ev.preventDefault();const limit=parseAmount(budget);if(limit===null){setNotice(g[20]);return;}const next=addCandidate(b,{id:newId(),name,budget:limit,dates:candidateDates});if(!next){setNotice(g[20]);return;}if(persist(next)){setName('');setBudget('');setCandidateDates({start:'',end:''});}}
 function promote(id:string){
  const result=rankCandidates(group,b).find(r=>r.candidate.id===id);
  if(!result?.eligible||isDeparture||b.kind==='cancel'||group.members.length>=group.capacity)return;
  const next=addMember(group,{id:result.candidate.id,name:result.candidate.name,budget:result.candidate.budget});
  if(!next){setNotice(g[20]);return;}
  onSave({...next,backup:{...b,candidates:b.candidates.filter(a=>a.id!==id)}});
 }
 const minBudget=impact.remaining.length?Math.min(...impact.remaining.map(m=>m.budget)):null;
 const alternatives=sampleAllowed&&impact.valid&&minBudget!==null?rooms.filter(r=>r.price+r.utilities<=minBudget).sort((a,b)=>a.price+a.utilities-b.price-b.utilities):[];
 return <section className="ft-panel rb-root" aria-labelledby="rooma-backup-title"><style>{styles}</style>
   <div className="rb-heading"><div><h2 id="rooma-backup-title"><RoomaIcon name="home"/>{c.title}</h2><p className="ft-muted">{c.notice}</p></div><span className="rb-context" dir="auto">{group.city} · <bdi>{group.currency}</bdi></span></div>
   <div className="rb-grid">
    <div className="rb-card ft-form">
     <DesignSelect label={c.scenario} icon="location" value={b.kind} options={backupKinds.map(k=>({value:k,label:c[k]}))} onChange={k=>{const kind=backupKinds.find(v=>v===k);if(kind)selectKind(kind);}}/>
     {isDeparture&&<><DesignSelect label={c.member} value={b.memberId} icon="location" options={[{value:'',label:'—'},...group.members.map(m=>({value:m.id,label:m.name}))]} onChange={memberId=>change({memberId})}/><DesignCalendar label={e[8]} value={b.dates.start} min={group.dates.start} max={group.dates.end} onChange={start=>change({dates:{start,end:group.dates.end}})}/></>}
     {b.kind==='dates'&&<DesignDateRange startLabel={e[8]} endLabel={e[9]} value={b.dates} allowSameDay={false} onChange={dates=>change({dates})}/>}
     {impact.valid&&<p className="rb-dates"><RoomaIcon name="calendar" size={18}/><bdi>{fmt(b.dates.start)} – {fmt(b.dates.end)}</bdi></p>}
     <button type="button" className="ft-primary" disabled={!impact.valid} onClick={()=>persist(b)}><RoomaIcon name="check"/>{e[13]}</button>
    </div>
    <div className="rb-card"><div className="rb-grid-stats"><div><small>{g[21]}</small><strong><bdi>{money(group.monthlyCost)}</bdi></strong></div><div><small>{g[16]}</small><strong>{impact.valid&&b.kind!=='cancel'?impact.vacancies:'—'}</strong></div><div><small>{c.before}</small><strong><bdi>{money(impact.before)}</bdi></strong></div><div><small>{c.after}</small><strong><bdi>{money(impact.after)}</bdi></strong></div><div><small>{c.replacement}</small><strong><bdi>{money(impact.replacement)}</bdi></strong></div></div>
     {impact.affordable!==null&&<p className="ft-notice"><RoomaIcon name={impact.affordable?'check':'info'}/>{impact.affordable?g[17]:g[18]}</p>}
     <p className="ft-muted">{p.costNote}</p>
    </div>
   </div>
   <div className="rb-grid rb-divider"><div className="rb-card ft-form"><h3><RoomaIcon name="people"/>{c.waitlist} · {saved.candidates.length}/30</h3><form className="ft-form" onSubmit={submitCandidate}><label>{g[5]}<input maxLength={60} dir="auto" required value={name} onChange={ev=>setName(ev.target.value)}/></label><label>{g[7]} ({group.currency})<input inputMode="decimal" maxLength={15} required value={budget} onChange={ev=>setBudget(ev.target.value)}/></label><button type="button" className="ft-button" disabled={!impact.valid} onClick={()=>setCandidateDates({...b.dates})}><RoomaIcon name="calendar"/>{c.useDates}</button><DesignDateRange startLabel={e[8]} endLabel={e[9]} value={candidateDates} allowSameDay={false} onChange={setCandidateDates}/><button type="submit" className="ft-button" disabled={!impact.valid||saved.candidates.length>=30}><RoomaIcon name="plus"/>{g[6]}</button></form></div>
    <div className="rb-card"><h3><RoomaIcon name="search"/>Replacement Match</h3>{!ranked.length&&<p className="ft-muted">{c.empty}</p>}{ranked.map(r=><article key={r.candidate.id} className="rb-candidate"><div className="rb-candidate-head"><strong dir="auto">{r.candidate.name}</strong><button type="button" className="ft-icon" aria-label={`${p.remove} ${r.candidate.name}`} disabled={!impact.valid} onClick={()=>persist({...b,candidates:b.candidates.filter(a=>a.id!==r.candidate.id)})}><RoomaIcon name="trash"/></button></div><small><bdi>{fmt(r.candidate.dates.start)} – {fmt(r.candidate.dates.end)}</bdi></small><small><bdi>{money(r.candidate.budget)}</bdi> · {c.overlap}: {r.nights??'—'}</small><p className="rb-fit" data-fit={r.eligible}><RoomaIcon name={r.eligible?'check':'info'} size={18}/>{r.eligible?c.fit:c.notFit}</p>{r.eligible&&!isDeparture&&b.kind!=='cancel'&&group.members.length<group.capacity&&<button type="button" className="ft-button" onClick={()=>promote(r.candidate.id)}><RoomaIcon name="plus"/>{g[6]}</button>}</article>)}</div>
   </div>
   <div className="rb-divider"><h3><RoomaIcon name="search"/>{c.alternatives}</h3><p className="ft-muted">{t('sampleListings')} · {g[7]}</p>{alternatives.length?<div className="ft-rooms rb-rooms">{alternatives.map(room=><RoomCard key={room.id} room={room}/>)}</div>:<p className="ft-muted">{c.noAlternatives}</p>}<Link href="/rooms" className="ft-button rb-link"><RoomaIcon name="search"/>{t('rooms')}</Link></div>
   <p className="ft-notice"><RoomaIcon name="info"/>{c.caution}</p><p role="status" className="ft-muted">{notice}</p>
 </section>;
}
const styles=`
.rb-root,.rb-card,.rb-grid,.rb-grid-stats{min-width:0;overflow-wrap:anywhere}.rb-heading,.rb-candidate-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}.rb-heading p{margin-top:6px}.rb-context{font-size:.8rem;background:var(--rooma-raised);padding:8px 12px;border-radius:10px}.rb-grid{display:grid;gap:16px;align-items:start}.rb-card{display:grid;gap:12px;border:1px solid var(--rooma-line);padding:16px;border-radius:12px;background:var(--rooma-surface)}.rb-grid-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,140px),1fr));gap:8px}.rb-grid-stats>div{display:grid;gap:5px;min-width:0;border-radius:10px;background:var(--rooma-raised);padding:12px}.rb-grid-stats small,.rb-candidate small{color:var(--rooma-muted);font-size:.8rem}.rb-grid-stats strong{font-size:1.25rem;font-weight:650;line-height:1.35}.rb-dates,.rb-fit,.rb-root h3{display:flex;align-items:center;gap:8px;min-width:0}.rb-root h3{font-weight:650;margin-bottom:4px}.rb-root svg{flex:none}.rb-dates{font-size:.85rem;color:var(--rooma-muted)}.rb-divider{border-top:1px solid var(--rooma-line);padding-top:16px}.rb-candidate{display:grid;gap:6px;border-bottom:1px solid var(--rooma-line);padding-bottom:12px;min-width:0}.rb-candidate-head{align-items:center;flex-wrap:nowrap}.rb-fit{background:var(--rooma-raised);padding:8px 10px;border-radius:8px;font-size:.8rem}.rb-fit[data-fit=true]{background:var(--rooma-soft);color:var(--rooma-link)}.rb-link{margin-top:12px}.rb-rooms{margin-top:12px}.rb-root button:disabled{opacity:.5;cursor:not-allowed}@media(min-width:850px){.rb-grid{grid-template-columns:minmax(0,1fr) minmax(0,1.2fr)}}
`;
