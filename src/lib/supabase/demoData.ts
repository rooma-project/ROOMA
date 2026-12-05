
import { supabase } from "@/lib/supabase/client";
import { isCompletePreferences, type RoommatePreferences } from "@/data/roommatePreferences";

export type DemoRoommate = {
  id: number;
  name: string;
  university: string;
  department: string;
  location: string;
  budget: number;
  bio: string;
  preferences: RoommatePreferences;
  isDemo: true;
};

export type DemoConversation = {
  id: string;
  name: string;
  subtitle: string;
  isDemo: true;
};

export type DemoMessage = {
  id: string;
  sender: "me" | "other";
  text: string;
  sentAt: string;
  read: boolean;
  isDemo: true;
};

export async function getDemoRoommates(): Promise<DemoRoommate[]> {
  const { data, error } = await supabase
    .from("demo_roommates")
    .select(
      "id,name,university,department,location,budget,bio,preferences"
    )
    .order("id");

  if (error) throw new Error(error.message);

  return (data ?? []).map((row): DemoRoommate => {
    if (!isCompletePreferences(row.preferences)) {
      throw new Error(`Geçersiz demo tercih verisi: ${row.id}`);
    }
    return {
      id: row.id,
      name: row.name,
      university: row.university,
      department: row.department,
      location: row.location,
      budget: Number(row.budget),
      bio: row.bio,
      preferences: row.preferences as RoommatePreferences,
      isDemo: true,
    };
  });
}

export async function getDemoConversations(): Promise<DemoConversation[]> {
  const { data, error } = await supabase
    .from("demo_conversations")
    .select("id,name,subtitle");

  if (error) throw new Error(error.message);

  // Preserve the original interface order: roommates, then room listings.
  return (data ?? []).map((row): DemoConversation => ({
    id: row.id,
    name: row.name,
    subtitle: row.subtitle,
    isDemo: true as const,
  })).sort((a, b) => {
    const aGroup = a.id.startsWith("roommate-") ? 0 : 1;
    const bGroup = b.id.startsWith("roommate-") ? 0 : 1;
    return aGroup - bGroup || a.id.localeCompare(b.id, undefined, { numeric: true });
  });
}

export async function getDemoMessages(
  conversationId: string
): Promise<DemoMessage[]> {
  const { data, error } = await supabase
    .from("demo_messages")
    .select("id,sender_role,body,sent_at,is_read")
    .eq("conversation_id", conversationId)
    .order("sent_at");

  if (error) throw new Error(error.message);

  return (data ?? []).map((row): DemoMessage => ({
    id: row.id,
    sender: row.sender_role === "me" ? "me" : "other",
    text: row.body,
    sentAt: row.sent_at,
    read: row.is_read,
    isDemo: true,
  }));
}

export async function getRoomMapPositions() {
  const { data, error } = await supabase
    .from("rooms")
    .select("id,approximate_lat,approximate_lng")
    .eq("status", "published")
    .not("approximate_lat", "is", null)
    .not("approximate_lng", "is", null);

  if (error) throw new Error(error.message);

  return (data ?? []).map((row) => ({
    roomId: row.id,
    latitude: Number(row.approximate_lat),
    longitude: Number(row.approximate_lng),
  }));
}
