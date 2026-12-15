import { mkdtemp, cp, readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { launch } from "./context.mjs";
// Simulate a granted origin in a disposable test package. Do not bypass or
// change permission prompts in the production package or a user's profile.
const path = await mkdtemp(join(tmpdir(), "spoilershield-"));
const origin = "https://fixture.invalid/*";
try {
  await cp("dist", path, { recursive: true });
  const file = join(path, "manifest.json");
  const manifest = JSON.parse(await readFile(file, "utf8"));
  manifest.host_permissions = [origin];
  await writeFile(file, JSON.stringify(manifest));
  const { context, base } = await launch(path);
  try {
    const ui = await context.newPage();
    await ui.goto(base + "/options.html");
    const registered = await ui.evaluate(async (origin) => {
      await chrome.storage.local.set({
        settings: {
          paused: false,
          topics: [
            {
              id: "test",
              name: "Test",
              enabled: true,
              mode: "strict",
              keywords: [],
              related: [],
              aliases: [],
            },
          ],
          locks: [origin],
        },
      });
      return chrome.runtime.sendMessage("locks");
    }, origin);
    assert(registered);
    await context.route(origin, (route) =>
      route.fulfill({ contentType: "text/html", body: "<body>Test</body>" }),
    );
    const page = await context.newPage();
    await page.goto("https://fixture.invalid/");
    await page.getByText("Site locked", { exact: true }).waitFor();
    assert(!(await page.locator("body").isVisible()));
    await ui.evaluate(async () => {
      const { settings } = await chrome.storage.local.get("settings");
      await chrome.storage.local.set({ settings: { ...settings, locks: [] } });
      await chrome.runtime.sendMessage("locks");
    });
    await page.locator("body").waitFor();
    assert.equal(
      await ui.evaluate(
        async () =>
          (await chrome.scripting.getRegisteredContentScripts()).length,
      ),
      0,
    );
    console.log(
      "PASS optional host registration, concealment and unlock with a simulated grant",
    );
  } finally {
    await context.close();
  }
} finally {
  await rm(path, { recursive: true, force: true });
}
