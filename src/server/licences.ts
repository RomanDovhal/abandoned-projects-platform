/**
 * Licence reference: SPDX id → what a non-technical user may do with the project.
 * Shared by the server (filters, AI prompts) and the browser (badges, licence picker).
 */

export type LicenceKind =
  | "public-domain"
  | "permissive"
  | "weak-copyleft"
  | "copyleft"
  | "network-copyleft"
  | "non-commercial"
  | "unknown";

export interface LicenceInfo {
  spdx: string;
  name: string;
  kind: LicenceKind;
  commercialUse: boolean;
  attributionRequired: boolean;
  /** Changes / derived works must stay open under the same licence. */
  shareChanges: boolean;
}

export const UNKNOWN_LICENCE = "NOASSERTION";

const L = (
  spdx: string,
  name: string,
  kind: LicenceKind,
  commercialUse = true,
  attributionRequired = true,
): LicenceInfo => ({
  spdx,
  name,
  kind,
  commercialUse,
  attributionRequired,
  shareChanges: kind === "weak-copyleft" || kind === "copyleft" || kind === "network-copyleft",
});

export const LICENCES: readonly LicenceInfo[] = [
  L("MIT", "MIT", "permissive"),
  L("Apache-2.0", "Apache 2.0", "permissive"),
  L("BSD-3-Clause", "BSD 3-Clause", "permissive"),
  L("BSD-2-Clause", "BSD 2-Clause", "permissive"),
  L("ISC", "ISC", "permissive"),
  L("0BSD", "Zero-Clause BSD", "public-domain", true, false),
  L("Zlib", "zlib", "permissive"),
  L("PostgreSQL", "PostgreSQL", "permissive"),
  L("BSL-1.0", "Boost 1.0", "permissive"),
  L("Unlicense", "The Unlicense", "public-domain", true, false),
  L("CC0-1.0", "CC0 1.0 (domena publiczna)", "public-domain", true, false),
  L("WTFPL", "WTFPL", "public-domain", true, false),
  L("MIT-0", "MIT No Attribution", "public-domain", true, false),
  L("Artistic-2.0", "Artistic License 2.0", "permissive"),
  L("UPL-1.0", "Universal Permissive License 1.0", "permissive"),
  L("MPL-2.0", "Mozilla Public License 2.0", "weak-copyleft"),
  L("LGPL-2.1", "GNU LGPL 2.1", "weak-copyleft"),
  L("LGPL-3.0", "GNU LGPL 3.0", "weak-copyleft"),
  L("EPL-2.0", "Eclipse Public License 2.0", "weak-copyleft"),
  L("GPL-2.0", "GNU GPL 2.0", "copyleft"),
  L("GPL-3.0", "GNU GPL 3.0", "copyleft"),
  L("EUPL-1.2", "European Union Public Licence 1.2", "copyleft"),
  L("AGPL-3.0", "GNU AGPL 3.0", "network-copyleft"),
  L("CC-BY-4.0", "Creative Commons BY 4.0", "permissive"),
  L("CC-BY-SA-4.0", "Creative Commons BY-SA 4.0", "copyleft"),
  L("CC-BY-NC-4.0", "Creative Commons BY-NC 4.0", "non-commercial", false),
  L("CC-BY-NC-SA-4.0", "Creative Commons BY-NC-SA 4.0", "non-commercial", false),
];

const BY_ID = new Map(LICENCES.map((licence) => [licence.spdx.toUpperCase(), licence]));

const ALIASES: Record<string, string> = {
  "BSD-3": "BSD-3-Clause",
  "BSD-2": "BSD-2-Clause",
  "GPL-3.0-ONLY": "GPL-3.0",
  "GPL-3.0-OR-LATER": "GPL-3.0",
  GPL3: "GPL-3.0",
  "GPL-2.0-ONLY": "GPL-2.0",
  "GPL-2.0-OR-LATER": "GPL-2.0",
  "LGPL-3.0-ONLY": "LGPL-3.0",
  "LGPL-3.0-OR-LATER": "LGPL-3.0",
  "LGPL-2.1-ONLY": "LGPL-2.1",
  "LGPL-2.1-OR-LATER": "LGPL-2.1",
  "AGPL-3.0-ONLY": "AGPL-3.0",
  "AGPL-3.0-OR-LATER": "AGPL-3.0",
  APACHE: "Apache-2.0",
  "APACHE 2.0": "Apache-2.0",
  "INNA/BRAK": UNKNOWN_LICENCE,
  NONE: UNKNOWN_LICENCE,
  OTHER: UNKNOWN_LICENCE,
};

