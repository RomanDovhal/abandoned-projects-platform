/**
 * Abandoned Projects's fixed taxonomy — the single source of truth for categorising projects and needs.
 *
 * - Categories → subcategories describe WHAT a tool does (authors pick 1–3 subcategories).
 * - Audiences describe WHO it is for (0–4).
 *
 * Slugs are stable identifiers stored in the database; never rename one without a data migration.
 * `keywords` are diacritic-free word stems (Polish + English) used by the deterministic classifier
 * (mock AI + fallback) and to explain matches. `github` holds an English GitHub Search phrase used
 * when harvesting public repositories for that subcategory.
 */

export interface Subcategory {
  slug: string;
  name: string;
  keywords: readonly string[];
  github: string;
}

export interface Category {
  slug: string;
  name: string;
  description: string;
  subcategories: readonly Subcategory[];
}

export interface Audience {
  slug: string;
  name: string;
  keywords: readonly string[];
}

export const MAX_PROJECT_SUBCATEGORIES = 3;
export const MAX_AUDIENCES = 4;

export const CATEGORIES: readonly Category[] = [
  {
    slug: "kalendarze",
    name: "Rezerwacje i kalendarze",
    description: "Umawianie wizyt, grafiki, rezerwacje miejsc i zapisy na wydarzenia.",
    subcategories: [
      {
        slug: "rezerwacje-wizyt",
        name: "Rezerwacje wizyt i usług",
        keywords: ["rezerwac", "umawian", "wizyt", "booking", "appointment"],
        github: "appointment booking",
      },
      {
        slug: "rezerwacje-sal",
        name: "Rezerwacje sal, miejsc i sprzętu",
        keywords: [
          "rezerwacja sal",
          "sale ",
          "sali ",
          "room booking",
          "desk booking",
          "resource booking",
        ],
        github: "room booking",
      },
      {
        slug: "grafik-pracy",
        name: "Grafik pracy i dyżurów",
        keywords: ["grafik", "dyzur", "shift", "roster", "staff schedul"],
        github: "shift scheduling",
      },
      {
        slug: "wydarzenia",
        name: "Wydarzenia, zapisy i bilety",
        keywords: ["wydarzen", "zapisy", "bilet", "event registration", "events calendar", "rsvp"],
        github: "event registration",
      },
      {
        slug: "terminarze-rozgrywek",
        name: "Terminarze rozgrywek i zawodów",
        keywords: ["rozgryw", "liga ", "ligi ", "turniej", "mecz", "league", "tournament"],
        github: "league scheduler",
      },
    ],
  },
  {
    slug: "klienci-sprzedaz",
    name: "Klienci i sprzedaż",
    description: "Kartoteki klientów, zamówienia, sklepy i oferta.",
    subcategories: [
      {
        slug: "kartoteka-klientow",
        name: "Kartoteka klientów (CRM)",
        keywords: ["kartotek", "klient", "historia zabieg", "crm", "customer"],
        github: "simple crm",
      },
      {
        slug: "zamowienia",
        name: "Zamówienia i przedpłaty",
        keywords: ["zamowien", "przedplat", "preorder", "order form", "orders "],
        github: "order management",
      },
      {
        slug: "sklep-internetowy",
        name: "Sklep internetowy",
        keywords: [
          "sklep internetow",
          "e-commerce",
          "ecommerce",
          "koszyk",
          "online shop",
          "online store",
          "shopping cart",
        ],
        github: "ecommerce shop",
      },
      {
        slug: "lojalnosc-vouchery",
        name: "Programy lojalnościowe i vouchery",
        keywords: ["lojaln", "voucher", "bony ", "loyalty", "gift card"],
        github: "loyalty program",
      },
      {
        slug: "cennik-menu",
        name: "Cennik, menu i oferta",
        keywords: ["cennik", "menu ", "oferta", "price list"],
        github: "digital menu",
      },
    ],
  },
  {
    slug: "finanse",
    name: "Finanse i administracja",
    description: "Faktury, rozliczenia, składki i dokumenty.",
    subcategories: [
      {
        slug: "faktury",
        name: "Faktury i rachunki",
        keywords: ["faktur", "rachun", "invoice", "billing", "paragon"],
        github: "invoice generator",
      },
      {
        slug: "budzet-rozliczenia",
        name: "Budżet, wydatki i rozliczenia",
        keywords: ["budzet", "wydatk", "rozlicz", "budget", "expense", "finance tracker"],
        github: "expense tracker",
      },
      {
        slug: "skladki",
        name: "Składki i opłaty członkowskie",
        keywords: ["skladk", "membership fee", "dues "],
        github: "membership dues",
      },
      {
        slug: "dokumenty-archiwum",
        name: "Dokumenty, umowy i archiwum",
        keywords: ["dokumenty ", "umow", "archiw", "document management", "archive"],
        github: "document management",
      },
    ],
  },
  {
    slug: "organizacje",
    name: "Organizacje i społeczność",
    description: "Narzędzia dla NGO, wspólnot, klubów i lokalnych inicjatyw.",
    subcategories: [
      {
        slug: "wolontariat",
        name: "Wolontariusze i dyżury",
        keywords: ["wolontari", "volunteer"],
        github: "volunteer management",
      },
      {
        slug: "czlonkowie",
        name: "Członkowie i grupy",
        keywords: ["czlonk", "czlonek", "druzyn", "membership", "club management"],
        github: "membership management",
      },
      {
        slug: "zbiorki-darowizny",
        name: "Zbiórki i darowizny",
        keywords: [
          "zbiork",
          "darowizn",
          "paczk",
          "bank zywnosci",
          "donation",
          "fundraising",
          "charity",
        ],
        github: "donation management",
      },
      {
        slug: "zgloszenia-usterek",
        name: "Zgłoszenia, usterki i wnioski",
        keywords: [
          "usterk",
          "usterek",
          "awari",
          "wniosk",
          "issue report",
          "maintenance request",
          "helpdesk",
        ],
        github: "maintenance request",
      },
      {
        slug: "ankiety-glosowania",
        name: "Ankiety, głosowania i konsultacje",
        keywords: ["ankiet", "glosowan", "konsultac", "survey", "polls ", "poll ", "voting"],
        github: "poll voting",
      },
      {
        slug: "ogloszenia",
        name: "Ogłoszenia, aktualności i newsletter",
        keywords: ["ogloszen", "aktualnos", "newsletter", "announcement", "bulletin"],
        github: "newsletter",
      },
    ],
  },
  {
    slug: "edukacja",
    name: "Edukacja i nauka",
    description: "Lekcje, kursy, quizy, dzienniki i biblioteki.",
    subcategories: [
      {
        slug: "lekcje-kursy",
        name: "Lekcje, kursy i korepetycje",
        keywords: [
          "lekcj",
          "kursy ",
          "kursu ",
          "korepetyc",
          "uczen",
          "uczni",
          "lesson",
          "online course",
          "tutor",
          "lms ",
        ],
        github: "tutoring",
      },
      {
        slug: "quizy-fiszki",
        name: "Quizy, testy i fiszki",
        keywords: ["quiz", "fiszk", "flashcard", "egzamin"],
        github: "quiz maker",
      },
      {
        slug: "dziennik-obecnosci",
        name: "Dziennik, obecności i oceny",
        keywords: ["dziennik", "obecnos", "oceny ", "attendance", "gradebook"],
        github: "attendance tracker",
      },
      {
        slug: "biblioteka",
        name: "Biblioteka i wypożyczanie książek",
        keywords: ["bibliotek", "ksiazk", "library management", "book loan", "book lending"],
        github: "library management",
      },
    ],
  },
  {
    slug: "zasoby",
    name: "Magazyn, sprzęt i zasoby",
    description: "Inwentarz, wypożyczalnie, serwis i zapasy.",
    subcategories: [
      {
        slug: "inwentarz",
        name: "Inwentarz i stany magazynowe",
        keywords: ["inwentarz", "magazyn", "ewidencj", "inventory", "stock ", "warehouse"],
        github: "inventory management",
      },
      {
        slug: "wypozyczalnia",
        name: "Wypożyczalnia sprzętu",
        keywords: ["wypozycz", "sprzet", "narzedzi", "lending", "rental", "tool library"],
        github: "equipment lending",
      },
      {
        slug: "serwis-zlecenia",
        name: "Serwis, naprawy i zlecenia",
        keywords: [
          "serwis",
          "napraw",
          "zleceni",
          "warsztat",
          "mechanik",
          "repair",
          "work order",
          "job card",
        ],
        github: "work order",
      },
      {
        slug: "zywnosc-zapasy",
        name: "Żywność, zapasy i daty ważności",
        keywords: [
          "zywnos",
          "spizarn",
          "termin waznosci",
          "pantry",
          "grocery",
          "expiry",
          "food stock",
        ],
        github: "pantry tracker",
      },
    ],
  },
  {
    slug: "zespol",
    name: "Praca zespołowa",
    description: "Zadania, czas pracy, komunikacja i wiedza zespołu.",
    subcategories: [
      {
        slug: "zadania-kanban",
        name: "Zadania i projekty (kanban)",
        keywords: ["zadan", "kanban", "todo", "task manag", "project management"],
        github: "kanban board",
      },
      {
        slug: "czas-pracy",
        name: "Ewidencja czasu pracy",
        keywords: ["czas pracy", "godzin pracy", "timesheet", "time tracking"],
        github: "time tracking",
      },
      {
        slug: "komunikacja",
        name: "Komunikacja i czat zespołu",
        keywords: ["komunikac", "czat", "team chat", "messaging"],
        github: "team chat",
      },
      {
        slug: "baza-wiedzy",
        name: "Baza wiedzy, notatki i wiki",
        keywords: ["baza wiedzy", "notatk", "wiki", "instrukc", "knowledge base", "note taking"],
        github: "wiki",
      },
    ],
  },
  {
    slug: "zdrowie-sport",
    name: "Zdrowie, sport i opieka",
    description: "Gabinety, treningi, opieka nad zwierzętami i seniorami.",
    subcategories: [
      {
        slug: "pacjenci",
        name: "Pacjenci i wizyty medyczne",
        keywords: ["pacjent", "gabinet", "lekarz", "fizjoterap", "patient", "clinic", "medical"],
        github: "clinic management",
      },
      {
        slug: "treningi-karnety",
        name: "Treningi i karnety",
        keywords: ["trening", "karnet", "silowni", "fitness", "workout", "gym "],
        github: "gym management",
      },
      {
        slug: "zwierzeta",
        name: "Zwierzęta: adopcje i opieka",
        keywords: [
          "zwierz",
          "schronisk",
          "adopc",
          "pies ",
          "psow",
          "psy ",
          "kot ",
          "koty ",
          "kotow",
          "weteryn",
          "animal",
          "pets ",
          "pet ",
          "shelter",
        ],
        github: "animal shelter",
      },
      {
        slug: "opieka-seniorzy",
        name: "Opieka nad seniorami i osobami zależnymi",
        keywords: ["seniorow", "seniorz", "opieka nad", "podopieczn", "caregiver", "elderly"],
        github: "caregiver",
      },
    ],
  },
  {
    slug: "tresci-media",
    name: "Strony, treści i media",
    description: "Strony wizytówki, blogi, galerie i formularze.",
    subcategories: [
      {
        slug: "strona-wizytowka",
        name: "Strona wizytówka i portfolio",
        keywords: ["wizytowk", "portfolio", "landing page", "strona internetow", "strona www"],
        github: "portfolio website template",
      },
      {
        slug: "blog-cms",
        name: "Blog i system treści (CMS)",
        keywords: ["blog", "cms ", "artykul", "content management"],
        github: "simple cms",
      },
      {
        slug: "galeria-media",
        name: "Galerie, zdjęcia i nagrania",
        keywords: [
          "galeri",
          "zdjec",
          "nagran",
          "nuty ",
          "nut ",
          "photo",
          "gallery",
          "media library",
        ],
        github: "photo gallery",
      },
      {
        slug: "formularze",
        name: "Formularze i zbieranie zgłoszeń",
        keywords: ["formularz", "form builder", "forms "],
        github: "form builder",
      },
    ],
  },
  {
    slug: "dom-codziennosc",
    name: "Dom i codzienność",
    description: "Zakupy, posiłki, kolekcje i pomoc sąsiedzka.",
    subcategories: [
      {
        slug: "zakupy-posilki",
        name: "Listy zakupów i planowanie posiłków",
        keywords: [
          "lista zakupow",
          "listy zakupow",
          "posilk",
          "przepis",
          "shopping list",
          "meal plan",
          "recipe",
        ],
        github: "meal planner",
      },
      {
        slug: "kolekcje",
        name: "Kolekcje i katalogi (książki, płyty, gry)",
        keywords: [
          "kolekcj",
          "plyt",
          "gry planszow",
          "collection manager",
          "collectibles",
          "board game",
        ],
        github: "collection manager",
      },
      {
        slug: "pomoc-sasiedzka",
        name: "Wymiana i pomoc sąsiedzka",
        keywords: [
          "sasiedz",
          "wymiana ",
          "pomoc sasiedzk",
          "neighbo",
          "sharing economy",
          "mutual aid",
        ],
        github: "mutual aid",
      },
    ],
  },
];

