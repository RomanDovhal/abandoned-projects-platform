import { describe, expect, it } from "vitest";
import {
  getLicenceInfo,
  isKnownLicence,
  licenceSummary,
  normalizeSpdx,
  spdxIdsForFilter,
  UNKNOWN_LICENCE,
} from "@/server/licences";

describe("licence reference", () => {
  it("normalises SPDX ids and legacy labels", () => {
    expect(normalizeSpdx("mit")).toBe("MIT");
    expect(normalizeSpdx("BSD-3")).toBe("BSD-3-Clause");
    expect(normalizeSpdx("GPL-3.0-or-later")).toBe("GPL-3.0");
    expect(normalizeSpdx("Inna/Brak")).toBe(UNKNOWN_LICENCE);
    expect(normalizeSpdx("")).toBe(UNKNOWN_LICENCE);
    expect(normalizeSpdx("EUPL-1.1")).toBe("EUPL-1.1");
    expect(normalizeSpdx("<script>")).toBe(UNKNOWN_LICENCE);
  });

  it("explains rights in plain Polish", () => {
    expect(licenceSummary("MIT")).toEqual([
      "Możesz używać także w firmie",
      "Możesz zmieniać i dostosowywać",
      "Zachowaj informację o autorze",
    ]);
    expect(licenceSummary("GPL-3.0")).toContain("Udostępniane zmiany muszą pozostać otwarte");
    expect(licenceSummary("AGPL-3.0").at(-1)).toMatch(/online/);
    expect(licenceSummary("CC-BY-NC-4.0")[0]).toBe("Tylko do użytku niekomercyjnego");
    expect(licenceSummary(null)[0]).toMatch(/zapytaj autora/);
  });

  it("treats unknown licences as not safe for commercial use", () => {
    expect(isKnownLicence("EUPL-1.1")).toBe(false);
    expect(getLicenceInfo("EUPL-1.1")).toMatchObject({ kind: "unknown", commercialUse: false });
  });

  it("maps catalogue filters onto SPDX ids", () => {
    const commercial = spdxIdsForFilter("komercyjnie");
    expect(commercial).toEqual(expect.arrayContaining(["MIT", "GPL-3.0", "Apache-2.0"]));
    expect(commercial).not.toContain("CC-BY-NC-4.0");
    const permissive = spdxIdsForFilter("swobodna");
    expect(permissive).toContain("MIT");
    expect(permissive).not.toContain("GPL-3.0");
    expect(spdxIdsForFilter("copyleft")).toEqual(
      expect.arrayContaining(["GPL-3.0", "AGPL-3.0", "MPL-2.0"]),
    );
  });
});