/** Canonical SPDX id for known licences and aliases; other non-empty ids are kept as-is. */
export function normalizeSpdx(value: string | null | undefined): string {
  const raw = value?.trim();
  if (!raw) return UNKNOWN_LICENCE;
  const upper = raw.toUpperCase();
  const alias = ALIASES[upper];
  if (alias) return alias;
  return BY_ID.get(upper)?.spdx ?? (/^[A-Za-z0-9.+-]{1,40}$/.test(raw) ? raw : UNKNOWN_LICENCE);
}

/** True for licences in the reference table (i.e. ones we can explain to users). */
export function isKnownLicence(value: string | null | undefined): boolean {
  return BY_ID.has(normalizeSpdx(value).toUpperCase());
}

export function getLicenceInfo(value: string | null | undefined): LicenceInfo {
  const spdx = normalizeSpdx(value);
  return (
    BY_ID.get(spdx.toUpperCase()) ?? {
      spdx,
      name: spdx === UNKNOWN_LICENCE ? "Brak lub nieznana licencja" : spdx,
      kind: "unknown",
      commercialUse: false,
      attributionRequired: true,
      shareChanges: false,
    }
  );
}

export const LICENCE_KIND_LABELS: Record<LicenceKind, string> = {
  "public-domain": "Domena publiczna",
  permissive: "Licencja swobodna",
  "weak-copyleft": "Słaby copyleft",
  copyleft: "Copyleft",
  "network-copyleft": "Copyleft (także dla usług online)",
  "non-commercial": "Tylko niekomercyjnie",
  unknown: "Licencja nieokreślona",
};

/** Plain-Polish statements for badges on project cards. */
export function licenceSummary(value: string | null | undefined): string[] {
  const info = getLicenceInfo(value);
  if (info.kind === "unknown") {
    return ["Brak jasnej licencji — przed użyciem zapytaj autora o zgodę"];
  }
  const lines = [
    info.commercialUse ? "Możesz używać także w firmie" : "Tylko do użytku niekomercyjnego",
    "Możesz zmieniać i dostosowywać",
  ];
  if (info.attributionRequired) lines.push("Zachowaj informację o autorze");
  if (info.kind === "network-copyleft") {
    lines.push("Zmiany muszą być otwarte — także gdy udostępniasz aplikację online");
  } else if (info.shareChanges) {
    lines.push("Udostępniane zmiany muszą pozostać otwarte");
  }
  return lines;
}

/** Catalogue licence filters (query value → predicate). */
export const LICENCE_FILTERS = {
  komercyjnie: {
    label: "Można używać w firmie",
    test: (info: LicenceInfo) => info.commercialUse,
  },
  swobodna: {
    label: "Bez obowiązku otwierania zmian",
    test: (info: LicenceInfo) =>
      info.commercialUse && (info.kind === "permissive" || info.kind === "public-domain"),
  },
  copyleft: {
    label: "Zmiany muszą pozostać otwarte",
    test: (info: LicenceInfo) => info.shareChanges,
  },
} as const;

export type LicenceFilter = keyof typeof LICENCE_FILTERS;
export const LICENCE_FILTER_KEYS = Object.keys(LICENCE_FILTERS) as LicenceFilter[];

/** SPDX ids (from the reference table) that satisfy a catalogue licence filter. */
export function spdxIdsForFilter(filter: LicenceFilter): string[] {
  const predicate = LICENCE_FILTERS[filter].test;
  return LICENCES.filter((licence) => predicate(licence)).map((licence) => licence.spdx);
}