export const AUDIENCES: readonly Audience[] = [
  {
    slug: "uroda",
    name: "Salony urody i fryzjerzy",
    keywords: ["salon", "kosmety", "fryzj", "barber", "uroda", "urody", "beauty", "manicure"],
  },
  {
    slug: "gastronomia",
    name: "Gastronomia i piekarnie",
    keywords: [
      "piekarn",
      "restaurac",
      "kawiarn",
      "gastronom",
      "food truck",
      "bakery",
      "restaurant",
      "cafe ",
    ],
  },
  {
    slug: "handel-rekodzielo",
    name: "Sklepy i rękodzieło",
    keywords: ["sklep", "rekodziel", "handmade", "retail"],
  },
  {
    slug: "uslugi-lokalne",
    name: "Warsztaty i usługi lokalne",
    keywords: ["warsztat", "mechanik", "uslug", "napraw", "repair shop"],
  },
  {
    slug: "zdrowie",
    name: "Gabinety i ochrona zdrowia",
    keywords: ["gabinet", "pacjent", "lekarz", "fizjoterap", "clinic", "healthcare"],
  },
  {
    slug: "sport",
    name: "Kluby sportowe i siłownie",
    keywords: ["sport", "liga ", "klub sportow", "silowni", "trening", "gym ", "football"],
  },
  {
    slug: "ngo",
    name: "Fundacje, stowarzyszenia i NGO",
    keywords: [
      "ngo ",
      "fundacj",
      "stowarzysz",
      "schronisk",
      "harcer",
      "wolontari",
      "bank zywnosci",
      "charity",
      "nonprofit",
    ],
  },
  {
    slug: "edukacja",
    name: "Szkoły, nauczyciele i korepetytorzy",
    keywords: [
      "szkol",
      "nauczyciel",
      "korepetyt",
      "uczni",
      "uczen",
      "school",
      "teacher",
      "student",
    ],
  },
  {
    slug: "kultura",
    name: "Kultura: chóry, domy kultury, kluby",
    keywords: ["kultur", "chor ", "choru", "chorem", "teatr", "muzyk", "choir"],
  },
  {
    slug: "wspolnoty",
    name: "Wspólnoty mieszkaniowe i sąsiedzi",
    keywords: [
      "wspolnot",
      "mieszkanc",
      "bloku",
      "osiedl",
      "sasiedz",
      "housing",
      "tenant",
      "neighbo",
    ],
  },
  {
    slug: "parafie-samorzady",
    name: "Parafie i samorządy lokalne",
    keywords: ["parafi", "gmin", "samorzad", "solectw", "parish", "municipal"],
  },
  {
    slug: "rodziny",
    name: "Osoby prywatne i rodziny",
    keywords: ["rodzin", "domowy", "domowe", "family", "household"],
  },
  {
    slug: "mikrofirmy",
    name: "Mikrofirmy i freelancerzy",
    keywords: ["mikrofirm", "freelanc", "jednoosobow", "small business"],
  },
];

