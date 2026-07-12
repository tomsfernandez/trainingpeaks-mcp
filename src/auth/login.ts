import { chromium } from "playwright";
import { saveCookie } from "./store.js";

const LOGIN_URL = "https://home.trainingpeaks.com/login";
const COOKIE_NAME = "Production_tpAuth";
const POLL_INTERVAL_MS = 1500;
const TIMEOUT_MS = 5 * 60 * 1000;

/**
 * Drives the real TrainingPeaks login flow in a visible browser window so the
 * user can complete it themselves (password, 2FA, CAPTCHA, etc). We don't
 * touch the form fields — we just wait for the session cookie TrainingPeaks
 * issues once login succeeds, then capture and store it.
 */
export async function login(): Promise<void> {
  let browser;
  try {
    browser = await chromium.launch({ headless: false });
  } catch (err) {
    throw new Error(
      "Could not launch a browser for login. Playwright may need its browser binaries installed.\n" +
        "Run: npx playwright install chromium\n\n" +
        `Original error: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(LOGIN_URL);

    console.error("A browser window has opened. Log in to TrainingPeaks there.");
    console.error("Waiting for login to complete...");

    const deadline = Date.now() + TIMEOUT_MS;
    while (Date.now() < deadline) {
      const cookies = await context.cookies();
      const authCookie = cookies.find(
        (c) => c.name === COOKIE_NAME && c.domain.endsWith("trainingpeaks.com"),
      );
      if (authCookie && authCookie.value) {
        await saveCookie(authCookie.value);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    }

    throw new Error("Timed out waiting for login. Please try again.");
  } finally {
    await browser.close();
  }
}
