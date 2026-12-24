import { accessSync, constants } from "node:fs";
import puppeteer, { type Browser, type Page } from "puppeteer-core";
import { QuotationPdfError } from "./types.js";

let browser: Browser | null = null;
let browserLaunch: Promise<Browser> | null = null;

const MAX_CONCURRENT_PDF_PAGES = 2;
const MAX_PDF_QUEUE = 8;
let activePdfPages = 0;
const pdfWaitQueue: Array<{ resolve: () => void; reject: (error: Error) => void }> = [];

function defaultTimeoutMs(): number {
  const raw = process.env.QUOTATION_PDF_TIMEOUT_MS?.trim();
  const parsed = raw ? Number(raw) : 30000;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 30000;
}

async function acquirePdfSlot(): Promise<void> {
  if (activePdfPages < MAX_CONCURRENT_PDF_PAGES) {
    activePdfPages += 1;
    return;
  }
  if (pdfWaitQueue.length >= MAX_PDF_QUEUE) {
    throw new QuotationPdfError("PDF renderer is busy. Try again shortly.");
  }
  await new Promise<void>((resolve, reject) => {
    pdfWaitQueue.push({ resolve, reject });
  });
  activePdfPages += 1;
}

function releasePdfSlot(): void {
  activePdfPages = Math.max(0, activePdfPages - 1);
  const next = pdfWaitQueue.shift();
  if (next) {
    next.resolve();
  }
}

function chromiumPathExists(path: string): boolean {
  try {
    accessSync(path, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function resolveExecutablePath(): Promise<string> {
  const configured = process.env.CHROMIUM_PATH?.trim();
  if (configured) {
    if (chromiumPathExists(configured)) {
      return configured;
    }
    console.warn(
      `CHROMIUM_PATH is set but not found (${configured}); trying bundled Chromium and system fallbacks.`,
    );
  }

  try {
    const bundled = await import("puppeteer");
    const executablePath = bundled.default.executablePath();
    if (executablePath && chromiumPathExists(executablePath)) {
      return executablePath;
    }
  } catch {
    // puppeteer (bundled Chromium) is optional — use CHROMIUM_PATH on production VMs.
  }

  const fallbacks = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
  ];

  for (const path of fallbacks) {
    if (chromiumPathExists(path)) {
      return path;
    }
  }

  throw new QuotationPdfError(
    "Chromium not found. Set CHROMIUM_PATH to a valid Chrome/Chromium binary, or install Google Chrome locally.",
  );
}

async function launchBrowser(): Promise<Browser> {
  const executablePath = await resolveExecutablePath();
  return puppeteer.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });
}

export async function getQuotationPdfBrowser(): Promise<Browser> {
  if (browser?.connected) {
    return browser;
  }

  if (!browserLaunch) {
    browserLaunch = launchBrowser()
      .then((instance) => {
        browser = instance;
        browserLaunch = null;
        return instance;
      })
      .catch((error) => {
        browserLaunch = null;
        throw error;
      });
  }

  return browserLaunch;
}

export async function closeQuotationPdfBrowser(): Promise<void> {
  if (browser) {
    await browser.close();
    browser = null;
  }
  browserLaunch = null;
}

export async function renderHtmlToPdf(html: string): Promise<Buffer> {
  await acquirePdfSlot();
  const timeoutMs = defaultTimeoutMs();
  const instance = await getQuotationPdfBrowser();
  const page = await instance.newPage();

  try {
    await page.setContent(html, { waitUntil: "load", timeout: timeoutMs });
    const pdf = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
      timeout: timeoutMs,
    });
    return Buffer.from(pdf);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Failed to render quotation PDF";
    throw new QuotationPdfError(message);
  } finally {
    await page.close();
    releasePdfSlot();
  }
}

/**
 * Runs work on a fresh browser tab inside the render queue (SPEC-0005-ADD-002 quotation PDFs). The
 * slot is released and the tab closed whatever happens, including a failed browser launch.
 */
export async function withPdfPage<T>(work: (page: Page, timeoutMs: number) => Promise<T>): Promise<T> {
  await acquirePdfSlot();
  try {
    const instance = await getQuotationPdfBrowser();
    const page = await instance.newPage();
    try {
      return await work(page, defaultTimeoutMs());
    } finally {
      await page.close().catch(() => undefined);
    }
  } finally {
    releasePdfSlot();
  }
}
