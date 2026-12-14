/** A market is independent of the user's interface language. */
export interface MarketArea {
  id: string;
  name: string;
  aliases: readonly string[];
}
export interface Market {
  id: string;
  city: string;
  country: string;
  countryCode: string;
  currency: string;
  priceLocale: string;
  currencyTokens: readonly string[];
  timeZone: string;
  map: { latitude: number; longitude: number; zoom: number };
  areas: readonly MarketArea[];
  status: "demo" | "active";
  /** Other spellings users may type (e.g. Turkish or local names). */
  cityAliases?: readonly string[];
  /** Other spellings of the country, used when matching listings. */
  countryAliases?: readonly string[];
  /** Picked for automatic detection when several cities share a time zone. */
  timeZoneDefault?: boolean;
}

// --------------------------------------------------------------------
// Country data shared by every city in that country.
// --------------------------------------------------------------------

type CountryInfo = Pick<
  Market,
  "country" | "countryCode" | "currency" | "priceLocale" | "currencyTokens" | "timeZone" | "countryAliases"
>;

const EUR = ["€", "eur", "euro"] as const;

const countries = {
  TR: { country: "Türkiye", countryCode: "TR", currency: "TRY", priceLocale: "tr-TR", currencyTokens: ["₺", "try", "tl"], timeZone: "Europe/Istanbul", countryAliases: ["Turkey", "Turkiye"] },
  DE: { country: "Germany", countryCode: "DE", currency: "EUR", priceLocale: "de-DE", currencyTokens: EUR, timeZone: "Europe/Berlin", countryAliases: ["Almanya", "Deutschland"] },
  FR: { country: "France", countryCode: "FR", currency: "EUR", priceLocale: "fr-FR", currencyTokens: EUR, timeZone: "Europe/Paris", countryAliases: ["Fransa"] },
  ES: { country: "Spain", countryCode: "ES", currency: "EUR", priceLocale: "es-ES", currencyTokens: EUR, timeZone: "Europe/Madrid", countryAliases: ["İspanya", "España"] },
  IT: { country: "Italy", countryCode: "IT", currency: "EUR", priceLocale: "it-IT", currencyTokens: EUR, timeZone: "Europe/Rome", countryAliases: ["İtalya", "Italia"] },
  PT: { country: "Portugal", countryCode: "PT", currency: "EUR", priceLocale: "pt-PT", currencyTokens: EUR, timeZone: "Europe/Lisbon", countryAliases: ["Portekiz"] },
  NL: { country: "Netherlands", countryCode: "NL", currency: "EUR", priceLocale: "nl-NL", currencyTokens: EUR, timeZone: "Europe/Amsterdam", countryAliases: ["Hollanda", "Nederland", "The Netherlands"] },
  BE: { country: "Belgium", countryCode: "BE", currency: "EUR", priceLocale: "fr-BE", currencyTokens: EUR, timeZone: "Europe/Brussels", countryAliases: ["Belçika", "Belgique", "België"] },
  AT: { country: "Austria", countryCode: "AT", currency: "EUR", priceLocale: "de-AT", currencyTokens: EUR, timeZone: "Europe/Vienna", countryAliases: ["Avusturya", "Österreich"] },
  PL: { country: "Poland", countryCode: "PL", currency: "PLN", priceLocale: "pl-PL", currencyTokens: ["zł", "zl", "pln"], timeZone: "Europe/Warsaw", countryAliases: ["Polonya", "Polska"] },
  CZ: { country: "Czechia", countryCode: "CZ", currency: "CZK", priceLocale: "cs-CZ", currencyTokens: ["kč", "kc", "czk"], timeZone: "Europe/Prague", countryAliases: ["Çekya", "Czech Republic", "Česko"] },
  HU: { country: "Hungary", countryCode: "HU", currency: "HUF", priceLocale: "hu-HU", currencyTokens: ["ft", "huf"], timeZone: "Europe/Budapest", countryAliases: ["Macaristan", "Magyarország"] },
  IE: { country: "Ireland", countryCode: "IE", currency: "EUR", priceLocale: "en-IE", currencyTokens: EUR, timeZone: "Europe/Dublin", countryAliases: ["İrlanda", "Éire"] },
  DK: { country: "Denmark", countryCode: "DK", currency: "DKK", priceLocale: "da-DK", currencyTokens: ["kr", "dkk"], timeZone: "Europe/Copenhagen", countryAliases: ["Danimarka", "Danmark"] },
  SE: { country: "Sweden", countryCode: "SE", currency: "SEK", priceLocale: "sv-SE", currencyTokens: ["kr", "sek"], timeZone: "Europe/Stockholm", countryAliases: ["İsveç", "Sverige"] },
  FI: { country: "Finland", countryCode: "FI", currency: "EUR", priceLocale: "fi-FI", currencyTokens: EUR, timeZone: "Europe/Helsinki", countryAliases: ["Finlandiya", "Suomi"] },
  NO: { country: "Norway", countryCode: "NO", currency: "NOK", priceLocale: "nb-NO", currencyTokens: ["kr", "nok"], timeZone: "Europe/Oslo", countryAliases: ["Norveç", "Norge"] },
  GR: { country: "Greece", countryCode: "GR", currency: "EUR", priceLocale: "el-GR", currencyTokens: EUR, timeZone: "Europe/Athens", countryAliases: ["Yunanistan", "Ελλάδα"] },
  RO: { country: "Romania", countryCode: "RO", currency: "RON", priceLocale: "ro-RO", currencyTokens: ["lei", "ron"], timeZone: "Europe/Bucharest", countryAliases: ["Romanya", "România"] },
  BG: { country: "Bulgaria", countryCode: "BG", currency: "EUR", priceLocale: "bg-BG", currencyTokens: EUR, timeZone: "Europe/Sofia", countryAliases: ["Bulgaristan", "България"] },
  HR: { country: "Croatia", countryCode: "HR", currency: "EUR", priceLocale: "hr-HR", currencyTokens: EUR, timeZone: "Europe/Zagreb", countryAliases: ["Hırvatistan", "Hrvatska"] },
  SI: { country: "Slovenia", countryCode: "SI", currency: "EUR", priceLocale: "sl-SI", currencyTokens: EUR, timeZone: "Europe/Ljubljana", countryAliases: ["Slovenya", "Slovenija"] },
  SK: { country: "Slovakia", countryCode: "SK", currency: "EUR", priceLocale: "sk-SK", currencyTokens: EUR, timeZone: "Europe/Bratislava", countryAliases: ["Slovakya", "Slovensko"] },
  LT: { country: "Lithuania", countryCode: "LT", currency: "EUR", priceLocale: "lt-LT", currencyTokens: EUR, timeZone: "Europe/Vilnius", countryAliases: ["Litvanya", "Lietuva"] },
  LV: { country: "Latvia", countryCode: "LV", currency: "EUR", priceLocale: "lv-LV", currencyTokens: EUR, timeZone: "Europe/Riga", countryAliases: ["Letonya", "Latvija"] },
  EE: { country: "Estonia", countryCode: "EE", currency: "EUR", priceLocale: "et-EE", currencyTokens: EUR, timeZone: "Europe/Tallinn", countryAliases: ["Estonya", "Eesti"] },
  MT: { country: "Malta", countryCode: "MT", currency: "EUR", priceLocale: "mt-MT", currencyTokens: EUR, timeZone: "Europe/Malta" },
  LU: { country: "Luxembourg", countryCode: "LU", currency: "EUR", priceLocale: "fr-LU", currencyTokens: EUR, timeZone: "Europe/Luxembourg", countryAliases: ["Lüksemburg"] },
  IS: { country: "Iceland", countryCode: "IS", currency: "ISK", priceLocale: "is-IS", currencyTokens: ["kr", "isk"], timeZone: "Atlantic/Reykjavik", countryAliases: ["İzlanda", "Ísland"] },
} as const satisfies Record<string, CountryInfo>;

