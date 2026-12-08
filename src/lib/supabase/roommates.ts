
import { supabase } from "@/lib/supabase/client";

import {
  isCompletePreferences,
  type RoommatePreferences,
} from "@/data/roommatePreferences";

export type CloudRoommate = {
  id: string;
  name: string;
  university: string;
  department: string;
  location: string;
  budget: number;
  currency: string;
  bio: string;
  preferences: RoommatePreferences;
  isDemo: false;
};

export async function getCloudRoommates(): Promise<
  CloudRoommate[]
> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;
  if (!user) return [];

  const {
    data: preferences,
    error: preferencesError,
  } = await supabase
    .from("roommate_preferences")
    .select(`
      user_id,
      cleanliness,
      sleep,
      smoking,
      social,
      guests,
      cooking,
      has_pet,
      smoker_policy,
      pet_policy
    `)
    .eq("visible_to_matches", true)
    .neq("user_id", user.id);

  if (preferencesError) throw preferencesError;

  if (!preferences?.length) return [];

  const userIds = preferences.map(
    (item) => item.user_id
  );

  const {
    data: profiles,
    error: profilesError,
  } = await supabase
    .from("profiles")
    .select(`
      id,
      full_name,
      university,
      study_field,
      city,
      country,
      monthly_budget,
      preferred_currency,
      bio
    `)
    .in("id", userIds);

  if (profilesError) throw profilesError;

  const result: CloudRoommate[] = [];

  for (const profile of profiles ?? []) {
    const row = preferences.find(
      (item) => item.user_id === profile.id
    );

    if (!row) continue;

    const values = {
      cleanliness: row.cleanliness,
      sleep: row.sleep,
      smoking: row.smoking,
      social: row.social,
      guests: row.guests,
      cooking: row.cooking,
      hasPet: row.has_pet,
      smokerPolicy: row.smoker_policy,
      petPolicy: row.pet_policy,
    };

    if (!isCompletePreferences(values)) {
      continue;
    }

    result.push({
      id: profile.id,
      name: profile.full_name ?? "",
      university: profile.university ?? "",
      department: profile.study_field ?? "",

      location: [
        profile.city,
        profile.country,
      ]
        .filter(Boolean)
        .join(", "),

      budget: Number(
        profile.monthly_budget ?? 0
      ),

      currency:
        profile.preferred_currency
          ?.trim()
          .toUpperCase() ?? "",

      bio: profile.bio ?? "",
      preferences: values,
      isDemo: false,
    });
  }

  return result;
}
