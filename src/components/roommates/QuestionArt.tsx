/** Small, decorative line drawings; no meaning depends on the picture. */
const paths: Record<string,string> = {
 cleanliness:"M10 42h44M17 42V27h30v15M21 27v-9h22v9M25 12h14M18 49v-7m28 7v-7M50 9v10m-5-5h10",
 sleep:"M9 43h46M12 43V29h40v14M15 29V19h15v10M33 29v-5h16v5M49 8a9 9 0 1 0 8 12 8 8 0 0 1-8-12Z",
 smoking:"M11 37h42v8H11zM42 37v8M47 37v8M42 12c-7 8 8 8 1 16M52 9c-7 8 8 8 1 16M10 52 54 8",
 social:"M8 28h48v16H8zM13 44v7m38-7v7M12 28v-9h18v9m4 0v-9h18v9M21 36h22",
 guests:"M14 52V12h36v40M21 52V19h22v33M38 34h1M8 52h48M27 8h10",
 cooking:"M12 24h40v23H12zM8 24h48M20 19h24M27 15h10M22 8v5m20-5v5M19 47v4m26-4v4",
 hasPet:"M32 43c-9-11-21-4-15 4 5 7 11 0 15 0s10 7 15 0c6-8-6-15-15-4ZM14 29a5 7 0 1 0 10 0 5 7 0 0 0-10 0ZM25 19a5 7 0 1 0 10 0 5 7 0 0 0-10 0ZM39 22a5 7 0 1 0 10 0 5 7 0 0 0-10 0Z",
 smokerPolicy:"M10 13h44v38H10zM32 13v38M10 32h44M19 19l7 7m0-7-7 7M38 38l5 5 7-9",
 petPolicy:"M32 9 53 17v15c0 13-21 23-21 23S11 45 11 32V17zM22 32l7 7 14-15",
 cleaningSchedule:"M10 14h44v39H10zM10 23h44M20 9v10m24-10v10M20 33h9m8 0h9m-26 9h9m8 0h9",
 dishes:"M9 41h46M15 36c2 12 32 12 34 0zM21 20a11 11 0 1 1 22 0 11 11 0 0 1-22 0ZM32 12v16",
 bathroom:"M13 32h38v15H13zM16 32V18a7 7 0 0 1 14 0M25 18h10M25 22v4m5-4v4m5-4v4M19 47v5m26-5v5",
 clutter:"M9 20h46v32H9zM9 33h46M23 20v13m18 0v19M15 39h18m-18 6h12M30 12h14v8",
 recycling:"M27 12 32 5l11 18M43 23l-2-9m2 9-10 1M49 30l5 10-10 14H29M29 54l7-7m-7 7 7 5M20 53H10L5 40l12-17m0 0-1 10m1-10-10 2",
 quietHours:"M14 24h9l13-11v38L23 40h-9zM44 23l12 18m0-18L44 41",
 study:"M10 17c11-4 17 1 22 6 5-5 11-10 22-6v32c-11-4-17 1-22 6-5-5-11-10-22-6zM32 23v32",
 guestNotice:"M14 51V15h28v36M8 51h48M37 34h1M49 17v-4a4 4 0 0 1 8 0v4m-10 0h12M53 21v2",
 overnightNotice:"M8 44h48M12 44V30h40v14M16 30V21h15v9M36 30v-6h13v6M46 9a8 8 0 1 0 8 10 8 8 0 0 1-8-10Z",
 privateItems:"M13 28h38v25H13zM21 28V18a11 11 0 0 1 22 0v10M32 38v6",
 bills:"M14 9h36v46l-6-4-6 4-6-4-6 4-6-4-6 4zM22 20h20m-20 9h20m-20 9h12m4 8h4",
 sharedPurchases:"M10 23h44l-5 28H15zM21 23l11-14 11 14M24 30v13m16-13v13",
 temperature:"M28 13a4 4 0 0 1 8 0v24a10 10 0 1 1-8 0zM32 23v21m9-25h7m-7 8h5",
 communication:"M8 13h35v24H24l-10 8v-8H8zM48 24h8v25h-9l-8 6v-6H27v-7M16 23h19m-19 7h13",
 agreements:"M15 10h34v44H15zM22 20h20m-20 9h20m-20 9h9m3 7 5 5 9-10",
 priority:"M12 15h40M12 32h40M12 49h40M22 10v10m19 7v10M29 44v10"
};
export default function QuestionArt({question}:{question:string}) {return <svg aria-hidden="true" focusable="false" className="rooma-question-art shrink-0" width="58" height="58" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="1" width="62" height="62" rx="12" stroke="none" fill="var(--rooma-raised)"/><path d={paths[question]??paths.priority}/></svg>}
