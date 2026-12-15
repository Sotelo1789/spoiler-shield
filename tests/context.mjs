import { chromium } from "playwright";
import { resolve } from "node:path";
import { mkdir } from "node:fs/promises";
export async function launch(dist = resolve("dist")) {
  await mkdir("output/playwright", { recursive: true });
  const context = await chromium.launchPersistentContext("", {
    channel: "chromium",
    headless: true,
    viewport: { width: 1260, height: 900 },
    args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`],
  });
  context.setDefaultTimeout(5000);
  const worker =
    context.serviceWorkers()[0] ||
    (await context.waitForEvent("serviceworker"));
  return {
    context,
    worker,
    base: "chrome-extension://" + new URL(worker.url()).host,
  };
}
