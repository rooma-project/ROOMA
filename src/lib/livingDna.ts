import type { RoommatePreferences } from "@/data/roommatePreferences";

import type { Language } from "./i18n";
import { dnaCopy } from "./dnaCopy";
import { accountCopy } from "./accountCopy";

const labels = {
  cleanliness: { relaxed: "Relaxed spaces", balanced: "Balanced spaces", very_tidy: "Tidy spaces" },
  sleep: { early: "Early bird", flexible: "Flexible hours", late: "Night owl" },
  social: { quiet: "Quiet time", balanced: "A bit of both", social: "Social at home" },
  cooking: { rarely: "Occasional cooking", sometimes: "Sometimes cooks", often: "Home cooking" },
} as const;

export function createLivingDna(p: RoommatePreferences, locale: Language = "en") {
  const c = dnaCopy[locale];
  const a = accountCopy[locale];
  const theme = p.social === "quiet"
    ? { title: c.quietTitle, description: c.quietDescription, color: "#DCD6FA" }
    : p.social === "social"
      ? { title: c.socialTitle, description: c.socialDescription, color: "#F5B39B" }
      : { title: c.balancedTitle, description: c.balancedDescription, color: "#D4F65A" };
  const keys = ["cleanliness", "sleep", "social", "cooking"] as const;
  const localized = {
    cleanliness: { relaxed: a.relaxed, balanced: a.tidy, very_tidy: a.veryTidy },
    sleep: { early: a.early, flexible: a.flexible, late: a.late },
    social: { quiet: a.quiet, balanced: a.balanced, social: a.socialHome },
    cooking: { rarely: c.rarely, sometimes: c.sometimes, often: c.often },
  };
  const traits = keys.map(key => ({ key, label: (localized[key] as Record<string,string>)[p[key]] ?? (labels[key] as Record<string,string>)[p[key]] ?? "—" }));
  const signature = [ ["relaxed", "balanced", "very_tidy"].indexOf(p.cleanliness), ["early", "flexible", "late"].indexOf(p.sleep), ["quiet", "balanced", "social"].indexOf(p.social), ["rarely", "sometimes", "often"].indexOf(p.cooking) ];
  const rings = Array.from({ length: 12 }, (_, i) => ({ rx: 85 - i * 2.1, ry: 22 + i * 2.4 + signature[i % 4] * 3, angle: i * 15 + signature[i % 4] * 5, color: [theme.color, "#DCD6FA", "#F5B39B", "#D4F65A"][i % 4] }));
  return { ...theme, traits, rings };
}
export type LivingDna = ReturnType<typeof createLivingDna>;
