"use client";

import { useState } from "react";
import Link from "next/link";
import { useSavedPreferences } from "@/lib/useSavedPreferences";
import { createLivingDna, type LivingDna } from "@/lib/livingDna";
import { toast } from "@/lib/toast";
import { useLanguage } from "@/lib/useLanguage";
import { dnaCopy, type DnaCopy } from "@/lib/dnaCopy";

function downloadCard(dna: LivingDna, copy: DnaCopy, dir: "ltr" | "rtl"): Promise<void> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080; canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) { reject(new Error("Canvas unavailable")); return; }
    ctx.fillStyle = "#202820"; ctx.fillRect(0, 0, 1080, 1350);
    ctx.direction = dir;
    ctx.textAlign = dir === "rtl" ? "right" : "left";
    const start = dir === "rtl" ? 1000 : 80;
    ctx.fillStyle = "#D4F65A"; ctx.font = "bold 54px Arial"; ctx.fillText("rooma. DNA", start, 112);
    ctx.font = "24px Arial"; ctx.fillStyle = "#D9E0D5"; ctx.fillText(copy.profile, start, 165, 920);
    ctx.save(); ctx.translate(540, 465); ctx.scale(3, 3);
    for (const ring of dna.rings) { ctx.beginPath(); ctx.ellipse(0, 0, ring.rx, ring.ry, ring.angle * Math.PI / 180, 0, 2 * Math.PI); ctx.strokeStyle = ring.color; ctx.lineWidth = 1.3; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fillStyle = dna.color; ctx.fill(); ctx.restore();
    ctx.fillStyle = dna.color; ctx.font = "bold 27px Arial"; ctx.fillText(copy.style, start, 795, 920);
    ctx.fillStyle = "#FAF7F2"; ctx.font = "bold 55px Arial"; ctx.fillText(dna.title, start, 870, 920);
    dna.traits.forEach((trait, i) => {
      const x = 80 + (dir === "rtl" ? 1 - (i % 2) : i % 2) * 470; const y = 935 + Math.floor(i / 2) * 92;
      ctx.fillStyle = "#354235"; ctx.fillRect(x, y, 450, 68);
      ctx.font = "bold 29px Arial"; ctx.fillStyle = "#FAF7F2"; ctx.fillText(trait.label, dir === "rtl" ? x + 432 : x + 18, y + 44, 414);
    });
    ctx.strokeStyle = "#52604D"; ctx.beginPath(); ctx.moveTo(80, 1160); ctx.lineTo(1000, 1160); ctx.stroke();
    ctx.font = "28px Arial"; ctx.fillStyle = "#D4F65A"; ctx.fillText(copy.tagline, start, 1212, 920);
    ctx.font = "22px Arial"; ctx.fillStyle = "#D9E0D5"; ctx.fillText(copy.disclaimer, start, 1260, 920);
    canvas.toBlob(blob => {
      if (!blob) { reject(new Error("Could not generate PNG")); return; }
      const url = URL.createObjectURL(blob); const anchor = document.createElement("a");
      anchor.href = url; anchor.download = "rooma-living-dna.png"; document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500); resolve();
    }, "image/png");
  });
}

export default function LivingDnaCard() {
  const { locale, dir, arrow } = useLanguage();
  const c = dnaCopy[locale];
  const preferences = useSavedPreferences();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const dna = preferences ? createLivingDna(preferences, locale) : null;
  async function save() {
    if (!dna || busy) return;
    setBusy(true); setError(false);
    try { await downloadCard(dna, c, dir); toast.success(c.ready, c.requested); }
    catch { setError(true); }
    finally { setBusy(false); }
  }
  return <div className="rd-wrap" lang={locale} dir={dir}>
    <style>{styles}</style>
    <div className="rd-intro"><span className="rd-kicker">✳ / ROOMA DNA</span><h1>{c.headline1}<br/><em>{c.headline2}</em></h1><p>{c.intro}</p></div>
    {dna ? <div className="rd-grid">
      <article className="rd-card" aria-label={c.profile}>
        <div className="rd-top"><strong>rooma. DNA</strong><span>{c.profile}</span></div>
        <svg className="rd-art" aria-hidden="true" viewBox="0 0 220 220"><g className="rd-orbit">{dna.rings.map((ring,i)=><ellipse key={i} cx="110" cy="110" rx={ring.rx} ry={ring.ry} transform={`rotate(${ring.angle} 110 110)`} stroke={ring.color} fill="none" strokeWidth="1.25" />)}</g><circle cx="110" cy="110" r="13" fill={dna.color}/></svg>
        <span className="rd-kicker" style={{color:dna.color}}>{c.style}</span><h2>{dna.title}</h2><p>{dna.description}</p>
        <ul className="rd-traits">{dna.traits.map(trait=><li key={trait.key}>{trait.label}</li>)}</ul>
        <div className="rd-end">{c.tagline} <span>✳</span></div>
      </article>
      <aside className="rd-side"><span className="rd-kicker">01 / {c.profile}</span><h2>{c.based}</h2><p>{c.explanation}</p><button type="button" className="rd-btn rd-primary" onClick={save} disabled={busy}>{busy?c.busy:`${c.download} ↓`}</button>{error&&<p role="alert">{c.error}</p>}<Link className="rd-btn rd-secondary" href="/preferences">{c.edit} {arrow}</Link><Link className="rd-btn rd-secondary" href="/roommates">{c.matches} {arrow}</Link><p className="rd-small">{c.privacy}</p></aside>
    </div> : <section className="rd-empty"><span className="rd-symbol" aria-hidden="true">✳</span><h2>{c.emptyTitle}</h2><p>{c.emptyBody}</p><Link href="/preferences" className="rd-btn rd-primary">{c.create} {arrow}</Link></section>}
  </div>;
}

