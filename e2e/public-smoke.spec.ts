import { expect, test } from "@playwright/test";

test("public home page exposes primary navigation", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle(/VitaMind AI/);
  await expect(
    page.getByRole("heading", { name: /wellness intelligence/i }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /start free trial/i })).toHaveAttribute(
    "href",
    "/register",
  );
});

test("public shell has keyboard landmarks and install metadata", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", /manifest/);
});

test("health probes expose only safe state", async ({ request }) => {
  const live = await request.get("/api/health/live");
  expect(live.status()).toBe(200);
  expect(await live.json()).toEqual({ status: "ok" });
  expect(live.headers()["cache-control"]).toContain("no-store");
});
