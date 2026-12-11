import type { Audience } from "./types";

/** Who a tool is for (0–4 per project). */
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
