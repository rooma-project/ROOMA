"use client";
import {useId} from "react";
import {useLanguage} from "@/lib/useLanguage";

export type AuthRole = "student" | "landlord";
// Section title, student, student description, landlord, landlord description.
const copy = {
 en:["I’m using ROOMA as…","Student","Find a room or roommate","Landlord","List and manage your rooms"],
 tr:["ROOMA'yı nasıl kullanacaksın?","Öğrenci","Oda veya ev arkadaşı bul","Ev sahibi","İlan ver ve odalarını yönet"],
 de:["Ich nutze ROOMA als …","Studierende Person","Zimmer oder Mitbewohner finden","Vermieter/in","Zimmer anbieten und verwalten"],
 es:["Uso ROOMA como…","Estudiante","Buscar habitación o compañeros de piso","Propietario/a","Publicar y gestionar habitaciones"],
 fr:["J’utilise ROOMA en tant que…","Étudiant(e)","Trouver une chambre ou des colocataires","Propriétaire","Publier et gérer mes annonces"],
 it:["Uso ROOMA come…","Studente","Trova una stanza o coinquilini","Proprietario","Pubblica e gestisci le tue stanze"],
 ru:["Я использую ROOMA как…","Студент","Найти комнату или соседа","Арендодатель","Размещать объявления и управлять ими"],
 nb:["Jeg bruker ROOMA som …","Student","Finn rom eller bofeller","Utleier","Legg ut og administrer rom"],
 ar:["أستخدم ROOMA بصفتي…","طالبًا","ابحث عن غرفة أو زميل سكن","مؤجرًا","أضف إعلانات غرفك وأدرها"],
 pt:["Uso a ROOMA como…","Estudante","Encontrar quarto ou colegas de casa","Senhorio","Anunciar e gerir quartos"],
 pl:["Korzystam z ROOMA jako…","Student","Znajdź pokój lub współlokatora","Wynajmujący","Dodawaj ogłoszenia i zarządzaj nimi"],
 nl:["Ik gebruik ROOMA als…","Student","Vind een kamer of huisgenoot","Verhuurder","Plaats en beheer kamers"],
 uk:["Я користуюся ROOMA як…","Студент","Знайти кімнату або сусіда","Орендодавець","Додавати й керувати оголошеннями"],
 ko:["ROOMA 이용 목적","학생","방이나 룸메이트 찾기","임대인","방을 등록하고 관리하기"],
 hr:["Koristim ROOMU kao…","Student","Pronađi sobu ili cimera","Najmodavac","Objavi i upravljaj oglasima"],
 ja:["ROOMAの利用目的","学生","部屋やルームメイトを探す","貸主","部屋の掲載・管理"],
 zh:["我使用 ROOMA 的身份","学生","寻找房间或室友","房东","发布和管理房源"],
 el:["Χρησιμοποιώ το ROOMA ως…","Φοιτητής/τρια","Βρες δωμάτιο ή συγκάτοικο","Ιδιοκτήτης/τρια","Καταχώρισε και διαχειρίσου δωμάτια"],
 bg:["Използвам ROOMA като…","Студент","Намери стая или съквартирант","Наемодател","Публикувай и управлявай обяви"],
} as const;
export function useAuthRoleCopy(){const {locale}=useLanguage();return copy[locale];}
export default function AuthRolePicker({value,onChange}:{value:AuthRole;onChange:(role:AuthRole)=>void}){
 const id=useId();const [title,student,studentHint,landlord,landlordHint]=useAuthRoleCopy();
 return <fieldset className="rooma-auth-roles"><style>{styles}</style><legend>{title}</legend><div className="rar-grid">{([{key:'student',title:student,hint:studentHint},{key:'landlord',title:landlord,hint:landlordHint}] as const).map(role=><label className="rar-card" key={role.key} data-selected={value===role.key}><input type="radio" name={`${id}-account-role`} value={role.key} checked={value===role.key} onChange={()=>onChange(role.key)}/><span className="rar-head"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={role.key==='student'?"m2 8 10-5 10 5-10 5L2 8Zm4 2v6c4 4 8 4 12 0v-6m4-2v8":"M3 10l9-7 9 7v11H3zM9 21v-7h6v7M7 10h2m6 0h2"}/></svg><span aria-hidden="true" className="rar-radio"/></span><strong>{role.title}</strong><small>{role.hint}</small></label>)}</div></fieldset>;
}
const styles=`
.rooma-auth-roles{min-width:0;border:0;padding:0;margin:0;color:var(--rooma-ink)}
.rooma-auth-roles legend{font-size:.875rem;font-weight:600;margin-bottom:9px}
.rooma-auth-roles .rar-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.rooma-auth-roles .rar-card{position:relative;display:flex;flex-direction:column;gap:6px;min-width:0;min-height:120px;padding:13px;border:1px solid var(--rooma-control);border-radius:12px;background:var(--rooma-surface);cursor:pointer;overflow-wrap:anywhere}
.rooma-auth-roles .rar-card[data-selected=true]{border-color:var(--rooma-focus);box-shadow:inset 0 0 0 1px var(--rooma-focus);background:var(--rooma-soft)}
.rooma-auth-roles .rar-card:focus-within{outline:2px solid var(--rooma-focus);outline-offset:3px}
.rooma-auth-roles .rar-card input{position:absolute;width:1px;height:1px;opacity:0;inset-inline-start:12px;top:12px}
.rooma-auth-roles .rar-head{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:3px}
.rooma-auth-roles .rar-radio{width:17px;height:17px;flex:none;border:1px solid var(--rooma-control);border-radius:50%;background:var(--rooma-surface)}
.rooma-auth-roles [data-selected=true] .rar-radio{border:5px solid var(--rooma-focus)}
.rooma-auth-roles strong{font-size:.94rem;line-height:1.35;font-weight:650}
.rooma-auth-roles small{font-size:.78rem;line-height:1.4;color:var(--rooma-muted)}
@media(max-width:380px){.rooma-auth-roles .rar-grid{grid-template-columns:1fr}.rooma-auth-roles .rar-card{min-height:92px}}
`;
