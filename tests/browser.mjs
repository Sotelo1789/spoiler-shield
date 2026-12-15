import { launch } from "./context.mjs";
import assert from "node:assert/strict";
const { context, worker, base } = await launch();
const errors = [];
context.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
const output = "output/playwright/";
const fixture = `<!doctype html><meta charset="utf-8"><style>
body{margin:32px auto;width:550px;background:#f6f8f7;color:#193f34;font:16px system-ui}
article,shreddit-comment,ytd-video-renderer,section{display:block;padding:24px;background:white;border-radius:12px;margin:12px 0}img{width:120px;height:80px}
</style>
<body><main>
<article id="bad"><a href="/community">Avengers</a></article>
<script>window.samples=[];const inspect=()=>{const e=document.querySelector('#bad');samples.push(!!e.getClientRects().length && getComputedStyle(e).opacity!=='0' && getComputedStyle(e).visibility==='visible')};inspect();function frame(){inspect();if(samples.length<25) requestAnimationFrame(frame)}requestAnimationFrame(frame)</script>
<article id="ok"><span>Morning tea</span></article>
<article id="other">MCU</article>
<article id="picture">Sunset <img alt="beach" src="sunset.jpg"></article>
<shreddit-comment id="comment">Doomsday</shreddit-comment>
<section data-testid="trend" id="trend">Marvel</section>
<ytd-video-renderer id="video"><a href="/watch?v=1" title="MCU">Title</a></ytd-video-renderer>
</main></body>`;
const attr = "data-ss-state";
async function state(p, id, expected) {
  try {
    await p.waitForFunction(
      ([id, expected]) =>
        document.querySelector("#" + id)?.getAttribute("data-ss-state") ===
        expected,
      [id, expected],
      { timeout: 2200 },
    );
  } catch {
    throw Error(
      id +
        " expected " +
        expected +
        " got " +
        (await p.locator("#" + id).getAttribute(attr)),
    );
  }
}
try {
  await context.route("https://**/*", (route) =>
    route.request().resourceType() === "document"
      ? route.fulfill({ contentType: "text/html", body: fixture })
      : route.fulfill({ status: 204 }),
  );
  const options = await context.newPage();
  await options.goto(base + "/options.html");
  await options.getByText("Protection on", { exact: true }).waitFor();
  await options.evaluate(() => document.fonts.ready);
  await options.screenshot({ path: output + "settings.png", fullPage: true });
  const p = await context.newPage();
  await p.goto("https://www.reddit.com/");
  await state(p, "bad", "hidden");
  await state(p, "ok", "safe");
  await state(p, "comment", "hidden");
  await state(p, "picture", "masked");
  assert.equal(await p.locator("img").isVisible(), false);
  await p.waitForFunction(() => samples.length >= 8);
  assert.equal(await p.evaluate(() => samples.some(Boolean)), false);
  await p.locator("main").screenshot({ path: output + "fixture.png" });
  console.log(
    "PASS early concealment and sampled frames, safe controls and strict media",
  );
  await p.getByRole("button", { name: "Reveal anyway" }).first().click();
  await state(p, "bad", "revealed");
  await state(p, "other", "hidden");
  await p.getByRole("button", { name: "Hide again" }).first().click();
  await state(p, "bad", "hidden");
  await p.getByRole("button", { name: "Reveal anyway" }).first().click();
  await p.locator("#bad a").evaluate((e) => (e.firstChild.data = "Marvel"));
  await state(p, "bad", "hidden");
  await p.locator("#bad a").evaluate((e) => (e.textContent = "Cooking"));
  await state(p, "bad", "safe");
  await p.locator("#ok span").evaluate((e) => (e.firstChild.data = "MCU"));
  await state(p, "ok", "hidden");
  await p.evaluate(() => {
    let a = document.createElement("article");
    a.id = "new";
    a.textContent = "Doomsday";
    document.querySelector("main").append(a);
  });
  await state(p, "new", "hidden");
  await p.getByRole("button", { name: "Show media" }).first().click();
  await state(p, "picture", "revealed");
  await p.locator("img").evaluate((e) => (e.src = "/new.jpg"));
  await state(p, "picture", "masked");
  await p.locator("img").evaluate((e) => (e.alt = "Avengers"));
  await state(p, "picture", "hidden");
  await p.getByRole("button", { name: "Reveal anyway" }).first().click();
  await p.evaluate(() => history.pushState(null, "", "/elsewhere"));
  await state(p, "ok", "hidden");
  console.log(
    "PASS reveal, re-hide, text, metadata, recycled nodes, insertions and SPA navigation",
  );
  await options.getByText("Pause everywhere").click();
  await state(p, "ok", null);
  assert(await p.locator("#ok").isVisible());
  await options.getByText("Resume protection").click();
  await state(p, "ok", "hidden");
  await options.getByLabel("Reddit policy").selectOption("lock");
  await p.getByText("Site locked", { exact: true }).waitFor();
  assert(!(await p.locator("body").isVisible()));
  await options.getByLabel("Reddit policy").selectOption("off");
  await state(p, "ok", null);
  await options.getByLabel("Reddit policy").selectOption("filter");
  await state(p, "ok", "hidden");
  await options
    .getByRole("switch", { name: "Enable Avengers: Doomsday" })
    .click();
  await state(p, "ok", null);
  await options
    .getByRole("switch", { name: "Enable Avengers: Doomsday" })
    .click();
  await state(p, "ok", "hidden");
  console.log("PASS pause, resume, site policies, topic toggle");
  await options.getByText("Add topic").click();
  await options.getByLabel("Topic name", { exact: true }).fill("Cooking");
  await options.getByText("Save topic").click();
  await state(p, "bad", "hidden");
  await options.getByLabel("Edit Cooking").click();
  await options.getByLabel("Topic name", { exact: true }).fill("Baking");
  await options.getByText("Save topic").click();
  await state(p, "bad", "safe");
  await options.getByLabel("Edit Baking").click();
  options.once("dialog", (d) => d.accept());
  await options.getByLabel("Delete topic").click();
  await options.locator("dialog").waitFor({ state: "detached" });
  const stored = await worker.evaluate(() => chrome.storage.local.get(null));
  assert.equal(stored.settings.topics.length, 1);
  assert(!JSON.stringify(stored).includes("Cooking"));
  console.log("PASS add, edit, delete and storage inspection");
  await options.getByRole("switch", { name: "Hide unchecked media" }).click();
  await p.locator("img").evaluate((e) => (e.alt = "Beach"));
  await state(p, "picture", "safe");
  await options.getByRole("switch", { name: "Hide unchecked media" }).click();
  await state(p, "picture", "masked");
  await p.getByRole("button", { name: "Show media" }).click();
  await options.getByText("Clear cache").click();
  await state(p, "picture", "masked");
  await p.evaluate(() => {
    const parent = document.createElement("shreddit-comment");
    parent.id = "parent";
    parent.innerHTML =
      'Tea<shreddit-comment id="reply">Avengers</shreddit-comment>';
    document.body.append(parent);
    const container = document.createDocumentFragment();
    for (let i = 0; i < 500; i++) {
      const card = document.createElement("article");
      card.id = "load" + i;
      card.textContent = (i % 2 ? "MCU" : "Gardening") + " " + i;
      container.append(card);
    }
    document.body.append(container);
  });
  await state(p, "parent", "safe");
  await state(p, "reply", "hidden");
  await state(p, "load499", "hidden");
  await state(p, "load498", "safe");
  await p
    .locator("#load498")
    .evaluate((e) => (e.textContent = "a".repeat(65000)));
  await state(p, "load498", "hidden");
  console.log(
    "PASS media toggle, cache reset, nested replies, 500 cards and oversized input",
  );

  await p.goto("https://x.com/home");
  await state(p, "trend", "hidden");
  await state(p, "bad", "hidden");
  await p.goto("https://www.youtube.com/");
  await state(p, "video", "hidden");
  console.log("PASS X trends and YouTube video title");
  const popup = await context.newPage();
  await popup.goto(base + "/popup.html");
  await p.bringToFront();
  await popup.getByText("Protection active").waitFor();
  await popup.evaluate(() => document.fonts.ready);
  await popup.locator("body").screenshot({ path: output + "popup.png" });
  await p.evaluate(() => {
    const el = document.createElement("div");
    el.id = "movie_player";
    el.innerHTML =
      '<video poster="poster.jpg"></video><div class="ytp-chrome-controls">1:05</div>';
    document.body.append(el);
  });
  await state(p, "movie_player", "masked");
  await p.getByRole("button", { name: "Show media" }).click();
  await p
    .locator(".ytp-chrome-controls")
    .evaluate((e) => (e.textContent = "1:06"));
  await state(p, "movie_player", "revealed");
  await p.locator("video").evaluate((e) => (e.poster = "changed.jpg"));
  await state(p, "movie_player", "masked");
  await worker.evaluate(async () => {
    const { settings } = await chrome.storage.local.get("settings");
    settings.topics[0].expires = new Date(Date.now() + 1200).toISOString();
    await chrome.storage.local.set({ settings });
  });
  await p.waitForFunction(
    () => document.documentElement.dataset.ssPage === "off",
    null,
    { timeout: 5000 },
  );
  await state(p, "video", null);
  console.log(
    "PASS playback controls, poster invalidation, automatic expiration",
  );
  assert.deepEqual(errors, []);
  console.log("PASS popup status and no uncaught page errors");
} finally {
  await context.close();
}