const styles = `
.rd-wrap{background:#faf7f2;color:#202820;max-width:1440px;margin:auto;padding:clamp(24px,5vw,72px);font-family:var(--font-geist-sans),Arial,sans-serif;min-height:70vh}.rd-wrap *{box-sizing:border-box}.rd-wrap h1,.rd-wrap h2,.rd-wrap p,.rd-btn,.rd-traits li{overflow-wrap:anywhere}.rd-wrap[dir=rtl] .rd-intro h1,.rd-wrap[dir=rtl] .rd-intro h1 em,.rd-wrap[dir=rtl] .rd-card h2,.rd-wrap[dir=rtl] .rd-side h2,.rd-wrap[dir=rtl] .rd-empty h2,.rd-wrap[dir=rtl] .rd-kicker,.rd-wrap[dir=rtl] .rd-top span{letter-spacing:normal}.rd-intro{margin-bottom:36px;animation:rd-enter .55s both}.rd-kicker{font-size:.72rem;font-weight:750;letter-spacing:.11em;color:#666e61}.rd-intro h1{font-size:clamp(2.5rem,6vw,5.6rem);font-weight:800;line-height:1.04;letter-spacing:-.065em;margin:16px 0}.rd-intro h1 em{font-family:Georgia,serif;font-weight:400;letter-spacing:-.04em}.rd-intro p,.rd-side p,.rd-empty p{max-width:58ch;line-height:1.65;color:#666e61}.rd-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.85fr);gap:24px;align-items:start}.rd-card{min-width:0;border-radius:30px;background:#202820;color:#faf7f2;padding:clamp(24px,4vw,48px);box-shadow:0 20px 50px #20282018;animation:rd-enter .65s both}.rd-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;color:#d4f65a}.rd-top strong{font-size:1.5rem;letter-spacing:-.06em}.rd-top span{font-size:.65rem;letter-spacing:.08em}.rd-art{display:block;width:min(100%,320px);height:auto;margin:14px auto}.rd-orbit{transform-origin:110px 110px;animation:rd-orbit 1.5s cubic-bezier(.2,.8,.2,1) both}.rd-card h2{font-size:clamp(2rem,4vw,3.5rem);line-height:1.04;letter-spacing:-.05em;font-weight:780;margin:12px 0}.rd-card p{color:#d9e0d5;line-height:1.6}.rd-traits{display:flex;flex-wrap:wrap;gap:8px;padding:0;margin:24px 0;list-style:none}.rd-traits li{background:#354235;border-radius:999px;padding:10px 15px;font-size:.85rem}.rd-end{display:flex;justify-content:space-between;gap:12px;border-top:1px solid #52604d;padding-top:20px;color:#d4f65a;font-weight:650}.rd-side,.rd-empty{border:1px solid #deded4;background:white;border-radius:28px;padding:clamp(24px,4vw,40px);display:grid;gap:16px;animation:rd-enter .6s both}.rd-side h2,.rd-empty h2{font-size:clamp(1.8rem,3vw,2.6rem);font-weight:750;line-height:1.1;letter-spacing:-.05em;margin:0}.rd-btn{display:flex;align-items:center;justify-content:center;min-height:48px;padding:12px 20px;border-radius:999px;font:inherit;font-weight:700;text-align:center;text-decoration:none;cursor:pointer;transition:transform .2s,background .2s,box-shadow .2s;color:#202820}.rd-primary{background:#d4f65a;border:1px solid #c4de61}.rd-secondary{background:#faf7f2;border:1px solid #d5d8cb}.rd-btn:disabled{opacity:.6;cursor:wait}.rd-btn:focus-visible{outline:2px solid #202820;outline-offset:4px}.rd-side .rd-small{font-size:.78rem}.rd-empty{justify-items:start;max-width:680px}.rd-symbol{display:grid;place-items:center;width:70px;height:70px;border-radius:22px;background:#dcd6fa;font-size:2.5rem}.rd-empty .rd-btn{width:fit-content;max-width:100%}@keyframes rd-enter{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}@keyframes rd-orbit{from{opacity:0;transform:rotate(-30deg) scale(.85)}to{opacity:1;transform:none}}@media(max-width:800px){.rd-grid{grid-template-columns:1fr}}@media(hover:hover){.rd-btn:not(:disabled):hover{transform:translateY(-2px);box-shadow:0 7px 18px #20282012}.rd-primary:not(:disabled):hover{background:#e2ff86}}@media(prefers-reduced-motion:reduce){.rd-wrap *{animation:none!important;transition:none!important;transform:none!important}}
`;