type CountryCode = keyof typeof countries;

/**
 * Erasmus+ programme city. Coordinates are approximate city centres
 * used only to frame the map; they are not listing locations.
 */
function city(
  code: CountryCode,
  slug: string,
  name: string,
  latitude: number,
  longitude: number,
  cityAliases: readonly string[] = [],
  extra: { zoom?: number; timeZoneDefault?: boolean } = {}
): Market {
  const info = countries[code];
  return {
    id: `${code.toLowerCase()}-${slug}`,
    city: name,
    ...info,
    map: { latitude, longitude, zoom: extra.zoom ?? 12 },
    areas: [],
    status: "active",
    cityAliases,
    timeZoneDefault: extra.timeZoneDefault,
  };
}

const capital = { timeZoneDefault: true } as const;

export const markets: readonly Market[] = [
  // The sample market must stay first (see sampleMarket below).
  {
    id: "tr-istanbul",
    city: "Istanbul",
    ...countries.TR,
    map: { latitude: 41.03, longitude: 29.015, zoom: 12 },
    areas: [
      { id: "kadikoy", name: "Kadıköy", aliases: ["kadikoy"] },
      { id: "besiktas", name: "Beşiktaş", aliases: ["besiktas"] },
      { id: "sisli", name: "Şişli", aliases: ["sisli"] },
    ],
    status: "demo",
    cityAliases: ["İstanbul"],
    timeZoneDefault: true,
  },

  // Türkiye
  city("TR", "ankara", "Ankara", 39.925, 32.866),
  city("TR", "izmir", "İzmir", 38.423, 27.143, ["Izmir"]),
  city("TR", "eskisehir", "Eskişehir", 39.776, 30.520),
  city("TR", "antalya", "Antalya", 36.897, 30.713),
  city("TR", "bursa", "Bursa", 40.195, 29.060),
  city("TR", "konya", "Konya", 37.871, 32.485),

  // Germany
  city("DE", "berlin", "Berlin", 52.520, 13.405, [], capital),
  city("DE", "munich", "Munich", 48.137, 11.575, ["Münih", "München", "Munchen"]),
  city("DE", "hamburg", "Hamburg", 53.551, 9.993),
  city("DE", "cologne", "Cologne", 50.938, 6.960, ["Köln", "Koln"]),
  city("DE", "frankfurt", "Frankfurt", 50.110, 8.682, ["Frankfurt am Main"]),
  city("DE", "heidelberg", "Heidelberg", 49.398, 8.672),
  city("DE", "aachen", "Aachen", 50.776, 6.084),
  city("DE", "dresden", "Dresden", 51.050, 13.737),
  city("DE", "leipzig", "Leipzig", 51.340, 12.375),
  city("DE", "stuttgart", "Stuttgart", 48.776, 9.183),

  // France
  city("FR", "paris", "Paris", 48.857, 2.352, [], capital),
  city("FR", "lyon", "Lyon", 45.764, 4.836),
  city("FR", "toulouse", "Toulouse", 43.605, 1.444),
  city("FR", "lille", "Lille", 50.629, 3.057),
  city("FR", "bordeaux", "Bordeaux", 44.838, -0.579),
  city("FR", "strasbourg", "Strasbourg", 48.573, 7.752, ["Strazburg"]),
  city("FR", "grenoble", "Grenoble", 45.188, 5.725),
  city("FR", "montpellier", "Montpellier", 43.611, 3.877),

  // Spain
  city("ES", "madrid", "Madrid", 40.417, -3.704, [], capital),
  city("ES", "barcelona", "Barcelona", 41.385, 2.173),
  city("ES", "valencia", "Valencia", 39.470, -0.376),
  city("ES", "seville", "Seville", 37.389, -5.984, ["Sevilla"]),
  city("ES", "granada", "Granada", 37.177, -3.599),
  city("ES", "salamanca", "Salamanca", 40.970, -5.663),
  city("ES", "bilbao", "Bilbao", 43.263, -2.935),
  city("ES", "malaga", "Málaga", 36.721, -4.421, ["Malaga"]),

  // Italy
  city("IT", "rome", "Rome", 41.903, 12.496, ["Roma"], capital),
  city("IT", "milan", "Milan", 45.464, 9.190, ["Milano"]),
  city("IT", "bologna", "Bologna", 44.494, 11.343),
  city("IT", "florence", "Florence", 43.770, 11.256, ["Floransa", "Firenze"]),
  city("IT", "turin", "Turin", 45.070, 7.687, ["Torino"]),
  city("IT", "padua", "Padua", 45.406, 11.877, ["Padova"]),
  city("IT", "naples", "Naples", 40.852, 14.268, ["Napoli"]),
  city("IT", "pisa", "Pisa", 43.723, 10.402),

  // Portugal
  city("PT", "lisbon", "Lisbon", 38.722, -9.139, ["Lizbon", "Lisboa"], capital),
  city("PT", "porto", "Porto", 41.158, -8.629),
  city("PT", "coimbra", "Coimbra", 40.203, -8.410),

  // Netherlands
  city("NL", "amsterdam", "Amsterdam", 52.368, 4.904, [], capital),
  city("NL", "rotterdam", "Rotterdam", 51.924, 4.478),
  city("NL", "utrecht", "Utrecht", 52.091, 5.122),
  city("NL", "leiden", "Leiden", 52.160, 4.497),
  city("NL", "groningen", "Groningen", 53.219, 6.567),
  city("NL", "eindhoven", "Eindhoven", 51.441, 5.470),

  // Belgium
  city("BE", "brussels", "Brussels", 50.850, 4.352, ["Brüksel", "Bruxelles", "Brussel"], capital),
  city("BE", "leuven", "Leuven", 50.880, 4.700, ["Louvain"]),
  city("BE", "ghent", "Ghent", 51.054, 3.717, ["Gent"]),
  city("BE", "antwerp", "Antwerp", 51.219, 4.402, ["Anvers", "Antwerpen"]),

  // Austria
  city("AT", "vienna", "Vienna", 48.208, 16.373, ["Viyana", "Wien"], capital),
  city("AT", "graz", "Graz", 47.071, 15.440),
  city("AT", "innsbruck", "Innsbruck", 47.269, 11.404),
  city("AT", "salzburg", "Salzburg", 47.809, 13.055),

  // Poland
  city("PL", "warsaw", "Warsaw", 52.230, 21.012, ["Varşova", "Warszawa"], capital),
  city("PL", "krakow", "Kraków", 50.065, 19.945, ["Krakow", "Krakov"]),
  city("PL", "wroclaw", "Wrocław", 51.108, 17.039, ["Wroclaw"]),
  city("PL", "gdansk", "Gdańsk", 54.352, 18.646, ["Gdansk"]),
  city("PL", "poznan", "Poznań", 52.406, 16.925, ["Poznan"]),
  city("PL", "lodz", "Łódź", 51.759, 19.456, ["Lodz"]),

  // Czechia
  city("CZ", "prague", "Prague", 50.076, 14.438, ["Prag", "Praha"], capital),
  city("CZ", "brno", "Brno", 49.195, 16.608),

  // Hungary
  city("HU", "budapest", "Budapest", 47.498, 19.040, ["Budapeşte"], capital),
  city("HU", "szeged", "Szeged", 46.253, 20.141),
  city("HU", "debrecen", "Debrecen", 47.532, 21.627),

  // Ireland
  city("IE", "dublin", "Dublin", 53.350, -6.260, [], capital),
  city("IE", "cork", "Cork", 51.899, -8.476),
  city("IE", "galway", "Galway", 53.271, -9.057),

  // Denmark
  city("DK", "copenhagen", "Copenhagen", 55.676, 12.568, ["Kopenhag", "København"], capital),
  city("DK", "aarhus", "Aarhus", 56.163, 10.204, ["Århus"]),

  // Sweden
  city("SE", "stockholm", "Stockholm", 59.329, 18.069, ["Stokholm"], capital),
  city("SE", "uppsala", "Uppsala", 59.859, 17.639),
  city("SE", "lund", "Lund", 55.705, 13.191),
  city("SE", "gothenburg", "Gothenburg", 57.709, 11.975, ["Göteborg"]),

  // Finland
  city("FI", "helsinki", "Helsinki", 60.170, 24.938, [], capital),
  city("FI", "tampere", "Tampere", 61.498, 23.761),
  city("FI", "turku", "Turku", 60.452, 22.267),

  // Norway
  city("NO", "oslo", "Oslo", 59.914, 10.752, [], capital),
  city("NO", "bergen", "Bergen", 60.393, 5.324),
  city("NO", "trondheim", "Trondheim", 63.431, 10.395),

  // Greece
  city("GR", "athens", "Athens", 37.984, 23.728, ["Atina", "Athina"], capital),
  city("GR", "thessaloniki", "Thessaloniki", 40.640, 22.944, ["Selanik"]),

  // Romania
  city("RO", "bucharest", "Bucharest", 44.427, 26.103, ["Bükreş", "București"], capital),
  city("RO", "cluj-napoca", "Cluj-Napoca", 46.771, 23.624, ["Cluj"]),

  // Bulgaria
  city("BG", "sofia", "Sofia", 42.698, 23.322, ["Sofya"], capital),
  city("BG", "plovdiv", "Plovdiv", 42.136, 24.745, ["Filibe"]),

  // Croatia
  city("HR", "zagreb", "Zagreb", 45.815, 15.982, [], capital),
  city("HR", "split", "Split", 43.508, 16.440),

  // Slovenia, Slovakia
  city("SI", "ljubljana", "Ljubljana", 46.056, 14.506, [], capital),
  city("SK", "bratislava", "Bratislava", 48.149, 17.107, [], capital),

  // Baltics
  city("LT", "vilnius", "Vilnius", 54.687, 25.280, [], capital),
  city("LT", "kaunas", "Kaunas", 54.899, 23.904),
  city("LV", "riga", "Riga", 56.950, 24.105, ["Rīga"], capital),
  city("EE", "tallinn", "Tallinn", 59.437, 24.754, [], capital),
  city("EE", "tartu", "Tartu", 58.378, 26.729),

  // Malta, Luxembourg, Iceland
  city("MT", "valletta", "Valletta", 35.899, 14.514, ["Malta"], capital),
  city("LU", "luxembourg", "Luxembourg", 49.612, 6.130, ["Lüksemburg", "Luxemburg"], capital),
  city("IS", "reykjavik", "Reykjavík", 64.147, -21.942, ["Reykjavik"], capital),
];

