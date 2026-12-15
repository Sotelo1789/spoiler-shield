// Public, logged-out pages only. Report selector counts without saving any page content.
import { launch } from "./context.mjs";
const { context } = await launch();
try {
  await Promise.all(
    [
      ["reddit-home", "https://www.reddit.com/"],
      ["x-home", "https://x.com/"],
      ["reddit", "https://www.reddit.com/r/photography/"],
      ["x", "https://x.com/explore"],
      [
        "youtube",
        "https://www.youtube.com/results?search_query=how+to+bake+bread",
      ],
    ].map(async ([name, url]) => {
      const page = await context.newPage();
      try {
        const res = await page.goto(url, {
          waitUntil: "domcontentloaded",
          timeout: 20000,
        });
        await page.waitForTimeout(5000);
        console.log(
          name,
          res?.status(),
          await page.evaluate(() => ({
            page: document.documentElement.dataset.ssPage,
            tags: [
              ...new Set(
                [...document.querySelectorAll("*")]
                  .map((e) => e.localName)
                  .filter(
                    (s) =>
                      s.includes("post") ||
                      s.includes("feed") ||
                      s.includes("article"),
                  ),
              ),
            ].slice(0, 25),
            size: document.body.innerText.length,
            blocked:
              /you.ve been blocked|network security|verify you are human/i.test(
                document.body.innerText,
              ),
            safe: document.querySelectorAll('[data-ss-state="safe"]').length,
            masked: document.querySelectorAll('[data-ss-state="masked"]')
              .length,
            hidden: document.querySelectorAll('[data-ss-state="hidden"]')
              .length,
            shells: document.querySelectorAll("spoiler-shield").length,
            showingMedia: [
              ...document.querySelectorAll(
                "[data-ss-state] img,[data-ss-state] video",
              ),
            ].filter((e) => e.getClientRects().length > 0).length,
          })),
        );
      } catch (e) {
        console.log(name, e.message.split("\n")[0]);
      } finally {
        await page.close();
      }
    }),
  );
} finally {
  await context.close();
}
