import { test, expect } from "@playwright/test";
import { loginAsBuyer } from "./helpers";

const forgeries = {
  "a made-up price": { price: 0.01, quantity: 1, error: /price of .* has changed/i },
  "a negative quantity": { quantity: -5, error: /invalid item/i },
};

for (const [name, { error, ...change }] of Object.entries(forgeries)) {
  test(`Checkout refuses ${name} sent by the browser`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("hasSeenDemoDisclaimer_v2", "true"));
    await loginAsBuyer(page);
    await page.goto("/products");
    await page.locator("text=Details").first().click();
    await page.waitForURL(/\/products\/\d+/);
    await page.getByRole("button", { name: /Add to Bag/i }).click();
    await expect(page.getByText(/Added to Bag!/i)).toBeVisible();
    await page.goto("/bag");

    await page.route("**/bag", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      const [[item]] = JSON.parse(route.request().postData()!);
      await route.continue({ postData: JSON.stringify([[{ ...item, ...change }]]) });
    });
    await page.getByRole("button", { name: /Confirm & Pay Now/i }).click();
    await expect(page.getByText(error)).toBeVisible();
  });
}
