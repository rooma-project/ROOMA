"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Conversation, DemoMessage, MessageStore } from "@/data/messages";
import { getDemoConversations, getDemoMessages } from "@/lib/supabase/demoData";

const STORAGE_KEY = "rooma:demo-message-overrides:v2";

type LocalState = {
  sent: MessageStore;
  readIds: string[];
};

function readLocal(): LocalState {
  const empty: LocalState = { sent: {}, readIds: [] };
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null");
    if (!value || typeof value !== "object" || Array.isArray(value)) return empty;
    const obj = value as Record<string, unknown>;
    const readIds = Array.isArray(obj.readIds)
      ? obj.readIds.filter((id): id is string => typeof id === "string")
      : [];
    const sent: MessageStore = {};
    if (obj.sent && typeof obj.sent === "object" && !Array.isArray(obj.sent)) {
      for (const [id, messages] of Object.entries(obj.sent)) {
        if (!Array.isArray(messages)) continue;
        sent[id] = messages.filter((m): m is DemoMessage =>
          m !== null && typeof m === "object" &&
          typeof m.id === "string" && m.sender === "me" &&
          typeof m.text === "string" && m.text.length <= 2000 &&
          typeof m.sentAt === "string" && Number.isFinite(Date.parse(m.sentAt)) &&
          m.read === true
        ).slice(-500);
      }
    }
    return { sent, readIds };
  } catch { return empty; }
}

function writeLocal(next: LocalState): boolean {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch { return false; }
}

export function useMessages() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<MessageStore>({});
  const messagesRef = useRef<MessageStore>({});
  const conversationsRef = useRef<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const list = await getDemoConversations();
        const histories = await Promise.all(
          list.map((conversation) => getDemoMessages(conversation.id))
        );
        if (!alive) return;
        const local = readLocal();
        const readSet = new Set(local.readIds);
        const next: MessageStore = {};
        for (let i = 0; i < list.length; i++) {
          const id = list[i].id;
          const demo = histories[i].map((item) => ({
            id: item.id, sender: item.sender, text: item.text,
            sentAt: item.sentAt, read: item.read || readSet.has(item.id),
          }));
          next[id] = [...demo, ...(local.sent[id] ?? [])].sort(
            (a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt)
          );
        }
        conversationsRef.current = list;
        messagesRef.current = next;
        setConversations(list);
        setMessages(next);
        setError(null);
      } catch (reason) {
        if (alive) setError(reason instanceof Error ? reason.message : "Demo sohbetler yüklenemedi.");
      } finally {
        if (alive) setLoading(false);
      }
    }
    void load();
    return () => { alive = false; };
  }, []);

  const sendMessage = useCallback((conversationId: string, text: string): boolean => {
    const body = text.trim();
    if (!body || body.length > 2000 ||
        !conversationsRef.current.some((c) => c.id === conversationId)) return false;

    const message: DemoMessage = {
      id: crypto.randomUUID(), sender: "me", text: body,
      sentAt: new Date().toISOString(), read: true,
    };
    const local = readLocal();
    local.sent[conversationId] = [...(local.sent[conversationId] ?? []), message].slice(-500);
    if (!writeLocal(local)) return false;
    const next = {
      ...messagesRef.current,
      [conversationId]: [...(messagesRef.current[conversationId] ?? []), message],
    };
    messagesRef.current = next;
    setMessages(next);
    return true;
  }, []);

  const markRead = useCallback((conversationId: string) => {
    const items = messagesRef.current[conversationId] ?? [];
    const unseen = items.filter((item) => item.sender === "other" && !item.read);
    if (unseen.length === 0) return;

    const local = readLocal();
    local.readIds = [...new Set([...local.readIds, ...unseen.map((item) => item.id)])];
    if (!writeLocal(local)) return;
    const next = {
      ...messagesRef.current,
      [conversationId]: items.map((item) =>
        item.sender === "other" ? { ...item, read: true } : item
      ),
    };
    messagesRef.current = next;
    setMessages(next);
  }, []);

  return { conversations, messages, sendMessage, markRead, loading, error };
}
