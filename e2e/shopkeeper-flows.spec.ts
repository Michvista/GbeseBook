import { expect, test } from "@playwright/test";

async function openDemoBook(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Try .* demo book/ }).click();
  await expect(page).toHaveURL(/\/book$/);
  const closeGuide = page.getByRole("button", { name: "Close guide" });
  await expect(closeGuide).toBeVisible();
  await closeGuide.click();
}

test("landing page separates the story, sample demo and new book setup", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Talk am/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "From spoken entry to clear balance" })).toBeVisible();
  await page.getByRole("button", { name: "Check it" }).click();
  await expect(page.getByRole("heading", { name: "Review the entry" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Check it" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Remind" }).click();
  await expect(page.getByRole("heading", { name: "Prepare a kind reminder" })).toBeVisible();
  await page.getByRole("button", { name: "Say it" }).click();
  await expect(page.getByRole("heading", { name: "Speak to your book" })).toBeVisible();
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  }
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("link", { name: "How it works" }).click();
  await expect(page).toHaveURL(/#how-it-works$/);
  await page.getByRole("link", { name: "Open your book" }).first().click();
  await expect(page).toHaveURL(/\/open$/);
  await expect(page.getByRole("heading", { name: /GBESE\s+BOOK/ })).toBeVisible();
});

test("a new sample-mode book opens with its chosen PIN", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/open");
  await page.getByLabel("NAME:").fill("Aunty Bisi");
  await page.getByLabel("SHOP:").fill("Bisi Provisions");
  await page.getByLabel("PHONE:").fill("08035551234");
  await page.getByLabel("4-DIGIT PIN:").fill("7462");
  await page.getByRole("button", { name: "Open book" }).click();
  await expect(page).toHaveURL(/\/unlock$/);
  for (const digit of ["7", "4", "6", "2"]) await page.getByRole("button", { name: `Digit ${digit}` }).click();
  await page.getByRole("button", { name: "Open my book" }).click();
  await expect(page).toHaveURL(/\/book$/, { timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Who owe me" })).toBeVisible();
});

test("Tolu starts the walkthrough automatically and follows the next page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Try .* demo book/ }).click();
  const guide = page.getByRole("dialog", { name: "Your guide" });
  await expect(guide).toBeVisible();
  await expect(guide).toContainText("Talk to your book");
  await expect(page.getByRole("button", { name: /Need a hand/ })).toHaveCount(0);
  await guide.getByRole("button", { name: "Next step" }).click();
  await expect(guide).toContainText("Find a customer");
  await guide.getByRole("button", { name: "Next step" }).click();
  await expect(page).toHaveURL(/\/book\/agent$/);
  await expect(guide).toContainText("Review reminders");
  await guide.getByRole("button", { name: "Next step" }).click();
  await expect(page).toHaveURL(/\/book\/shops$/);
  await expect(guide).toContainText("Switch shop books");
  await guide.getByRole("button", { name: "Next step" }).click();
  await expect(page).toHaveURL(/\/book\/scan$/);
  await expect(guide).toContainText("Read an old page");
  await guide.getByRole("button", { name: "Finish guide" }).click();
  const reopenGuide = page.getByRole("button", { name: "Open Tolu’s guide" });
  await expect(reopenGuide).toBeVisible();
  await reopenGuide.click();
  await expect(page).toHaveURL(/\/book$/);
  await expect(guide).toContainText("Talk to your book");
  await guide.getByRole("button", { name: "Next step" }).click();
  await expect(guide).toContainText("Find a customer");
});

