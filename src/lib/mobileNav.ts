import type { Language } from "./i18n";

export const mobileTabs = [
  { href: "/rooms", key: "rooms", icon: "home" },
  { href: "/roommates", key: "roommates", icon: "people" },
  { href: "/favorites", key: "saved", icon: "heart" },
  { href: "/messages", key: "messages", icon: "chat" },
] as const;

// Compact, intentionally localized labels for narrow mobile screens.
type MobileCopy = readonly [rooms: string, roommates: string, saved: string, messages: string, filters: string, results: string];
export const mobileCopy = {
  en: ["Rooms", "Roommates", "Saved", "Messages", "Filters", "View results"],
  tr: ["Odalar", "Ev arkadaşları", "Favoriler", "Mesajlar", "Filtreler", "Sonuçları gör"],
  de: ["Zimmer", "Mitbewohner", "Merkliste", "Nachrichten", "Filter", "Ergebnisse ansehen"],
  es: ["Habitaciones", "Compañeros", "Guardados", "Mensajes", "Filtros", "Ver resultados"],
  fr: ["Chambres", "Colocs", "Favoris", "Messages", "Filtres", "Voir les résultats"],
  it: ["Stanze", "Coinquilini", "Preferiti", "Messaggi", "Filtri", "Vedi risultati"],
  ru: ["Комнаты", "Соседи", "Избранное", "Сообщения", "Фильтры", "Показать результаты"],
  nb: ["Rom", "Bofeller", "Favoritter", "Meldinger", "Filtre", "Vis resultater"],
  ar: ["الغرف", "رفقاء السكن", "المفضلة", "الرسائل", "عوامل التصفية", "عرض النتائج"],
  pt: ["Quartos", "Colegas de casa", "Favoritos", "Mensagens", "Filtros", "Ver resultados"],
  pl: ["Pokoje", "Współlokatorzy", "Ulubione", "Wiadomości", "Filtry", "Pokaż wyniki"],
  nl: ["Kamers", "Huisgenoten", "Favorieten", "Berichten", "Filters", "Bekijk resultaten"],
  uk: ["Кімнати", "Співмешканці", "Обране", "Повідомлення", "Фільтри", "Показати результати"],
  ko: ["방 찾기", "룸메이트", "찜 목록", "메시지", "필터", "결과 보기"],
  hr: ["Sobe", "Cimeri", "Spremljeno", "Poruke", "Filtri", "Prikaži rezultate"],
  ja: ["部屋探し", "ルームメイト", "お気に入り", "メッセージ", "絞り込み", "検索結果を見る"],
  zh: ["找房", "找室友", "收藏", "消息", "筛选", "查看结果"],
  el: ["Δωμάτια", "Συγκάτοικοι", "Αγαπημένα", "Μηνύματα", "Φίλτρα", "Δες τα αποτελέσματα"],
  bg: ["Стаи", "Съквартиранти", "Любими", "Съобщения", "Филтри", "Виж резултатите"],
} as const satisfies Record<Language, MobileCopy>;

export function mobileActive(pathname: string, href: string) {
  if (href === "/rooms" && (pathname === "/rooms/create" || /^\/rooms\/[^/]+\/edit(?:\/|$)/.test(pathname))) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}
