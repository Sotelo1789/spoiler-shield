import { read } from "./settings";
// Keep optional locks registered after an extension update. Each match requires a user grant.
async function reconcile() {
  const { locks } = await read();
  const registered = await chrome.scripting.getRegisteredContentScripts();
  const allowed: string[] = [];
  for (const origin of locks) {
    if (await chrome.permissions.contains({ origins: [origin] }))
      allowed.push(origin);
  }
  const present = registered.some((s) => s.id === "locks");
  if (allowed.length) {
    const config: chrome.scripting.RegisteredContentScript = {
      id: "locks",
      matches: allowed,
      css: ["lock.css"],
      js: ["content.js"],
      runAt: "document_start",
      persistAcrossSessions: true,
    };
    if (present) await chrome.scripting.updateContentScripts([config]);
    else await chrome.scripting.registerContentScripts([config]);
  } else if (present)
    await chrome.scripting.unregisterContentScripts({ ids: ["locks"] });
}
let pending = Promise.resolve();
function schedule() {
  pending = pending.catch(() => {}).then(reconcile);
  return pending;
}
chrome.runtime.onInstalled.addListener(() => {
  void schedule();
});
chrome.runtime.onStartup.addListener(() => {
  void schedule();
});
chrome.permissions.onRemoved.addListener(() => {
  void schedule();
});
chrome.runtime.onMessage.addListener((msg, sender, respond) => {
  if (msg === "locks" && !sender.tab?.url?.startsWith("http")) {
    schedule().then(
      () => respond(true),
      () => respond(false),
    );
    return true;
  }
});
