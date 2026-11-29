'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { rooms } from '@/data/rooms';
import { useLanguage } from '@/lib/useLanguage';
import { localizeRoomTitle, localizedNumber, localizedPrice } from '@/lib/sampleContentCopy';
import { everydayThemes, everydayMetrics, type EverydayTheme } from '@/lib/everydayTokens';
import { everydayLabStyles } from './everydayLabStyles';

export default function DesignSystemPreview() {
  const { locale, dir, t } = useLanguage();
  const [theme, setTheme] = useState<EverydayTheme>('light');
  const [saved, setSaved] = useState<number[]>([]);
  const [query, setQuery] = useState('');
  const [budget, setBudget] = useState('');
  const [filter, setFilter] = useState({ query: '', budget: '' });
  const tr = locale === 'tr';
  const filtered = rooms.filter(room => {
    const value = `${room.location} ${room.title} ${localizeRoomTitle(locale, room)}`.toLocaleLowerCase(locale);
    return value.includes(filter.query.trim().toLocaleLowerCase(locale)) && (!filter.budget || room.price + room.utilities <= Number(filter.budget));
  });
  const money = (value: number) => localizedPrice(locale, value);

  return (
    <main className="el-lab" data-preview-theme={theme} lang={locale} dir={dir}>
      <style>{everydayLabStyles}</style>
      <div className="el-shell">
        <header className="el-header">
          <Link href="/" className="el-logo" aria-label={t('home')}>rooma<span className="el-dot">.</span></Link>
          <span className="el-kicker">Design Lab / V2.1</span>
          <div className="el-switch" role="group" aria-label={t('appearance')}>
            <button className="el-btn" type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>{t('lightMode')}</button>
            <button className="el-btn" type="button" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>{tr ? 'Koyu' : 'Dark'}</button>
          </div>
          <Link className="el-btn" href="/">{t('home')}</Link>
        </header>
        <div className="el-intro">
          <p className="el-kicker">01 / ROOMA Everyday Living</p>
          <h1>{tr ? 'Günlük hayat için tasarım.' : 'Design for everyday living.'}</h1>
          <p className="el-muted">{tr ? 'İç tasarım laboratuvarı. Bu önizleme diğer sayfaları, tema tercihini veya kayıtlı favorilerini değiştirmez.' : 'Internal design lab. This preview does not change other pages, theme preferences or saved favorites.'}</p>
        </div>
        <section className="el-section" aria-labelledby="el-color-title">
          <h2 id="el-color-title">02 / {tr ? 'Renk sistemi' : 'Color system'}</h2>
          <div className="el-swatches">
            {Object.entries(everydayThemes[theme]).map(([name, color]) => <div key={name} className="el-swatch"><div className="el-color" style={{backgroundColor:color}} aria-hidden="true"/><strong>{name}</strong><code>{color}</code></div>)}
          </div>
          <p className="el-muted el-note">{tr ? 'Lime yalnızca birincil eylemler ve seçili durumlarda kullanılır. Koyu temada renkli yüzeyler yerine nötr grafit.' : 'Lime is reserved for primary actions and selected states. Neutral graphite replaces tinted dark surfaces.'}</p>
        </section>
        <section className="el-section" aria-labelledby="el-type-title">
          <h2 id="el-type-title">03 / {tr ? 'Tipografi ve bileşenler' : 'Type & components'}</h2>
          <div className="el-two">
            <div className="el-panel el-stack">
              <p className="el-kicker">Geist / Display</p>
              <p style={{fontSize:'clamp(28px,4vw,40px)',lineHeight:1.12,fontWeight:700,letterSpacing:'-.04em'}}>{t('rooms')}</p>
              <h3>{t('findRoommate')}</h3>
              <p className="el-muted">{t('roomIntro')}</p>
              <p style={{fontFamily:'Georgia,serif',fontStyle:'italic',fontSize:22}}>{tr ? 'Birlikte yaşamak.' : 'Living together.'}</p>
            </div>
            <div className="el-panel el-stack">
              <h3>{tr ? 'Eylemler' : 'Actions'}</h3>
              <Link className="el-btn el-primary" href="/rooms">{t('search')}</Link>
              <Link className="el-btn" href="/roommates">{t('roommates')}</Link>
              <button className="el-btn" type="button" disabled>{t('applyCity')}</button>
              <label className="el-field">{t('location')}<input readOnly value={t('cityNeighbourhood')} /></label>
            </div>
          </div>
          <div className="el-ruler" aria-label={tr ? 'Boşluk ölçüleri, piksel' : 'Spacing scale in pixels'}>{everydayMetrics.space.map(size=><div key={size} className="el-measure"><i style={{width:size}}/><span>{size}px</span></div>)}</div>
        </section>
        <section className="el-section" aria-labelledby="el-rooms-title">
          <div className="el-row"><h2 id="el-rooms-title">04 / {t('sampleListings')}</h2><Link href="/rooms" className="el-btn">{t('allRooms')}</Link></div>
          <p className="el-muted">{tr ? 'Yalnızca mevcut örnek ilanlar. Bu alandaki filtre ve kalp kontrolleri deneme amaçlıdır.' : 'Existing sample listings only. Filters and hearts in this area are for preview testing.'}</p>
          <form className="el-panel el-search" onSubmit={event=>{event.preventDefault();setFilter({query,budget});}}>
            <label className="el-field">{t('location')}<input value={query} onChange={event=>setQuery(event.target.value)} placeholder={t('cityNeighbourhood')}/></label>
            <label className="el-field">{t('monthlyTotal')}<select value={budget} onChange={event=>setBudget(event.target.value)}><option value="">{t('anyBudget')}</option>{[15000,18000,20000].map(value=><option key={value} value={value}>{t('maxAmount',{amount:money(value)})}</option>)}</select></label>
            <button className="el-btn el-primary" type="submit">{t('search')}</button>
          </form>
          <div className="el-row"><p className="el-muted" role="status">{t(filtered.length===1?'foundRoom':'foundRooms',{count:filtered.length})}</p><button className="el-btn" type="button" onClick={()=>{setQuery('');setBudget('');setFilter({query:'',budget:''});}}>{t('resetFilters')}</button></div>
          {filtered.length===0 ? <p className="el-panel">{t('noRoomMatch')}</p> : <div className="el-cards">{filtered.map(room=>{
            const title = localizeRoomTitle(locale,room);
            const active = saved.includes(room.id);
            return <article className="el-card" key={room.id}>
              <Link href={`/rooms/${room.id}`} className="el-card-link" aria-label={t('viewRoom',{title})}>
                <div className="el-photo"><Image src={room.image} alt={title} fill sizes="(max-width: 480px) 90vw, (max-width: 760px) 45vw, 32vw"/></div>
                <h3 dir="auto">{title}</h3><p className="el-muted" dir="auto">{room.location}</p>
                <p className="el-muted">{t(room.furnished?'furnished':'unfurnished')} · <bdi>{localizedNumber(locale,room.size)} m²</bdi></p>
                <p className="el-price"><bdi>{money(room.price)}</bdi> {t('monthRent')}</p>
                <p className="el-muted">{t('estimatedTotal')}: <bdi>{money(room.price+room.utilities)}</bdi></p>
              </Link>
              <button className="el-heart" type="button" aria-pressed={active} aria-label={`${t('saveFavorite')}: ${title}`} onClick={()=>setSaved(old=>old.includes(room.id)?old.filter(id=>id!==room.id):[...old,room.id])}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill={active?'currentColor':'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78Z"/></svg></button>
            </article>;
          })}</div>}
        </section>
        <footer className="el-section el-muted">ROOMA V2.1 · Everyday Living · Design Lab</footer>
      </div>
    </main>
  );
}
