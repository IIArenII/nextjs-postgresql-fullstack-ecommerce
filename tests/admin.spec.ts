import { test, expect } from "@playwright/test";
import { isAdminEmail, resolveRole } from "../lib/admin";
import { DEMO_BUYER_EMAIL, DEMO_SELLER_EMAIL } from "../lib/demo-accounts.mjs";
import { loginAsSeller } from "./helpers";

test.describe("Admin rule", () => {
  const original = process.env.ADMIN_EMAIL;
  test.afterEach(() => {
    if (original === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = original;
  });

  test("nobody is an admin when ADMIN_EMAIL is missing or blank", () => {
    delete process.env.ADMIN_EMAIL;
    expect(isAdminEmail("owner@example.org")).toBe(false);
    expect(isAdminEmail(undefined)).toBe(false);
    process.env.ADMIN_EMAIL = "  ";
    expect(isAdminEmail("")).toBe(false);
    expect(isAdminEmail("  ")).toBe(false);
    expect(resolveRole("owner@example.org", "Admin")).toBe("Buyer");
  });

  test("only the exact ADMIN_EMAIL account is an admin", () => {
    process.env.ADMIN_EMAIL = "owner@example.org";
    expect(isAdminEmail("owner@example.org")).toBe(true);
    expect(isAdminEmail("Owner@example.org")).toBe(false);
    expect(isAdminEmail("other@example.org")).toBe(false);
    expect(resolveRole("owner@example.org", "Admin")).toBe("Admin");
    expect(resolveRole("other@example.org", "Admin")).toBe("Buyer");
    expect(resolveRole("other@example.org", "Seller")).toBe("Seller");
  });

  test("a demo account is refused even when ADMIN_EMAIL names it", () => {
    for (const email of [DEMO_BUYER_EMAIL, DEMO_SELLER_EMAIL]) {
      process.env.ADMIN_EMAIL = email;
      expect(isAdminEmail(email)).toBe(false);
    }
  });
});

test("Demo seller cannot become Admin, even with a forged request", async ({ page }) => {
  await loginAsSeller(page);
  await page.goto("/account");

  const switchButton = page.getByRole("button", { name: "Switch to Buyer" });
  await expect(switchButton).toBeVisible();
  await expect(page.getByRole("button", { name: /restore admin/i })).toHaveCount(0);

  // Send the same server action the button sends, but ask for Admin.
  let forged = false;
  await page.route("**/account", async (route) => {
    const body = route.request().postData();
    if (route.request().method() !== "POST" || !body?.includes('"Buyer"')) return route.continue();
    forged = true;
    await route.continue({ postData: body.replace('"Buyer"', '"Admin"') });
  });
  const response = page.waitForResponse((r) => r.request().method() === "POST");
  await switchButton.click();
  expect((await response).status()).toBe(500);
  expect(forged).toBe(true);

  await page.goto("/admin");
  await expect(page).toHaveURL("/");
  await page.goto("/account");
  await expect(switchButton).toBeVisible(); // still a Seller
});

test("Demo account details cannot be changed by a visitor", async ({ page }) => {
  await loginAsSeller(page);
  await page.goto("/account");
  await page.fill('input[name="name"]', "Renamed by a visitor");
  const response = page.waitForResponse((r) => r.request().method() === "POST");
  await page.getByRole("button", { name: "Save Account Settings" }).click();
  expect((await response).status()).toBe(500);

  await page.reload();
  await expect(page.locator('input[name="name"]')).toHaveValue("Demo Seller");
});