const SUBCATEGORY_INDEX = new Map<string, { sub: Subcategory; category: Category }>(
  CATEGORIES.flatMap((category) =>
    category.subcategories.map((sub) => [sub.slug, { sub, category }] as const),
  ),
);
const CATEGORY_INDEX = new Map(CATEGORIES.map((category) => [category.slug, category]));
const AUDIENCE_INDEX = new Map(AUDIENCES.map((audience) => [audience.slug, audience]));

export const SUBCATEGORY_SLUGS: readonly string[] = [...SUBCATEGORY_INDEX.keys()];
export const AUDIENCE_SLUGS: readonly string[] = AUDIENCES.map((audience) => audience.slug);
export const CATEGORY_SLUGS: readonly string[] = CATEGORIES.map((category) => category.slug);

export function isSubcategorySlug(slug: string): boolean {
  return SUBCATEGORY_INDEX.has(slug);
}
export function isAudienceSlug(slug: string): boolean {
  return AUDIENCE_INDEX.has(slug);
}
export function getCategory(slug: string): Category | undefined {
  return CATEGORY_INDEX.get(slug);
}
export function getSubcategory(slug: string): Subcategory | undefined {
  return SUBCATEGORY_INDEX.get(slug)?.sub;
}
export function getCategoryOfSubcategory(slug: string): Category | undefined {
  return SUBCATEGORY_INDEX.get(slug)?.category;
}
export function getAudience(slug: string): Audience | undefined {
  return AUDIENCE_INDEX.get(slug);
}
export function subcategoryName(slug: string): string {
  return getSubcategory(slug)?.name ?? slug;
}
export function audienceName(slug: string): string {
  return getAudience(slug)?.name ?? slug;
}