// This identifies the existing sample data, NOT the visitor’s default city.
export const SAMPLE_MARKET_ID = "tr-istanbul";
/** Legacy compatibility only. Do not use to select a visitor region. */
export const DEFAULT_MARKET_ID = SAMPLE_MARKET_ID;
export function getMarket(id: string): Market | undefined {
  return markets.find(market => market.id === id);
}
export const sampleMarket: Market = markets[0];
/** Legacy alias for existing demo data consumers. */
export const pilotMarket = sampleMarket;
export function mapCenter(market: Market): [number, number] {
  return [market.map.latitude, market.map.longitude];
}

/** Case-, accent- and Turkish-ı-insensitive comparison key. */
export const foldCity = (value: string) => value.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ı/g, "i");

/** Every name a city can be typed as (folded). */
function cityKeys(market: Market): string[] {
  return [market.city, ...(market.cityAliases ?? [])].map(foldCity);
}

/** Every name the country can be written as (folded). */
function countryKeys(market: Market): string[] {
  return [market.country, market.countryCode, ...(market.countryAliases ?? [])].map(foldCity);
}

export function marketForCity(city: string): Market | undefined {
  const key = foldCity(city);
  if (!key) return undefined;
  return markets.find(m => {
    const names = cityKeys(m);
    const countriesForMarket = countryKeys(m);
    if (names.includes(key)) return true;
    // "Rome, Italy" / "Roma, IT" style input.
    const [cityPart, countryPart] = key.split(",").map(part => part.trim());
    return Boolean(countryPart) && names.includes(cityPart) && countriesForMarket.includes(countryPart);
  });
}

