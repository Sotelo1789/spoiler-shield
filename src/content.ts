import { active, read, originFor, type Settings } from "./settings";
import { sites, siteFor, media } from "./sites";
import { classifier } from "./classifier";
import { notice } from "./renderer";
import { attributes, extract } from "./extract";

const url = new URL(location.href);
const site = siteFor(url);
const units = site ? sites[site].units : "";
const standalone = "video,audio,shreddit-player";
const selector = units ? units + "," + standalone : standalone;
const comment = "shreddit-comment,.thing.comment > .entry";
const state = "data-ss-state";
const covered = "data-ss-covered";
type Bar = ReturnType<typeof notice>;
type Entry = {
  bar: Bar;
  kind: "media" | "blocked";
  visible: boolean;
  identity?: string;
  media?: Element[];
};
let entries = new WeakMap<Element, Entry>();
let settings: Settings;
let route = location.href;
let enabled = "";
let screen: Bar | undefined;
let verdict: ReturnType<typeof classifier>;
let revision = 0;
let failed = false;
let loading = true;
const root = () => document.documentElement;
const inPage = () => root()?.dataset.ssPage;
const own = (node: Node) => node.nodeName === "SPOILER-SHIELD";
function mark(unit: Element, value: string) {
  if (unit.getAttribute(state) !== value) unit.setAttribute(state, value);
}
function enclosing(el: Element) {
  let unit = el.closest(selector);
  if (!unit) return null;
  while (!unit.matches(comment)) {
    const parent: Element | null | undefined =
      unit.parentElement?.closest(selector);
    if (!parent) break;
    unit = parent;
  }
  return unit;
}
function mediaOf(unit: Element) {
  const list = [...unit.querySelectorAll(media)];
  if (unit.matches(media)) list.unshift(unit);
  return list.filter((el) => !el.closest(comment) || enclosing(el) === unit);
}
function stop(el: Element) {
  if (el instanceof HTMLMediaElement && !el.paused) el.pause();
}
function forget(el: Element) {
  entries.get(el)?.bar.host.remove();
  entries.delete(el);
}
function display(unit: Element, entry: Entry, items: Element[]) {
  const { bar, kind, visible } = entry;
  const masked = !visible && kind === "media";
  for (const el of items) {
    el.toggleAttribute(covered, masked);
    if (!visible) stop(el);
  }
  mark(unit, visible ? "revealed" : kind === "blocked" ? "hidden" : "masked");
  const inside =
    kind === "media" &&
    !unit.matches(media) &&
    !unit.matches("#movie_player,shreddit-post,shreddit-comment");
  if (inside) {
    if (bar.host.parentNode !== unit) unit.prepend(bar.host);
  } else if (bar.host.nextSibling !== unit) unit.before(bar.host);
  bar.update(visible);
}
function showBar(
  unit: Element,
  kind: Entry["kind"],
  items: Element[],
  identity?: string,
) {
  let entry = entries.get(unit);
  if (entry?.kind !== kind) {
    forget(unit);
    const bar = notice(kind, () => {
      const current = entries.get(unit);
      if (
        !current ||
        current.bar !== bar ||
        !unit.isConnected ||
        inPage() !== "filter"
      )
        return;
      current.visible = !current.visible;
      current.identity = undefined;
      current.media = undefined;
      if (current.visible) {
        try {
          const { text, source } = extract(unit);
          current.identity = JSON.stringify([text, source]);
          current.media = mediaOf(unit);
        } catch {
          /* Any further mutation will cancel this reveal. */
        }
      }
      display(unit, current, mediaOf(unit));
    });
    entry = { bar, visible: false, kind };
    entries.set(unit, entry);
  }
  if (
    identity === undefined ||
    entry.identity !== identity ||
    entry.media?.length !== items.length ||
    items.some((el, i) => entry.media?.[i] !== el)
  ) {
    entry.visible = false;
    entry.identity = undefined;
    entry.media = undefined;
  }
  display(unit, entry, items);
}
function scan(unit: Element) {
  if (!unit.isConnected) return;
  const items = mediaOf(unit);
  // Nested quotes belong to the outer card. A reply has its own decision.
  for (const nested of unit.querySelectorAll(selector)) {
    if (!nested.matches(comment) && enclosing(nested) === unit) {
      forget(nested);
      mark(nested, "nested");
    }
  }
  try {
    const { text, source } = extract(unit);
    const blocked = verdict(text, source);
    // Store exact identity only for user-revealed items. A player may repaint
    // controls without changing the underlying clip, caption or links.
    if (blocked || (settings.mask && items.length)) {
      const kind = blocked ? "blocked" : "media";
      const entry = entries.get(unit);
      const identity = entry?.visible
        ? JSON.stringify([text, source])
        : undefined;
      showBar(unit, kind, items, identity);
    } else {
      forget(unit);
      for (const el of items) el.removeAttribute(covered);
      mark(unit, "safe");
    }
  } catch {
    failed = true;
    showBar(unit, "blocked", items);
  }
}
function scanAll() {
  for (const el of document.querySelectorAll(selector))
    if (enclosing(el) === el) scan(el);
}
function nodeElement(node: Node) {
  return node instanceof Element ? node : node.parentElement;
}
function refresh(records: MutationRecord[]) {
  if (checkRoute()) return;
  const changed = new Set<Element>();
  function add(el: Element | null) {
    if (!el) return;
    const parent = enclosing(el);
    if (parent) {
      mark(parent, "pending");
      changed.add(parent);
    }
  }
  for (const r of records) {
    const el = nodeElement(r.target);
    if (!el || own(el)) continue;
    if (r.type === "childList") {
      if ([...r.addedNodes, ...r.removedNodes].every(own)) continue;
      for (const n of r.removedNodes)
        if (n instanceof Element && !own(n)) {
          forget(n);
          for (const sub of n.querySelectorAll("[data-ss-state]")) forget(sub);
        }
      for (const n of r.addedNodes)
        if (n instanceof Element && !own(n)) {
          add(n);
          for (const sub of n.querySelectorAll(selector)) add(sub);
        }
    }
    if (r.type === "attributes") {
      const key = r.attributeName!;
      if (r.oldValue === el.getAttribute(key)) continue;
      if (
        key === "style" &&
        !/background/i.test((r.oldValue || "") + (el.getAttribute(key) || ""))
      )
        continue;
      if (
        [
          "src",
          "srcset",
          "poster",
          "style",
          "data-id",
          "data-post-id",
          "thingid",
        ].includes(key)
      ) {
        const owner = enclosing(el);
        const entry = owner && entries.get(owner);
        if (entry) entry.visible = false;
      }
      if (
        (key === "class" || key === "id") &&
        !el.matches(selector) &&
        !el.hasAttribute(state)
      )
        continue;
      if (el.hasAttribute(state) && !el.matches(selector)) {
        forget(el);
        el.removeAttribute(state);
        for (const sub of el.querySelectorAll(selector)) add(sub);
      }
    }
    add(el);
  }
  for (const unit of changed) if (enclosing(unit) === unit) scan(unit);
}
const observer = new MutationObserver((records) => {
  try {
    refresh(records);
  } catch {
    shutdown();
  }
});
function reset() {
  observer.disconnect();
  screen?.host.remove();
  screen = undefined;
  document.querySelectorAll("spoiler-shield").forEach((e) => e.remove());
  document
    .querySelectorAll("[data-ss-state],[data-ss-covered]")
    .forEach((e) => {
      e.removeAttribute(state);
      e.removeAttribute(covered);
    });
  entries = new WeakMap();
  verdict = () => true;
}
function lock(error = false) {
  root().dataset.ssPage = "lock";
  screen = notice(error ? "error" : "lock");
  root().append(screen.host);
  document.querySelectorAll("video,audio").forEach(stop);
}
function shutdown() {
  failed = true;
  reset();
  lock(true);
}
function configure() {
  reset();
  failed = false;
  route = location.href;
  const topics = settings.topics.filter((t) => active(t));
  enabled = topics.map((t) => t.id).join(",");
  const policy = site
    ? settings.policies[site]
    : settings.locks.includes(originFor(url))
      ? "lock"
      : "off";
  if (settings.paused || !topics.length || policy === "off") {
    root().dataset.ssPage = "off";
    return;
  }
  if (policy === "lock") {
    lock();
    return;
  }
  verdict = classifier(topics);
  root().dataset.ssPage = "filter";
  scanAll();
  observer.observe(document, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: attributes,
  });
}
function checkRoute() {
  if (loading || !settings || !root()) return false;
  if (
    route !== location.href ||
    enabled !==
      settings.topics
        .filter((t) => active(t))
        .map((t) => t.id)
        .join(",")
  ) {
    try {
      configure();
    } catch {
      shutdown();
    }
    return true;
  }
  return false;
}
async function load() {
  const current = ++revision;
  loading = true;
  try {
    const value = await read();
    if (!root())
      await new Promise<void>((resolve) => {
        const wait = new MutationObserver(() => {
          if (root()) {
            wait.disconnect();
            resolve();
          }
        });
        wait.observe(document, { childList: true });
      });
    if (current !== revision) return;
    settings = value;
    loading = false;
    configure();
  } catch {
    if (root()) shutdown();
  }
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.settings) void load();
});
chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
  if (msg === "status") {
    checkRoute();
    respond({
      site,
      page: inPage(),
      failed: failed || loading,
      found: !!(units && document.querySelector(units)),
      count: document.querySelectorAll(
        '[data-ss-state="hidden"],[data-ss-state="masked"]',
      ).length,
    });
  }
});
document.addEventListener(
  "play",
  (event) => {
    const el = event.target;
    if (!(el instanceof HTMLMediaElement) || inPage() === "off") return;
    if (
      inPage() !== "filter" ||
      el.closest(
        '[data-ss-state="hidden"],[data-ss-state="pending"],[data-ss-covered]',
      ) ||
      (!el.closest('[data-ss-state="revealed"]') && settings.mask)
    )
      stop(el);
  },
  true,
);
for (const event of ["load", "loadedmetadata"])
  document.addEventListener(
    event,
    (e) => {
      if (
        inPage() !== "filter" ||
        !(e.target instanceof Element) ||
        !e.target.matches("img,video,audio,iframe")
      )
        return;
      const unit = enclosing(e.target);
      if (unit) scan(unit);
    },
    true,
  );
window.addEventListener("pageshow", (e) => {
  if (e.persisted) void load();
});
window.addEventListener("popstate", checkRoute);
document.addEventListener("visibilitychange", checkRoute);
window.navigation?.addEventListener("currententrychange", checkRoute);
window.setInterval(checkRoute, 1000);
void load();
