
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

export default function SupabaseCheckPage() {
  const [result, setResult] = useState(
    "Bağlantı kontrol ediliyor..."
  );

  useEffect(() => {
    async function checkConnection() {
      const { count, error } = await supabase
        .from("rooms")
        .select("*", {
          count: "exact",
          head: true,
        });

      if (error) {
        setResult("Bağlantı hatası: " + error.message);
        return;
      }

      setResult(
        `Supabase bağlantısı başarılı. Oda sayısı: ${count ?? 0}`
      );
    }

    checkConnection();
  }, []);

  return (
    <main style={{ padding: "40px" }}>
      <h1>ROOMA — Supabase Bağlantı Testi</h1>
      <p>{result}</p>
    </main>
  );
}
