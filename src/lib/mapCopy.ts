import type { Language } from "./i18n";
export const mapCopy = {
  "en": [
    "Search this area",
    "Clear map area",
    "Some map tiles could not load.",
    "Retry map tiles",
    "Example locations"
  ],
  "tr": [
    "Bu alanda ara",
    "Harita alanını temizle",
    "Haritanın bazı bölümleri yüklenemedi.",
    "Haritayı yeniden yükle",
    "Örnek konumlar"
  ],
  "de": [
    "In diesem Bereich suchen",
    "Kartenausschnitt zurücksetzen",
    "Einige Kartenkacheln konnten nicht geladen werden.",
    "Karte erneut laden",
    "Beispielstandorte"
  ],
  "es": [
    "Buscar en esta zona",
    "Restablecer zona del mapa",
    "No se han podido cargar algunas partes del mapa.",
    "Volver a cargar el mapa",
    "Ubicaciones de ejemplo"
  ],
  "fr": [
    "Rechercher dans cette zone",
    "Effacer la zone de recherche",
    "Certaines parties de la carte n’ont pas pu être chargées.",
    "Recharger la carte",
    "Lieux fictifs"
  ],
  "it": [
    "Cerca in questa zona",
    "Azzera l’area della mappa",
    "Non è stato possibile caricare alcune parti della mappa.",
    "Ricarica la mappa",
    "Luoghi di esempio"
  ],
  "ru": [
    "Искать в этой области",
    "Сбросить область карты",
    "Не удалось загрузить часть карты.",
    "Загрузить карту снова",
    "Примерные местоположения"
  ],
  "nb": [
    "Søk i dette området",
    "Nullstill kartområdet",
    "Noen deler av kartet kunne ikke lastes.",
    "Last kartet på nytt",
    "Eksempelsteder"
  ],
  "ar": [
    "ابحث في هذه المنطقة",
    "إلغاء تحديد منطقة الخريطة",
    "تعذّر تحميل بعض أجزاء الخريطة.",
    "إعادة تحميل الخريطة",
    "مواقع توضيحية"
  ],
  "pt": [
    "Pesquisar nesta zona",
    "Limpar zona do mapa",
    "Não foi possível carregar algumas partes do mapa.",
    "Recarregar o mapa",
    "Locais de exemplo"
  ],
  "pl": [
    "Szukaj w tym obszarze",
    "Wyczyść obszar mapy",
    "Nie udało się wczytać części mapy.",
    "Wczytaj mapę ponownie",
    "Przykładowe lokalizacje"
  ],
  "nl": [
    "Zoek in dit gebied",
    "Wis kaartgebied",
    "Sommige delen van de kaart konden niet worden geladen.",
    "Kaart opnieuw laden",
    "Voorbeeldlocaties"
  ],
  "uk": [
    "Шукати в цій області",
    "Скинути область карти",
    "Не вдалося завантажити частину карти.",
    "Завантажити карту знову",
    "Приклади місць"
  ],
  "ko": [
    "이 지역에서 검색",
    "지도 영역 초기화",
    "지도의 일부를 불러오지 못했습니다.",
    "지도 다시 불러오기",
    "예시 위치"
  ],
  "hr": [
    "Pretraži ovo područje",
    "Poništi područje karte",
    "Nije moguće učitati neke dijelove karte.",
    "Ponovno učitaj kartu",
    "Primjeri lokacija"
  ],
  "ja": [
    "このエリアで検索",
    "地図の範囲をリセット",
    "地図の一部を読み込めませんでした。",
    "地図を再読み込み",
    "参考地点"
  ],
  "zh": [
    "搜索此区域",
    "清除地图范围",
    "部分地图未能加载。",
    "重新加载地图",
    "示例位置"
  ],
  "el": [
    "Αναζήτηση σε αυτή την περιοχή",
    "Επαναφορά περιοχής χάρτη",
    "Δεν ήταν δυνατή η φόρτωση τμημάτων του χάρτη.",
    "Επαναφόρτωση χάρτη",
    "Ενδεικτικές τοποθεσίες"
  ],
  "bg": [
    "Търси в тази област",
    "Изчисти областта на картата",
    "Някои части от картата не се заредиха.",
    "Зареди картата отново",
    "Примерни местоположения"
  ]
} as const satisfies Record<Language, readonly [string,string,string,string,string]>;