/** Keeps known slugs only, de-duplicated, in the given order, capped at `max`. */
export function sanitizeSlugs(
  values: readonly string[] | undefined,
  isKnown: (slug: string) => boolean,
  max: number,
): string[] {
  const out: string[] = [];
  for (const value of values ?? []) {
    const slug = value.trim();
    if (isKnown(slug) && !out.includes(slug)) out.push(slug);
    if (out.length >= max) break;
  }
  return out;
}

/** The taxonomy as a compact prompt section for the AI (slug — name). */
export function taxonomyPromptSection(): string {
  const categories = CATEGORIES.map(
    (category) =>
      `${category.name}:\n${category.subcategories.map((sub) => `  - ${sub.slug} — ${sub.name}`).join("\n")}`,
  ).join("\n");
  const audiences = AUDIENCES.map((audience) => `  - ${audience.slug} — ${audience.name}`).join(
    "\n",
  );
  return `PODKATEGORIE (co robi narzędzie):\n${categories}\n\nODBIORCY (dla kogo):\n${audiences}`;
}

const POLISH_MAP: Record<string, string> = {
  ą: "a",
  ć: "c",
  ę: "e",
  ł: "l",
  ń: "n",
  ó: "o",
  ś: "s",
  ź: "z",
  ż: "z",
};

