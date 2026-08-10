import { clerkSetup } from "@clerk/testing/playwright";

export default async function globalSetup() {
  const publishableKey =
    process.env.CLERK_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const secretKey = process.env.CLERK_SECRET_KEY;

  if (!publishableKey || !secretKey || !process.env.E2E_CLERK_USER_EMAIL) {
    return;
  }

  await clerkSetup({ publishableKey, secretKey });
}
