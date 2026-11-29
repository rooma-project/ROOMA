
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

export default function SupabaseCheckPage() {
  const [status, setStatus] = useState("Kontrol ediliyor...");
  const [email, setEmail] = useState("");
  const [profileName, setProfileName] = useState("");

  useEffect(() => {
    async function check() {
      const { data, error } = await supabase.auth.getUser();

      if (error || !data.user) {
        setStatus("Aktif kullanıcı oturumu bulunamadı.");
        return;
      }

      setEmail(data.user.email ?? "");

      const { data: profile, error: profileError } =
        await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", data.user.id)
          .single();

      if (profileError) {
        setStatus("Profil okunamadı: " + profileError.message);
        return;
      }

      setProfileName(profile?.full_name ?? "");
      setStatus("Supabase oturumu ve profil bağlantısı başarılı!");
    }

    check();
  }, []);

  return (
    <main style={{ padding: 40 }}>
      <h1>ROOMA — Kullanıcı Oturum Testi</h1>
      <p>{status}</p>

      {email && (
        <div>
          <p><strong>E-posta:</strong> {email}</p>
          <p><strong>Ad Soyad:</strong> {profileName || "Belirtilmemiş"}</p>
        </div>
      )}
    </main>
  );
}
