import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import MessageCenter from "@/components/messages/MessageCenter";
import { getDemoConversations } from "@/lib/supabase/demoData";

export const metadata: Metadata = { title: "Conversation | ROOMA" };
export const instant = false;

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const conversations = await getDemoConversations();
  if (!conversations.some((item) => item.id === id)) notFound();
  return <><Navbar /><main><MessageCenter selectedId={id} /></main><Footer /></>;
}
