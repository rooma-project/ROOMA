/** Shared decorative line icons; the containing control supplies its accessible name. */
const paths = {
  "search": "M15 15l6 6M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  "people": "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM22 21v-2a4 4 0 0 0-3-4M16 3a4 4 0 0 1 0 8",
  "map": "M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15",
  "spark": "M15 15l6 6M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  "heart": "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z",
  "chat": "M21 11.5a9 9 0 0 1-9 9 9.5 9.5 0 0 1-4-.9L3 21l1.4-5a9 9 0 1 1 16.6-4.5Z",
  "compare": "M3 5h8v14H3zM13 5h8v14h-8z",
  "globe": "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c5 5 5 15 0 20-5-5-5-15 0-20Z",
  "user": "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2",
  "menu": "M4 8h16M4 16h16",
  "chevron": "m6 9 6 6 6-6",
  "home": "M3 10 12 3l9 7v11H3V10Zm6 11v-8h6v8",
  "settings": "M4 7h16M4 17h16M8 4v6M16 14v6",
  "plus": "M12 5v14M5 12h14",
  "dashboard": "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  "compass": "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16 8l-3 5-5 3 3-5 5-3Z",
  "dna": "M5 3c0 12 14 6 14 18M19 3c0 12-14 6-14 18M6 6h12M6 18h12M9 10h6M9 14h6",
  "external": "M7 17 17 7M7 7h10v10",
  "edit": "m14 5 5 5M4 20l5-1L21 7l-5-5L4 14v6Z",
  "trash": "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
  "view": "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  "calendar": "M3 5h18v16H3zM7 3v4m10-4v4M3 10h18",
  "photo": "M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M16 8h.01",
  "pin": "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z",
  "x": "m6 6 12 12M18 6 6 18",
  "wallet": "M3 5h18v15H3zM3 5l13-3v3m5 6h-7v4h7m-4-2h.01",
  "check": "m5 12 4 4L19 6",
  "arrow": "M5 12h14m-6-6 6 6-6 6",
  "back": "M19 12H5m6-6-6 6 6 6",
  "info": "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-9h.01",
  "note": "M5 3h14v18H5zM8 7h8M8 11h8M8 15h5",
  "shield": "M12 2 3 6v6c0 5 4 8 9 10 5-2 9-5 9-10V6l-9-4Z m-4 10 3 3 5-6"
} as const;
export type RoomaIconName = keyof typeof paths;
export default function RoomaIcon({name,size=20}:{name:RoomaIconName;size?:number}) {
  return <svg aria-hidden="true" focusable="false" data-directional={name==='arrow'||name==='back'||name==='external'?'true':undefined} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={paths[name]}/></svg>;
}
