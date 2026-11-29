"use client";

/** Original vector artwork. No external assets, animated only by CSS. */
export default function AuthScene({ kind }: { kind: "login" | "register" }) {
  const moving = kind === "register";
  return <div className="rooma-auth-scene" aria-hidden="true" dir="ltr">
    <style>{`
      .rooma-auth-layout .rooma-auth-scene {margin:24px auto;width:min(100%,440px);position:relative;}
      .rooma-auth-scene svg {width:100%;height:auto;display:block;}
      .rooma-auth-scene .auth-door {transform-origin:231px 143px;transform-box:view-box;transition:transform .75s cubic-bezier(.2,.7,.2,1);}
      .rooma-auth-layout:has(form :focus-within) .auth-door,.rooma-auth-layout[data-submitted=true] .auth-door {transform:scaleX(.18);}
      .rooma-auth-scene .auth-box {transition:transform .65s cubic-bezier(.2,.7,.2,1);}
      .rooma-auth-layout[data-submitted=true] .auth-box {transform:translate(-43px,-18px);}
      .rooma-auth-scene .auth-glow {opacity:.45;transition:opacity .6s;}
      .rooma-auth-layout:has(form :focus-within) .auth-glow,.rooma-auth-layout[data-submitted=true] .auth-glow {opacity:1;}
      @media(max-width:1023px){.rooma-auth-layout .rooma-auth-art {order:2;}.rooma-auth-layout .rooma-auth-form {order:1;}.rooma-auth-layout .rooma-auth-scene {max-width:330px;margin:16px auto;}}
      @media(prefers-reduced-motion:reduce){.rooma-auth-scene * {transition:none!important;}}
    `}</style>
    <svg viewBox="0 0 440 330" fill="none">
      <defs><pattern id={`auth-paper-${kind}`} width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".55" fill="#302824" opacity=".17"/></pattern></defs>
      <rect x="9" y="9" width="422" height="312" rx="15" fill={moving?"#E6D9C5":"#302E35"}/>
      <path d="M22 279H418M22 294H418M22 309H418" stroke={moving?"#B5A595":"#57515A"} strokeWidth="1"/>
      <circle cx="345" cy="66" r="34" fill={moving?"#CB8D72":"#E5C6A4"}/>
      {!moving&&<circle cx="357" cy="54" r="32" fill="#302E35"/>}
      <path d="M43 111 169 33 296 111V282H43Z" fill="#E9D8C4" stroke="#302824" strokeWidth="2.5" strokeLinejoin="round"/>
      <path d="M296 111 365 144V282H296Z" fill="#AA8175" stroke="#302824" strokeWidth="2.5"/>
      <path d="M31 112 169 25 307 112M169 25 249 48 376 143" stroke="#302824" strokeWidth="7" strokeLinecap="square" strokeLinejoin="round"/>
      <path d="M44 113h250v169H44z" fill={`url(#auth-paper-${kind})`}/>
      <rect x="67" y="134" width="109" height="91" rx="1" fill="#544955" stroke="#302824" strokeWidth="4"/>
      <rect className="auth-glow" x="73" y="140" width="97" height="79" fill="#F2CB91"/>
      <path d="M121 138v84M70 179h103" stroke="#302824" strokeWidth="4"/>
      <path d="M73 140h41l-13 79H73Zm56 0h41v79h-28Z" fill="#C38F7B" opacity=".7"/>
      <path d="M60 230h122v7H60z" fill="#786054" stroke="#302824" strokeWidth="1.8"/>
      <rect x="217" y="139" width="63" height="143" rx="1" fill="#4C3934" stroke="#302824" strokeWidth="3"/>
      <path className="auth-glow" d="M223 145h51v134h-51z" fill="#F2CB91"/>
      <g className="auth-door"><path d="M222 145h53v135h-53z" fill={moving?"#8C6268":"#796875"} stroke="#302824" strokeWidth="2"/><path d="M231 157h35v47h-35zM231 219h35v51h-35z" stroke="#D6BCAB" strokeWidth="1.5"/><circle cx="264" cy="212" r="3" fill="#EEC58D"/></g>
      <path d="M210 282h78v10h-78zM200 293h98v8h-98z" fill="#A58E7B" stroke="#302824" strokeWidth="1.5"/>
      <path d="M320 164h23v60h-23z" fill="#E9D8C4" stroke="#302824" strokeWidth="2"/><path d="M332 165v59M320 193h23" stroke="#302824" strokeWidth="2"/>
      <path d="M34 270c8-15 12-30 4-44m0 32c-10-15-18-16-22-12m22 3c12-23 20-20 22-13" stroke="#826F58" strokeWidth="3" strokeLinecap="round"/><path d="M25 267h24l-4 20H29Z" fill="#B37B63" stroke="#302824" strokeWidth="1.5"/>
      {moving?<g className="auth-box"><path d="m305 247 38-15 46 14-37 17z" fill="#EBD1A5" stroke="#302824" strokeWidth="1.8"/><path d="M305 247v42l47 15v-41Z" fill="#C59A6A" stroke="#302824" strokeWidth="1.8"/><path d="m352 263 37-17v43l-37 15z" fill="#AA805A" stroke="#302824" strokeWidth="1.8"/><path d="m326 239 46 15v15l-8 4v-15l-47-15z" fill="#F0DDB8"/><path d="m315 276 13 4m-13 4 9 3" stroke="#302824" strokeWidth="1.5"/><path d="M367 232v-23m0 13c-11-1-16-8-13-13 8-1 13 4 13 13Zm0-2c13-9 19-7 19-1-5 8-12 9-19 1Z" stroke="#75634C" strokeWidth="2" strokeLinecap="round"/></g>:<g><circle cx="328" cy="264" r="10" stroke="#E5C6A4" strokeWidth="3"/><path d="m336 256 30-30 9 9-6 6-5-5-6 6 5 5-7 7" stroke="#E5C6A4" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/></g>}
      <path d="M104 56v-17h25v3M35 84h18M393 104h15" stroke={moving?"#9C8070":"#B6A9B7"} strokeWidth="1.4" strokeLinecap="round"/>
    </svg>
  </div>;
}
