
"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { openCloudConversation } from "@/lib/supabase/messages";
import { useLanguage } from "@/lib/useLanguage";
import RoomaIcon from "@/components/ui/RoomaIcon";

export default function ContactHostButton({
  roomId,
}: {
  roomId: string;
}) {
  const router = useRouter();
  const { locale } = useLanguage();

  const [loading, setLoading] = useState(false);
  const opening = useRef(false);

  async function handleContact() {
    if (opening.current) return;

    opening.current = true;
    setLoading(true);

    try {
      const conversationId =
        await openCloudConversation(roomId);

      router.push(`/messages/${conversationId}`);
    } catch (error) {
      console.error("Conversation error:", error);

      alert(
        locale === "tr"
          ? "Sohbet başlatılamadı. Giriş yaptığından ve kendi ilanına mesaj göndermediğinden emin ol."
          : "Could not start the conversation. Make sure you are signed in and this is not your own listing."
      );
    } finally {
      opening.current = false;
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleContact}
      disabled={loading}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        width: "100%",
        minHeight: 48,
        padding: 12,
        borderRadius: 10,
        background: "var(--rooma-lime)",
        color: "var(--rooma-on-accent)",
        fontWeight: 650,
        textAlign: "center",
        lineHeight: 1.35,
        cursor: loading ? "wait" : "pointer",
        opacity: loading ? 0.7 : 1,
      }}
    >
      <RoomaIcon name="chat" />

      {loading
        ? locale === "tr"
          ? "Sohbet açılıyor..."
          : "Opening conversation..."
        : locale === "tr"
          ? "İlan sahibine mesaj gönder"
          : "Contact host"}
    </button>
  );
}
