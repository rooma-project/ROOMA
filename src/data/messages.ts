// Demo conversation/message records are fetched from Supabase.
export interface Conversation {
  id: string;
  name: string;
  subtitle: string;
}

export interface DemoMessage {
  id: string;
  sender: "me" | "other";
  text: string;
  sentAt: string;
  read: boolean;
}

export type MessageStore = Record<string, DemoMessage[]>;