export function normalizeForKeywords(text: string): string {
  return ` ${text
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (char) => POLISH_MAP[char] ?? char)
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;
}

function keywordHits(normalized: string, keywords: readonly string[]): number {
  let hits = 0;
  for (const keyword of keywords) {
    // Stem match: the keyword must start a word ("rezerwac" matches "rezerwacji"). A keyword
    // ending with a space must also end the word ("kot " matches "kot" but not "Kotlin").
    const core = normalizeForKeywords(keyword).trim();
    if (!core) continue;
    const needle = keyword.endsWith(" ") ? ` ${core} ` : ` ${core}`;
    if (normalized.includes(needle)) hits += core.includes(" ") ? 2 : 1;
  }
  return hits;
}

export interface TaxonomyGuess {
  subcategories: string[];
  audiences: string[];
}

/**
 * Deterministic keyword classifier: ranks subcategories/audiences by stem hits.
 * Used by the mock AI provider, as a fallback when the AI is unavailable, and for needs.
 */
export function classifyText(
  text: string,
  maxSubcategories: number = MAX_PROJECT_SUBCATEGORIES,
  maxAudiences: number = MAX_AUDIENCES,
): TaxonomyGuess {
  const normalized = normalizeForKeywords(text);
  const rank = <T extends { slug: string; keywords: readonly string[] }>(items: readonly T[]) =>
    items
      .map((item, order) => ({
        slug: item.slug,
        hits: keywordHits(normalized, item.keywords),
        order,
      }))
      .filter((entry) => entry.hits > 0)
      .sort((a, b) => b.hits - a.hits || a.order - b.order);

  const subs = rank(CATEGORIES.flatMap((category) => category.subcategories));
  return {
    subcategories: subs.slice(0, maxSubcategories).map((entry) => entry.slug),
    audiences: rank(AUDIENCES)
      .slice(0, maxAudiences)
      .map((entry) => entry.slug),
  };
}
