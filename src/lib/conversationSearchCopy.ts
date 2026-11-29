import type { Language } from "@/lib/i18n";

const rows: Record<Language, readonly [string, string]> = {
  "en": [
    "Search in conversation",
    "No matching messages."
  ],
  "tr": [
    "Sohbette ara",
    "Aramana uygun mesaj bulunamadı."
  ],
  "de": [
    "Im Chat suchen",
    "Keine passenden Nachrichten."
  ],
  "es": [
    "Buscar en la conversación",
    "No hay mensajes que coincidan."
  ],
  "fr": [
    "Rechercher dans la conversation",
    "Aucun message correspondant."
  ],
  "it": [
    "Cerca nella conversazione",
    "Nessun messaggio corrispondente."
  ],
  "ru": [
    "Поиск в переписке",
    "Подходящих сообщений нет."
  ],
  "nb": [
    "Søk i samtalen",
    "Ingen meldinger samsvarer."
  ],
  "ar": [
    "البحث في المحادثة",
    "لا توجد رسائل مطابقة."
  ],
  "pt": [
    "Pesquisar na conversa",
    "Não foram encontradas mensagens."
  ],
  "pl": [
    "Szukaj w rozmowie",
    "Nie znaleziono pasujących wiadomości."
  ],
  "nl": [
    "Zoeken in gesprek",
    "Geen passende berichten."
  ],
  "uk": [
    "Пошук у розмові",
    "Відповідних повідомлень немає."
  ],
  "ko": [
    "대화에서 검색",
    "일치하는 메시지가 없어요."
  ],
  "hr": [
    "Pretraži razgovor",
    "Nema odgovarajućih poruka."
  ],
  "ja": [
    "会話内を検索",
    "一致するメッセージがありません。"
  ],
  "zh": [
    "搜索聊天记录",
    "没有匹配的消息。"
  ],
  "el": [
    "Αναζήτηση στη συνομιλία",
    "Δεν βρέθηκαν αντίστοιχα μηνύματα."
  ],
  "bg": [
    "Търси в разговора",
    "Няма съвпадащи съобщения."
  ]
};
export function conversationSearchCopy(locale: Language) { const [search, empty] = rows[locale]; return {search, empty}; }