test("shop owner can open a book, switch languages, add a shop and use practice scan", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await openDemoBook(page);

  await expect(page.getByRole("heading", { name: "Who owe me" })).toBeVisible();
  const language = page.getByLabel("Book language");
  await language.selectOption("ha");
  await expect(language).toHaveValue("ha");
  await language.selectOption("pcm");

  await page.getByRole("link", { name: "Shops" }).click();
  await page.getByLabel("Shop name").fill("Aunty Bisi provisions");
  await page.getByLabel("Book language").last().selectOption("ig");
  await page.getByRole("button", { name: "Add shop book" }).click();
  await expect(page.getByRole("button", { name: /Aunty Bisi provisions/ })).toBeVisible();

  await page.getByRole("link", { name: /Run a market group/ }).click();
  await expect(page.getByRole("heading", { name: /One circle.*Clear shop totals/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Yaba Market Circle" })).toBeVisible();
  await expect(page.getByText(/Customer names, entries and phone numbers stay inside/)).toBeVisible();
  await page.getByRole("link", { name: "Back to my shop books" }).click();

  await page.getByRole("link", { name: "Scan book" }).click();
  const practiceButton = page.getByRole("button", { name: /Try a sample page/ });
  await practiceButton.scrollIntoViewIfNeeded();
  await practiceButton.click();
  await expect(page.getByRole("heading", { name: "Check the 3 lines" })).toBeVisible();
  await page.getByRole("button", { name: /Save all 3 lines to my book/ }).click();
  await expect(page.getByText(/3 lines don enter your book/)).toBeVisible();
  await expect(page.locator(".toast")).toBeVisible();



  await page.getByRole("link", { name: "Who owe me" }).click();
  await page.getByRole("button", { name: "Talk to log a debt or payment" }).click();
  await page.getByRole("button", { name: /Practice with a sample voice note/ }).click();
  await page.getByRole("button", { name: /Write am for book/ }).click();
  await expect(page.getByText(/I don write am/)).toBeVisible();
});

test("Talk am records on tap, checks an AI draft and saves only after approval", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
    class FakeRecorder {
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      static isTypeSupported() { return true; }
      constructor(stream: unknown, options?: unknown) { void stream; void options; }
      start() { this.state = "recording"; setTimeout(() => this.ondataavailable?.({ data: new Blob(["sample voice"], { type: this.mimeType }) }), 80); }
      stop() { this.state = "inactive"; this.onstop?.(); }
    }
    Object.defineProperty(window, "MediaRecorder", { configurable: true, value: FakeRecorder });
  });
  await page.route("**/api/hear", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
    intent: "debt", customer: { existingId: "cust_bisi", spokenName: "Iya Bisi" }, items: [{ name: "Indomie and Peak milk", qty: 1, priceNaira: null }],
    amountNaira: 1800, paymentNaira: null, dueDate: "2026-12-20", language: "pcm", transcript: "Iya Bisi collect two Indomie and Peak milk, one thousand eight hundred naira.", confidence: "high", question: null,
  }) }));
  await page.setViewportSize({ width: 390, height: 844 });
  await openDemoBook(page);
  await page.getByRole("button", { name: "Talk to log a debt or payment" }).click();
  await page.getByRole("button", { name: "Start voice recording" }).click();
  await expect(page.getByRole("button", { name: "Stop voice recording" })).toBeVisible();
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: "Stop voice recording" }).click();
  await expect(page.getByRole("heading", { name: "Check am before e enter book" })).toBeVisible();
  await expect(page.getByText(/one thousand eight hundred naira/)).toBeVisible();
  await page.getByRole("button", { name: /Write am for book/ }).click();
  await expect(page.locator(".toast")).toContainText(/don write am/);
});

test("shop owner can open a customer page and run the reminder planner", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDemoBook(page);
  await page.locator('a[href="/book/customer/cust_bisi"]').click();
  await page.waitForURL(/\/book\/customer\/cust_bisi$/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Iya Bisi" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Remind am/ })).toBeVisible();

  await page.getByRole("navigation", { name: "Book pages" }).getByRole("link", { name: /Today/ }).click();
  await page.getByRole("button", { name: /Check who needs a reminder/ }).click();
  await expect(page.locator(".agent-runbar>p strong")).toContainText(/reminders ready/);
  await expect(page.locator(".toast")).toContainText(/reminder.*ready|Nobody needs a reminder/);
  await expect(page.getByText(/No ghost sending/)).toBeVisible();
});

