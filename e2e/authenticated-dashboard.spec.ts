import { expect, test } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";

const hasClerkCredentials = Boolean(
  (process.env.CLERK_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
    process.env.CLERK_SECRET_KEY &&
    process.env.E2E_CLERK_USER_EMAIL,
);

test.skip(
  !hasClerkCredentials,
  "Set Clerk test keys and E2E_CLERK_USER_EMAIL to run authenticated tests.",
);

test("an authenticated user can open the dashboard", async ({ page }) => {
  await page.goto("/");
  await clerk.signIn({
    page,
    emailAddress: process.env.E2E_CLERK_USER_EMAIL!,
  });
  await page.goto("/dashboard");

  await expect(
    page.getByRole("heading", { name: "Dashboard" }),
  ).toBeVisible();
  await expect(
    page.getByPlaceholder(/Search professor name and university/),
  ).toBeVisible();
});
