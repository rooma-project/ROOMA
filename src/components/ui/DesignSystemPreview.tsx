"use client";

import { useState } from "react";
import Image from "next/image";
import DesignButton from "./DesignButton";
import { roomaV2Styles } from "./rooma-v2-styles";
import { formatPrice } from "@/lib/formatPrice";

const palette = [
  ["Forest", "#202820"], ["Lime", "#D4F65A"], ["Peach", "#F5B39B"],
  ["Lavender", "#DCD6FA"], ["Canvas", "#FAF7F2"], ["White", "#FFFFFF"],
  ["Sky", "#CFE5F5"], ["Muted", "#666E61"],
];

export default function DesignSystemPreview() {
  const [saved, setSaved] = useState(false);
  return (
    <main className="rv-theme">
      <style>{roomaV2Styles}</style>
      <div className="rv-shell">
        <header className="rv-header">
          <span className="rv-logo">rooma<span className="rv-dot">.</span></span>
          <DesignButton href="/" variant="outline">Back to ROOMA ↗</DesignButton>
        </header>
        <section className="rv-hero">
          <p className="rv-eyebrow">✳ ROOMA / 2027 Design Lab</p>
          <h1 className="rv-headline">More than a room.<span className="rv-editorial">A place to belong.</span></h1>
          <p className="rv-lead">A warmer way to find your space, meet your people and make Istanbul feel like home.</p>
          <div className="rv-actions">
            <DesignButton href="/rooms">Explore rooms ↗</DesignButton>
            <DesignButton href="/roommates" variant="dark">Find your people</DesignButton>
            <DesignButton href="#palette" variant="outline">Explore the system</DesignButton>
          </div>
        </section>
        <section className="rv-section" id="palette" aria-labelledby="palette-title">
          <p className="rv-eyebrow">01 / Color & typography</p>
          <h2 id="palette-title" className="rv-sectionTitle">A little warmer. A lot more human.</h2>
          <div className="rv-swatches">
            {palette.map(([name, color]) => <div className="rv-swatch" key={name}><div className="rv-color" style={{ backgroundColor: color }} /><strong>{name}</strong><span className="rv-hex">{color}</span></div>)}
          </div>
        </section>
        <section className="rv-section" aria-labelledby="bento-title">
          <p className="rv-eyebrow">02 / Signature experiences</p>
          <h2 id="bento-title" className="rv-sectionTitle">Designed around the way you live.</h2>
          <div className="rv-bento">
            <article className="rv-tile rv-lavender">
              <span aria-hidden="true" className="rv-symbol">✳</span>
              <h3 className="rv-tileTitle">Your living DNA.</h3><p className="rv-tileText">A personal lifestyle card built around your habits.</p><span className="rv-sample">Concept preview</span>
            </article>
            <article className="rv-tile rv-peach">
              <span aria-hidden="true" className="rv-symbol">✦</span>
              <h3 className="rv-tileTitle">Find your vibe.</h3><p className="rv-tileText">Discover the kind of neighbourhood that feels like you.</p><span className="rv-sample">Concept preview</span>
            </article>
            <article className="rv-tile rv-sky">
              <span aria-hidden="true" className="rv-symbol">↗</span>
              <h3 className="rv-tileTitle">Make the city yours.</h3><p className="rv-tileText">Explore Istanbul from a student’s point of view.</p><div><DesignButton href="/map" variant="outline">Open map ↗</DesignButton></div>
            </article>
            <article className="rv-tile rv-forest">
              <span className="rv-sample">Illustrative match</span><h3 className="rv-tileTitle">92% chemistry.</h3><div className="rv-progress" role="progressbar" aria-label="Example lifestyle compatibility" aria-valuemin={0} aria-valuemax={100} aria-valuenow={92}><div className="rv-progressFill" /></div><p className="rv-tileText">More than a number. Discover what you have in common.</p>
            </article>
          </div>
        </section>
        <section className="rv-section" aria-labelledby="card-title">
          <p className="rv-eyebrow">03 / Cards & microinteractions</p>
          <h2 id="card-title" className="rv-sectionTitle">Spaces you’ll love.</h2>
          <article className="rv-card">
            <div className="rv-photo" style={{ position: "relative", aspectRatio: "16 / 10", maxWidth: 480, overflow: "hidden" }}>
              <Image src="/images/room-1.jpeg" alt="Example student room" width={768} height={480} sizes="(max-width: 600px) 90vw, 480px" className="rv-photoImage" style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
              <button type="button" className="rv-heart" aria-label={saved ? "Remove from preview favorites" : "Save to preview favorites"} aria-pressed={saved} onClick={() => setSaved(value => !value)}>
                <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z"/></svg>
              </button>
            </div>
            <div className="rv-cardBody">
              <p className="rv-eyebrow">Sample listing · Kadıköy, Istanbul</p>
              <h3 className="rv-cardTitle">Modern student room</h3>
              <p className="rv-secondary">18 m² · Furnished · Study desk</p>
              <p className="rv-price">{formatPrice(15000)} <span className="rv-secondary">/ month</span></p>
              <p className="rv-secondary">Estimated monthly total: {formatPrice(16500)}</p>
              <DesignButton href="/rooms/1">View room ↗</DesignButton>
              <p role="status" className="rv-secondary">{saved ? "Saved in this preview only." : "Try the heart button — no real favorites are changed."}</p>
            </div>
          </article>
        </section>
        <footer className="rv-footer">ROOMA 2027 · Internal design preview. Existing pages and demo data are unchanged.</footer>
      </div>
    </main>
  );
}