/** True when a listing's country belongs to the market (any spelling). */
export function sameMarketCountry(market: Market, country: string): boolean {
  return countryKeys(market).includes(foldCity(country));
}

/**
 * True when a listing belongs to the selected region.
 * Matching ignores letter case, accents and known alternative names.
 */
export function roomInRegion(
  regionCity: string,
  market: Market | undefined,
  room: { city: string; country: string }
): boolean {
  const roomCity = foldCity(room.city);
  const selected = foldCity(regionCity);
  const cityMatches = market
    ? cityKeys(market).includes(roomCity)
    : roomCity === selected || foldCity(`${room.city}, ${room.country}`) === selected;
  return cityMatches && (!market || sameMarketCountry(market, room.country));
}

export function marketForTimeZone(zone: string): Market | undefined {
  const matches = markets.filter(m => m.timeZone === zone);
  if (matches.length === 1) return matches[0];
  return matches.find(m => m.timeZoneDefault);
}
export function timeZoneLabel(zone: string): string {
  if (!zone || !zone.includes("/") || zone.startsWith("Etc/")) return "";
  return zone.split("/").at(-1)!.replace(/_/g, " ");
}

/** Title-case free-text city input that matches no known market. */
export function displayCity(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map(word => {
      const [first = "", ...rest] = Array.from(word);
      return first.toLocaleUpperCase() + rest.join("").toLocaleLowerCase();
    })
    .join(" ");
}
