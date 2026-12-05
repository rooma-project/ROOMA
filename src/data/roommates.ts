import type { RoommatePreferences } from "./roommatePreferences";

// Profile records are fetched from Supabase demo_roommates.
export interface Roommate {
  id: number;
  name: string;
  university: string;
  department: string;
  location: string;
  budget: number;
  bio: string;
  preferences: RoommatePreferences;
}
