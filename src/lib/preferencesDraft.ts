"use client";
import { useSyncExternalStore } from "react";
import { emptyPreferences, preferenceQuestions, isCompletePreferences, preferenceStorageKey, type PreferenceDraft } from "@/data/roommatePreferences";
import { parseDeepPreferences, deepStorageKey, type DeepDraft } from "@/lib/deepPreferences";

type Draft = { answers: PreferenceDraft; step: number; mode: "quick" | "deep"; showDeep: boolean; deepAnswers: DeepDraft; deepStep: number; deepLoaded: boolean };
const key = "rooma:preferences-draft:v1";
const empty: Draft = { answers: {...emptyPreferences}, step: 0, mode: "quick", showDeep: false, deepAnswers: {}, deepStep: 0, deepLoaded: false };
let cachedRaw: string | null | undefined;
let cached: Draft = empty;
let memoryOnly = false;
const listeners = new Set<() => void>();
const record = (v: unknown): Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const index = (v: unknown) => typeof v === "number" && Number.isInteger(v) ? Math.max(0, Math.min(2, v)) : 0;
export function parsePreferenceDraft(value: unknown): Draft {
  const raw = record(value), saved = record(raw.answers), answers = {...emptyPreferences};
  for (const q of preferenceQuestions) {
    const match = q.options.find(o => o.value === saved[q.key]);
    if (match) answers[q.key] = match.value;
  }
  const mode = raw.mode === "deep" ? "deep" : "quick";
  const showDeep = mode === "deep" && raw.showDeep === true && isCompletePreferences(answers);
  const deepAnswers = parseDeepPreferences(raw.deepAnswers);
  const groups = [["cleanliness","sleep","smoking"],["social","guests","cooking"],["hasPet","smokerPolicy","petPolicy"]] as const;
  const incomplete = groups.findIndex(group => group.some(k => !answers[k]));
  return {answers, step: incomplete < 0 ? index(raw.step) : Math.min(index(raw.step), incomplete), mode, showDeep, deepAnswers, deepStep:index(raw.deepStep), deepLoaded: raw.deepLoaded === true || showDeep};
}
function read(): Draft {
  if (memoryOnly) return cached;
  try {
    const raw = sessionStorage.getItem(key);
    if (raw === cachedRaw) return cached;
    cachedRaw = raw;
    if (raw) {
      try { cached = parsePreferenceDraft(JSON.parse(raw)); return cached; } catch { /* recover from an invalid draft */ }
    }
    const readSaved = (storageKey: string): unknown => { try { return JSON.parse(sessionStorage.getItem(storageKey) ?? "null"); } catch { return null; } };
    const saved = readSaved(preferenceStorageKey);
    cached = parsePreferenceDraft({answers: saved, deepAnswers: readSaved(deepStorageKey), deepLoaded: true});
    return cached;
  } catch { return cached; }
}
function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
function update(patch: Partial<Draft> | ((old: Draft) => Partial<Draft>)) {
  const previous = read();
  cached = {...previous, ...(typeof patch === "function" ? patch(previous) : patch)};
  const raw = JSON.stringify(cached);
  try { sessionStorage.setItem(key, raw); cachedRaw = raw; memoryOnly = false; } catch { memoryOnly = true; }
  listeners.forEach(fn => fn());
}
export function usePreferencesDraft() {
  return [useSyncExternalStore(subscribe, read, () => empty), update] as const;
}

export const preferenceDraftNote = {
  "en": "Your unfinished answers and current step are saved in this browser tab automatically. Clear them on shared devices.",
  "tr": "Yarım kalan yanıtların ve bulunduğun adım bu tarayıcı sekmesinde otomatik olarak saklanır. Ortak cihazlarda yanıtlarını temizle.",
  "de": "Deine bisherigen Antworten und dein aktueller Schritt werden automatisch in diesem Browser-Tab gespeichert. Lösche sie auf gemeinsam genutzten Geräten.",
  "es": "Tus respuestas incompletas y el paso actual se guardan automáticamente en esta pestaña. Bórralas en dispositivos compartidos.",
  "fr": "Tes réponses en cours et ton étape actuelle sont enregistrées automatiquement dans cet onglet. Efface-les sur les appareils partagés.",
  "it": "Le risposte incomplete e il passaggio corrente vengono salvati automaticamente in questa scheda. Cancellali sui dispositivi condivisi.",
  "ru": "Незавершённые ответы и текущий шаг автоматически сохраняются в этой вкладке. Удаляйте их на общих устройствах.",
  "nb": "Uferdige svar og gjeldende trinn lagres automatisk i denne nettleserfanen. Slett dem på delte enheter.",
  "ar": "تُحفظ إجاباتك غير المكتملة وخطوتك الحالية تلقائيًا في علامة تبويب المتصفح هذه. امسحها على الأجهزة المشتركة.",
  "pt": "As respostas incompletas e a etapa atual são guardadas automaticamente neste separador. Apaga-as em dispositivos partilhados.",
  "pl": "Nieukończone odpowiedzi i bieżący krok są automatycznie zapisywane w tej karcie przeglądarki. Usuń je na współdzielonych urządzeniach.",
  "nl": "Je onvoltooide antwoorden en huidige stap worden automatisch in dit browsertabblad opgeslagen. Wis ze op gedeelde apparaten.",
  "uk": "Незавершені відповіді та поточний крок автоматично зберігаються в цій вкладці. Видаляйте їх на спільних пристроях.",
  "ko": "작성 중인 답변과 현재 단계는 이 브라우저 탭에 자동으로 저장됩니다. 공용 기기에서는 지워 주세요.",
  "hr": "Nedovršeni odgovori i trenutačni korak automatski se spremaju u ovoj kartici preglednika. Izbriši ih na zajedničkim uređajima.",
  "ja": "入力途中の回答と現在のステップは、このブラウザーのタブに自動保存されます。共有端末では消去してください。",
  "zh": "未完成的回答和当前步骤会自动保存在此浏览器标签页中。在共用设备上请清除这些内容。",
  "el": "Οι ημιτελείς απαντήσεις και το τρέχον βήμα αποθηκεύονται αυτόματα σε αυτήν την καρτέλα. Διαγράψτε τα σε κοινόχρηστες συσκευές.",
  "bg": "Незавършените отговори и текущата стъпка се запазват автоматично в този раздел на браузъра. Изтрийте ги на споделени устройства."
} as const;
