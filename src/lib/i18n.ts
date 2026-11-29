import en, { type MessageKey } from "@/messages/en";
import tr from "@/messages/tr";
import de from "@/messages/de";
import es from "@/messages/es";
import fr from "@/messages/fr";
import it from "@/messages/it";
import ru from "@/messages/ru";
import nb from "@/messages/nb";
import ar from "@/messages/ar";
import pt from "@/messages/pt";
import pl from "@/messages/pl";
import nl from "@/messages/nl";
import uk from "@/messages/uk";
import ko from "@/messages/ko";
import hr from "@/messages/hr";
import ja from "@/messages/ja";
import zh from "@/messages/zh";
import el from "@/messages/el";
import bg from "@/messages/bg";

// Only locales with a complete dictionary for the current translation scope are selectable.
export const supportedLanguages = [
  { code: "en", name: "English", locale: "en", dir: "ltr" },
  { code: "tr", name: "Türkçe", locale: "tr-TR", dir: "ltr" },
  { code: "de", name: "Deutsch", locale: "de-DE", dir: "ltr" },
  { code: "es", name: "Español", locale: "es-ES", dir: "ltr" },
  { code: "fr", name: "Français", locale: "fr-FR", dir: "ltr" },
  { code: "it", name: "Italiano", locale: "it-IT", dir: "ltr" },
  { code: "ru", name: "Русский", locale: "ru-RU", dir: "ltr" },
  { code: "nb", name: "Norsk bokmål", locale: "nb-NO", dir: "ltr" },
  { code: "ar", name: "العربية", locale: "ar", dir: "rtl" },
  { code: "pt", name: "Português", locale: "pt-PT", dir: "ltr" },
  { code: "pl", name: "Polski", locale: "pl-PL", dir: "ltr" },
  { code: "nl", name: "Nederlands", locale: "nl-NL", dir: "ltr" },
  { code: "uk", name: "Українська", locale: "uk-UA", dir: "ltr" },
  { code: "ko", name: "한국어", locale: "ko-KR", dir: "ltr" },
  { code: "hr", name: "Hrvatski", locale: "hr-HR", dir: "ltr" },
  { code: "ja", name: "日本語", locale: "ja-JP", dir: "ltr" },
  { code: "zh", name: "简体中文", locale: "zh-Hans", dir: "ltr" },
  { code: "el", name: "Ελληνικά", locale: "el-GR", dir: "ltr" },
  { code: "bg", name: "Български", locale: "bg-BG", dir: "ltr" },
] as const;
export type Language = (typeof supportedLanguages)[number]["code"];
export const defaultLanguage: Language = "en";
export const plannedLanguages = [] as const;
// V2.1: targeted wording changes; original dictionaries remain the fallback.
const everydayCopy: Record<Language, Partial<Record<MessageKey, string>>> = {
  "en": {
    "smartSearch": "Search by description",
    "vibe": "Explore by lifestyle",
    "findVibe": "Explore by lifestyle",
    "heroLine1": "Find a room.",
    "heroLine2": "Meet your roommates.",
    "heroLead": "Search student housing and people to share a home with."
  },
  "tr": {
    "smartSearch": "Tarif ederek ara",
    "vibe": "Yaşam tarzına göre keşfet",
    "findVibe": "Yaşam tarzına göre keşfet",
    "heroLine1": "Bir oda bul.",
    "heroLine2": "Ev arkadaşlarınla tanış.",
    "heroLead": "Öğrenci odalarını ve birlikte yaşayabileceğin kişileri keşfet."
  },
  "de": {
    "smartSearch": "Suche per Beschreibung",
    "vibe": "Nach Lebensstil entdecken",
    "findVibe": "Nach Lebensstil entdecken",
    "heroLine1": "Finde ein Zimmer.",
    "heroLine2": "Lerne Mitbewohner kennen.",
    "heroLead": "Suche nach Studentenzimmern und Menschen, mit denen du wohnen möchtest."
  },
  "es": {
    "smartSearch": "Buscar por descripción",
    "vibe": "Explorar por estilo de vida",
    "findVibe": "Explorar por estilo de vida",
    "heroLine1": "Encuentra una habitación.",
    "heroLine2": "Conoce a tus compañeros de piso.",
    "heroLead": "Busca alojamiento para estudiantes y personas con las que compartir casa."
  },
  "fr": {
    "smartSearch": "Recherche par description",
    "vibe": "Explorer par mode de vie",
    "findVibe": "Explorer par mode de vie",
    "heroLine1": "Trouve une chambre.",
    "heroLine2": "Rencontre tes futurs colocataires.",
    "heroLead": "Cherche un logement étudiant et des personnes avec qui vivre."
  },
  "it": {
    "smartSearch": "Cerca per descrizione",
    "vibe": "Esplora per stile di vita",
    "findVibe": "Esplora per stile di vita",
    "heroLine1": "Trova una stanza.",
    "heroLine2": "Conosci i tuoi coinquilini.",
    "heroLead": "Cerca alloggi per studenti e persone con cui condividere casa."
  },
  "ru": {
    "smartSearch": "Поиск по описанию",
    "vibe": "Поиск по образу жизни",
    "findVibe": "Поиск по образу жизни",
    "heroLine1": "Найди комнату.",
    "heroLine2": "Познакомься с соседями.",
    "heroLead": "Ищи жильё для студентов и людей, с которыми можно жить вместе."
  },
  "nb": {
    "smartSearch": "Søk med beskrivelse",
    "vibe": "Utforsk etter livsstil",
    "findVibe": "Utforsk etter livsstil",
    "heroLine1": "Finn et rom.",
    "heroLine2": "Møt dine nye bofeller.",
    "heroLead": "Finn studentboliger og folk du kan dele bolig med."
  },
  "ar": {
    "smartSearch": "البحث بالوصف",
    "vibe": "استكشف حسب نمط الحياة",
    "findVibe": "استكشف حسب نمط الحياة",
    "heroLine1": "اعثر على غرفة.",
    "heroLine2": "تعرّف على شركاء السكن.",
    "heroLead": "ابحث عن سكن للطلاب وأشخاص يمكنك مشاركة المنزل معهم."
  },
  "pt": {
    "smartSearch": "Pesquisar por descrição",
    "vibe": "Explorar por estilo de vida",
    "findVibe": "Explorar por estilo de vida",
    "heroLine1": "Encontra um quarto.",
    "heroLine2": "Conhece os teus colegas de casa.",
    "heroLead": "Procura alojamento para estudantes e pessoas com quem partilhar casa."
  },
  "pl": {
    "smartSearch": "Szukaj według opisu",
    "vibe": "Odkrywaj według stylu życia",
    "findVibe": "Odkrywaj według stylu życia",
    "heroLine1": "Znajdź pokój.",
    "heroLine2": "Poznaj współlokatorów.",
    "heroLead": "Szukaj mieszkań dla studentów i osób, z którymi możesz zamieszkać."
  },
  "nl": {
    "smartSearch": "Zoeken op beschrijving",
    "vibe": "Ontdek op basis van leefstijl",
    "findVibe": "Ontdek op basis van leefstijl",
    "heroLine1": "Vind een kamer.",
    "heroLine2": "Ontmoet je huisgenoten.",
    "heroLead": "Zoek studentenhuisvesting en mensen met wie je een huis kunt delen."
  },
  "uk": {
    "smartSearch": "Пошук за описом",
    "vibe": "Пошук за способом життя",
    "findVibe": "Пошук за способом життя",
    "heroLine1": "Знайди кімнату.",
    "heroLine2": "Познайомся з сусідами.",
    "heroLead": "Шукай житло для студентів і людей, з якими можна жити разом."
  },
  "ko": {
    "smartSearch": "설명으로 검색",
    "vibe": "생활 방식별 탐색",
    "findVibe": "생활 방식별 탐색",
    "heroLine1": "방을 찾아보세요.",
    "heroLine2": "룸메이트를 만나보세요.",
    "heroLead": "학생용 주거 공간과 함께 살 사람을 찾아보세요."
  },
  "hr": {
    "smartSearch": "Pretraživanje prema opisu",
    "vibe": "Istraži prema načinu života",
    "findVibe": "Istraži prema načinu života",
    "heroLine1": "Pronađi sobu.",
    "heroLine2": "Upoznaj buduće cimere.",
    "heroLead": "Pronađi studentski smještaj i ljude s kojima možeš dijeliti dom."
  },
  "ja": {
    "smartSearch": "条件を文章で検索",
    "vibe": "ライフスタイルで探す",
    "findVibe": "ライフスタイルで探す",
    "heroLine1": "部屋を探そう。",
    "heroLine2": "ルームメイトと出会おう。",
    "heroLead": "学生向けの住まいと、一緒に暮らす仲間を探せます。"
  },
  "zh": {
    "smartSearch": "按描述搜索",
    "vibe": "按生活方式探索",
    "findVibe": "按生活方式探索",
    "heroLine1": "找一间房。",
    "heroLine2": "认识未来的室友。",
    "heroLead": "寻找学生住房和可以一起生活的伙伴。"
  },
  "el": {
    "smartSearch": "Αναζήτηση με περιγραφή",
    "vibe": "Εξερεύνηση ανά τρόπο ζωής",
    "findVibe": "Εξερεύνηση ανά τρόπο ζωής",
    "heroLine1": "Βρες ένα δωμάτιο.",
    "heroLine2": "Γνώρισε τους συγκατοίκους σου.",
    "heroLead": "Αναζήτησε φοιτητική στέγη και άτομα με τα οποία μπορείς να μοιραστείς ένα σπίτι."
  },
  "bg": {
    "smartSearch": "Търсене по описание",
    "vibe": "Разгледай по начин на живот",
    "findVibe": "Разгледай по начин на живот",
    "heroLine1": "Намери стая.",
    "heroLine2": "Запознай се със съквартиранти.",
    "heroLead": "Потърси студентско жилище и хора, с които да го споделиш."
  }
};
const dictionaries: Record<Language, Record<MessageKey, string>> = { en, tr, de, es, fr, it, ru, nb, ar, pt, pl, nl, uk, ko, hr, ja, zh, el, bg };
export function resolveLanguage(value: unknown): Language {
  if (typeof value !== "string") return defaultLanguage;
  const base = value.trim().toLowerCase().split(/[-_]/)[0];
  if (base === "no") return "nb";
  return supportedLanguages.some(item => item.code === base) ? base as Language : defaultLanguage;
}
export function translate(language: Language, key: MessageKey, params: Record<string, string | number> = {}): string {
  const message = everydayCopy[language]?.[key] ?? dictionaries[language]?.[key] ?? en[key];
  return message.replace(/\{(\w+)\}/g, (token, name: string) => Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : token);
}

export function getLanguageInfo(language: Language) {
  return supportedLanguages.find(item => item.code === language) ?? supportedLanguages[0];
}
