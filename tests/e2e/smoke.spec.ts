import { expect, test } from "@playwright/test";

test.describe("Abandoned Projects smoke & accessibility", () => {
  test("renders Polish landing page, healthy API, and persistent accessibility toggles", async ({
    page,
    request,
  }) => {
    const healthResponse = await request.get("/api/health");
    expect(healthResponse.status()).toBe(200);
    const health = (await healthResponse.json()) as {
      status: string;
      aiProvider: string;
      database: string;
    };
    expect(health.status).toBe("ok");
    expect(health.aiProvider).toBe("mock");
    expect(health.database).toBe("ok");

    await page.goto("/");

    await expect(page.locator("html")).toHaveAttribute("lang", "pl");
    await expect(page.getByRole("heading", { level: 1, name: /Nie marnuj kodu/i })).toBeVisible();

    const skipLink = page.getByRole("link", { name: "Przejdź do treści" });
    await expect(skipLink).toHaveAttribute("href", "#main-content");

    const contrastButton = page.getByRole("button", { name: "Wysoki kontrast" });
    const fontButton = page.getByRole("button", { name: "Większa czcionka" });

    await contrastButton.click();
    await fontButton.click();

    await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");
    await expect(page.locator("html")).toHaveAttribute("data-font-size", "large");
    await expect(contrastButton).toHaveAttribute("aria-pressed", "true");
    await expect(fontButton).toHaveAttribute("aria-pressed", "true");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");
    await expect(page.locator("html")).toHaveAttribute("data-font-size", "large");
  });
});