test("returning shop owner can enter a PIN and sign in", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/unlock");
  for (const digit of ["1", "2", "3", "4"]) {
    await page.getByRole("button", { name: `Digit ${digit}` }).click();
  }
  await page.getByRole("button", { name: "Open my book" }).click();
  await page.waitForURL(/\/book$/, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Who owe me" })).toBeVisible();
});

test("PIN screen and guide fit a narrow phone without horizontal scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/unlock");
  await expect(page.getByRole("heading", { name: "Mama Tolu" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Skip to content" })).toHaveCSS("clip-path", "inset(50%)");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  const authOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(authOverflow).toBe(false);

  await page.goto("/");
  await page.getByRole("button", { name: /Try .* demo book/ }).click();
  await expect(page.getByRole("dialog", { name: "Your guide" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Your guide" }).locator("svg")).toBeVisible();
  const bookOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(bookOverflow).toBe(false);
  await page.getByRole("button", { name: "Close guide" }).click();
  for (const route of ["/book/scan", "/book/agent", "/book/shops", "/book/association"]) {
    await page.goto(route);
    const pageOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(pageOverflow, `${route} should fit a 320px phone`).toBe(false);
  }
  await page.goto("/book/scan");
  await page.getByRole("button", { name: "Try a sample page" }).hover();
  const hoverContrast = await page.getByRole("button", { name: "Try a sample page" }).evaluate((button) => {
    const rgb = (value: string) => value.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
    const luminance = (value: number[]) => value.map((channel) => channel / 255).map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
    const style = getComputedStyle(button);
    const fg = luminance(rgb(style.color));
    const bg = luminance(rgb(style.backgroundColor));
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  });
  expect(hoverContrast).toBeGreaterThanOrEqual(4.5);
});

test("shop owner can record a partial payment and hear the weekly summary", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDemoBook(page);
  await page.locator('a[href="/book/customer/cust_bisi"]').click();
  await page.getByRole("button", { name: /E don pay/ }).click();
  await page.getByLabel("Amount wey dem pay").fill("500");
  await page.getByRole("button", { name: /Save payment/ }).click();
  await expect(page.getByText("Part pay: ₦500 don enter")).toBeVisible();
  await expect(page.getByText("₦1,300", { exact: true }).first()).toBeVisible();
  await page.waitForTimeout(1800);
  await expect(page.getByText("Balance")).toBeVisible();

  await page.getByRole("link", { name: "Today" }).click();
  await page.getByRole("button", { name: /Listen to summary/ }).click();
  await expect(page.getByText(/payments? came in this week/)).toBeVisible();
});

test("weekly voice note can be prepared and downloaded", async ({ page }) => {
  await page.route("**/api/say", (route) => route.fulfill({ status: 200, contentType: "audio/mpeg", body: Buffer.from("sample audio") }));
  await openDemoBook(page);
  await page.getByRole("navigation", { name: "Book pages" }).getByRole("link", { name: /Today/ }).click();
  await page.getByRole("button", { name: "Prepare voice note" }).click();
  await expect(page.getByLabel("Weekly summary voice note")).toBeVisible();
  await expect(page.getByRole("link", { name: "Download audio" })).toHaveAttribute("download", "gbese-week.mp3");
});

test("credit record and credit check read the shop's own history", async ({ page }) => {
  await openDemoBook(page);
  await page.getByRole("link", { name: /See your record/ }).click();
  await expect(page).toHaveURL(/\/book\/report$/);
  await expect(page.getByRole("heading", { name: "Credit record" })).toBeVisible();
  await expect(page.getByText("Already repaid")).toBeVisible();
  await expect(page.getByText(/It is not a credit score/)).toBeVisible();

  await page.goto("/book/customer/cust_nkechi");
  await expect(page.getByText("Often late")).toBeVisible();

  await page.goto("/book");
  await page.getByRole("button", { name: "Talk to log a debt or payment" }).click();
  await page.getByRole("button", { name: "Type am instead" }).click();
  await page.locator("#typed-entry").fill("Mama Nkechi collect two soap, 1500 naira, she go pay Friday");
  await page.locator(".typed-voice button").last().click();
  await expect(page.locator(".credit-check")).toContainText("Already owes ₦3,200 and is 7 days late");
});
