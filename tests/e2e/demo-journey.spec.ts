import { expect, test } from "@playwright/test";

const SALON_QUERY =
  "Prowadzę mały salon kosmetyczny, potrzebuję prostego kalendarza rezerwacji wizyt i kartoteki klientek z historią zabiegów.";
const NICHE_QUERY = "system do zarządzania pasieką z czujnikami temperatury w ulach";

test.describe("Abandoned Projects demo journey", () => {
  test("seeker matches the salon project first and sends a co-development request", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByLabel("Opis potrzeby").fill(SALON_QUERY);
    await page.getByRole("button", { name: "Znajdź projekty" }).click();

    await expect(page.getByRole("heading", { name: "Pasujące projekty" })).toBeFocused();
    const firstMatch = page.locator("ol > li").first();
    await expect(firstMatch).toContainText("SalonBook");
    await expect(firstMatch.getByRole("heading", { name: "Co już ma" })).toBeVisible();
    await expect(firstMatch.getByRole("heading", { name: "Czego brakuje" })).toBeVisible();
    await expect(firstMatch).toContainText("przypomnienia SMS");
    // The AI maps the plain-language query onto the fixed taxonomy and shows it.
    await expect(page.getByText("Rozumiemy, że szukasz:")).toBeVisible();
    await expect(
      firstMatch.getByRole("list", { name: "Kategorie" }).getByText("Rezerwacje wizyt i usług"),
    ).toBeVisible();

    await firstMatch.getByRole("link", { name: "Zobacz projekt i napisz do autora" }).click();
    await expect(page).toHaveURL(/\/projekty\/salonbook-rezerwacje-kosmetyczne/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("SalonBook");
    await expect(page.getByText("Co możesz zrobić z tym projektem")).toBeVisible();
    await expect(page.getByText("Możesz używać także w firmie")).toBeVisible();

    await expect(page.getByRole("radio", { name: /Rozwijaj wspólnie/ })).toBeChecked();
    await page.getByLabel("Twoje imię").fill("Anna");
    await page.getByLabel("Twój adres e-mail").fill("anna.e2e@salon.example");
    await page
      .getByLabel("Krótka wiadomość")
      .fill("Chcę razem dodać przypomnienia SMS dla moich klientek.");

    // Server-side consent validation is enforced even if the browser lets the form through.
    await page.getByRole("button", { name: /Wyślij zapytanie/ }).click();
    await expect(page.getByText("Musisz wyrazić zgodę")).toBeVisible();

    await page.getByLabel("Zgadzam się na przekazanie mojego e-maila autorowi projektu").check();
    await page.getByRole("button", { name: /Wyślij zapytanie/ }).click();
    await expect(page.getByText("Zapytanie zostało wysłane do autora projektu.")).toBeVisible();

    // The requester's email is never rendered on the public project page.
    await page.reload();
    await expect(page.getByText("anna.e2e@salon.example")).toHaveCount(0);
  });

  test("an unmatched niche query honestly leads to a pre-filled Needs Board post", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByLabel("Opis potrzeby").fill(NICHE_QUERY);
    await page.getByRole("button", { name: "Znajdź projekty" }).click();

    await expect(page.getByRole("heading", { name: "Brak dobrego dopasowania" })).toBeVisible();
    await page.getByRole("link", { name: "Opublikuj swoją potrzebę" }).click();

    await expect(page).toHaveURL(/\/potrzeby\?/);
    await expect(page.getByLabel("Tytuł potrzeby")).toHaveValue(/pasieką/);
    await expect(page.getByLabel("Opis potrzeby")).toHaveValue(NICHE_QUERY);

    await page.getByRole("button", { name: "Opublikuj potrzebę" }).click();
    await expect(page.getByText("Potrzeba została opublikowana na tablicy.")).toBeVisible();
    await expect(
      page
        .locator("#otwarte-potrzeby")
        .getByRole("heading", { name: /pasieką/ })
        .first(),
    ).toBeVisible();
  });

  test("catalogue filters by handover mode and project pages expose the LinkedIn post", async ({
    page,
  }) => {
    await page.goto("/projekty");
    await page.getByLabel("Sposób przekazania").selectOption("CO_DEVELOP");
    await page.getByLabel("Źródło").selectOption("AUTHOR");
    await page.getByRole("button", { name: "Filtruj" }).click();
    await expect(page).toHaveURL(/mode=CO_DEVELOP/);

    const cards = page.locator('section[aria-labelledby="catalogue-results"] > ul > li');
    await expect(cards.first()).toBeVisible();
    for (const card of await cards.all()) {
      await expect(card).toContainText("Szukam współautora");
    }

    await cards.first().getByRole("link").first().click();
    await expect(page.getByRole("heading", { name: "Post na LinkedIn" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Kopiuj post na LinkedIn" })).toBeVisible();
  });

  test("catalogue can be browsed by fixed categories and filtered by licence", async ({ page }) => {
    await page.goto("/projekty");
    const browse = page.getByRole("navigation", { name: "Przeglądaj według kategorii" });
    await browse.getByRole("link", { name: /Zdrowie, sport i opieka/ }).click();
    await expect(page).toHaveURL(/category=zdrowie-sport/);
    await browse.getByRole("link", { name: /Zwierzęta: adopcje i opieka/ }).click();
    await expect(page).toHaveURL(/subcategory=zwierzeta/);
    const cards = page.locator('section[aria-labelledby="catalogue-results"] > ul > li');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText("Łapka");

    await page.goto("/projekty?licence=copyleft");
    await expect(cards.first()).toBeVisible();
    for (const card of await cards.all()) {
      await expect(card).toContainText(/GPL|AGPL|MPL|LGPL|EUPL/);
    }
  });

  test("project pages show the cover, the stage timeline and what is needed", async ({ page }) => {
    await page.goto("/projekty?source=AUTHOR");
    const cards = page.locator('section[aria-labelledby="catalogue-results"] > ul > li');
    await expect(
      cards.first().locator("img, [role=img], [aria-hidden=true]").first(),
    ).toBeVisible();
    await cards.first().getByRole("heading").getByRole("link").click();

    await expect(page.getByRole("figure", { name: "Zdjęcia projektu" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Etap projektu" })).toBeVisible();
    await expect(page.locator('[aria-current="step"]')).toHaveCount(1);
    await expect(page.getByRole("link", { name: "Edytuj projekt" })).toHaveCount(0);
  });

  test("open needs are visible on the home page and the board only takes needs from search", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Czego szukają inni" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Nawigacja główna" })).not.toContainText(
      "Tablica potrzeb",
    );
    await page.goto("/potrzeby");
    await expect(page.getByRole("heading", { name: "Masz własną potrzebę?" })).toBeVisible();
    await expect(page.getByLabel("Tytuł potrzeby")).toHaveCount(0);
  });

  test("projects found on GitHub look different and offer the owner to take the card over", async ({
    page,
  }) => {
    await page.goto("/projekty?source=GITHUB");
    const cards = page.locator('section[aria-labelledby="catalogue-results"] > ul > li');
    await expect(cards.first()).toContainText("Znalezione na GitHubie");
    await expect(cards.first()).toContainText("autor nie jest na Abandoned Projects");
    await expect(cards.first()).not.toContainText(/Szukam współautora|Oddam w opiekę/);
    await cards.first().getByRole("heading").getByRole("link").click();
    await expect(page.getByRole("heading", { name: "To Twój projekt?" })).toBeVisible();
  });

  test("the assistant chat recommends a real catalogue project and remembers the talk", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.goto("/asystent");
    const log = page.getByRole("log", { name: "Rozmowa z asystentem" });
    await expect(log).toContainText("Pomogę Ci znaleźć darmowe narzędzie");

    const input = page.getByLabel("Twoja wiadomość");
    await input.fill(SALON_QUERY);
    await input.press("Enter");
    await expect(log.getByRole("link", { name: /SalonBook/ }).first()).toBeVisible({
      timeout: 60_000,
    });
    await expect(log).toContainText("Szukałem:");

    await page.goto("/projekty");
    await page.goto("/asystent");
    await expect(log.getByRole("link", { name: /SalonBook/ }).first()).toBeVisible();
    await page.getByRole("button", { name: "Nowa rozmowa" }).click();
    await expect(log.locator("> li")).toHaveCount(1);
  });

  test("author-only pages ask anonymous visitors to sign in", async ({ page }) => {
    for (const path of [
      "/dodaj",
      "/skrzynka",
      "/projekty/salonbook-rezerwacje-kosmetyczne/edytuj",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByText(/logowania przez GitHub|zalogowaniu przez GitHub/)).toBeVisible();
    }
  });
});
