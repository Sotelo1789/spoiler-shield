import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  CalendarBlank,
  CheckCircle,
  EyeSlash,
  FilmSlate,
  GearSix,
  Globe,
  HardDrive,
  LockKey,
  Pause,
  PencilSimple,
  Play,
  Plus,
  RedditLogo,
  ShieldCheck,
  ShieldWarning,
  Trash,
  XLogo,
  YoutubeLogo,
} from "@phosphor-icons/react";
import {
  active,
  newTopic,
  read,
  originFor,
  type Settings,
  type Topic,
  type Policy,
} from "./settings";
import { sites, siteKeys, siteFor, type Site } from "./sites";
import { TopicEditor } from "./TopicEditor";
import "./ui.css";

const popup = location.pathname.endsWith("popup.html");
document.body.classList.toggle("popup", popup);
type Status = {
  site?: Site;
  page: "off" | "filter" | "lock";
  found: boolean;
  failed: boolean;
  count: number;
};
type Tab = { id?: number; url?: URL; site?: Site; status?: Status };
const logos = { reddit: RedditLogo, x: XLogo, youtube: YoutubeLogo };
const coverage = {
  reddit: "Posts, comments and links",
  x: "Posts, replies and trends",
  youtube: "Video cards, Shorts and comments",
};
function date(t: Topic) {
  if (t.expires)
    return (
      (active({ ...t, enabled: true }) ? "Ends " : "Ended ") +
      new Date(t.expires).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
      })
    );
  return t.viewing
    ? "Viewing " +
        new Date(t.viewing + "T12:00:00").toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
    : "No end date";
}
function Switch({
  label,
  checked,
  change,
}: {
  label: string;
  checked: boolean;
  change: () => void;
}) {
  return (
    <button
      aria-label={label}
      role="switch"
      aria-checked={checked}
      className="switch"
      onClick={change}
    >
      <span />
    </button>
  );
}
function Art({ on }: { on: boolean }) {
  const Icon = on ? ShieldCheck : ShieldWarning;
  return (
    <div className="art" aria-hidden="true">
      <svg
        viewBox="0 0 500 200"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
        fill="none"
      >
        {Array.from({ length: 29 }, (_, i) => (
          <path
            key={i}
            d={`M0 ${230 - i * 2} C 220 ${230 - i * 7},240 ${-180 + i * 9},520 ${20 + i * 8}`}
            stroke="currentColor"
            opacity={0.13 + i * 0.006}
            strokeWidth=".8"
          />
        ))}
      </svg>
      <div className="emblem">
        <Icon size="100%" weight="duotone" />
      </div>
    </div>
  );
}
function App() {
  const [config, set] = useState<Settings>();
  const [tab, setTab] = useState<Tab>({});
  const [editor, edit] = useState<Topic>();
  useEffect(() => {
    if (!popup && config && location.hash) {
      const id = location.hash.slice(1);
      edit(id === "new" ? newTopic() : config.topics.find((t) => t.id === id));
      history.replaceState(null, "", location.pathname);
    }
  }, [config]);
  const [error, err] = useState("");
  const [cleared, clear] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    const load = () =>
      read()
        .then(set)
        .catch(() => err("Could not read settings. Reopen SpoilerShield."));
    void load();
    function listen(changes: Record<string, chrome.storage.StorageChange>) {
      if (changes.settings) void load();
    }
    chrome.storage.onChanged.addListener(listen);
    const timer = setInterval(() => tick((i) => i + 1), 1000);
    return () => {
      clearInterval(timer);
      chrome.storage.onChanged.removeListener(listen);
    };
  }, []);
  useEffect(() => {
    if (!popup || !config) return;
    let cancelled = false;
    async function refresh() {
      const [current] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (!current?.id) return;
      const url =
        current.url && /^https?:/.test(current.url)
          ? new URL(current.url)
          : undefined;
      const status = (await chrome.tabs
        .sendMessage(current.id, "status")
        .catch(() => undefined)) as Status | undefined;
      if (!cancelled)
        setTab({
          id: current.id,
          url,
          site: url ? siteFor(url) : status?.site,
          status,
        });
    }
    void refresh();
    const timer = setInterval(refresh, 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [config]);
  if (!config) return <p className="p-6">{error || "Checking settings…"}</p>;
  const cfg = config;
  const count = cfg.topics.filter((t) => active(t)).length;
  const on = !cfg.paused && count > 0;
  const origin = tab.url ? originFor(tab.url) : "";
  const locked = cfg.locks.includes(origin);
  const current = tab.site
    ? cfg.policies[tab.site]
    : locked
      ? "lock"
      : undefined;
  const verified =
    tab.status && !tab.status.failed && tab.status.page === current;
  const applied = verified && (current === "lock" || tab.status?.found);
  const status = cfg.paused
    ? "Protection paused"
    : !count
      ? "No active topics"
      : !popup
        ? "Protection on"
        : !current
          ? "Unsupported page"
          : current === "off"
            ? "Site disabled"
            : !verified
              ? "Check protection"
              : current === "lock"
                ? "Site locked"
                : !applied
                  ? "Limited coverage"
                  : "Protection active";
  const subtitle = cfg.paused
    ? "All sites are visible."
    : !count
      ? "Enable a topic to start filtering."
      : !popup
        ? `${count} active topic${count === 1 ? "" : "s"} · ${siteKeys.filter((k) => cfg.policies[k] === "filter").length} sites set to filter`
        : !current
          ? "No feed filter on this page."
          : current === "off"
            ? "Filtering is off here."
            : !verified
              ? "Reload this tab and check again."
              : current === "lock"
                ? "The page is concealed."
                : !applied
                  ? "No recognized items. Consider locking this site."
                  : `${tab.status?.count} hidden on this page`;
  async function save(patch: Partial<Settings>) {
    err("");
    try {
      await navigator.locks.request("settings-write", async () => {
        const next = { ...(await read()), ...patch };
        await chrome.storage.local.set({ settings: next });
        set(next);
      });
    } catch {
      err("Settings could not be saved. Please try again.");
      throw Error("Save failed.");
    }
  }
  async function changeLock(pattern: string, enable: boolean) {
    try {
      if (
        enable &&
        !(await chrome.permissions.request({ origins: [pattern] }))
      ) {
        err("Access declined. This site is still visible.");
        return;
      }
      const locks = enable
        ? [...cfg.locks, pattern]
        : cfg.locks.filter((p) => p !== pattern);
      await save({ locks });
      if (!(await chrome.runtime.sendMessage("locks"))) throw Error();
      if (!enable) await chrome.permissions.remove({ origins: [pattern] });
      if (enable && tab.id && !tab.status) {
        // Apply the lock in place. Reloading could discard an unsaved form.
        const target = { tabId: tab.id };
        await chrome.scripting.insertCSS({ target, files: ["lock.css"] });
        try {
          await chrome.scripting.executeScript({
            target,
            files: ["content.js"],
          });
        } catch (e) {
          await chrome.scripting.removeCSS({ target, files: ["lock.css"] });
          throw e;
        }
      }
    } catch {
      err(
        "Could not verify site lock. Check site access in Chrome, then try again.",
      );
    }
  }
  function policy(k: Site) {
    const Logo = logos[k];
    return (
      <div className="row" key={k}>
        <Logo size={23} weight={k === "x" ? "regular" : "fill"} />
        <div className="flex-1">
          <b>{sites[k].name}</b>
          {!popup && <p className="hint">{coverage[k]}</p>}
        </div>
        <select
          aria-label={sites[k].name + " policy"}
          value={cfg.policies[k]}
          onChange={(e) =>
            void save({
              policies: { ...cfg.policies, [k]: e.target.value as Policy },
            })
          }
        >
          <option value="filter">Filter</option>
          <option value="lock">Lock site</option>
          <option value="off">Off</option>
        </select>
      </div>
    );
  }
  function open(t?: Topic | "new") {
    if (popup)
      void chrome.tabs.create({
        url: chrome.runtime.getURL(
          "options.html" + (t === "new" ? "#new" : t ? "#" + t.id : ""),
        ),
      });
    else edit(!t || t === "new" ? newTopic() : t);
  }
  function update(t: Topic) {
    return save({
      topics: cfg.topics.some((old) => old.id === t.id)
        ? cfg.topics.map((old) => (old.id === t.id ? t : old))
        : [...cfg.topics, t],
    });
  }
  function topicRow(t: Topic) {
    const expired = t.expires && Date.parse(t.expires) <= Date.now();
    return (
      <div className="topic" key={t.id}>
        <div className="flex items-center gap-3">
          <div className="tile">
            <FilmSlate size={23} weight="duotone" />
          </div>
          <div className="flex-1 min-w-0">
            <button className="name" onClick={() => open(t)}>
              {t.name}
            </button>
            <p className="hint capitalize">
              {expired ? "Expired" : !t.enabled ? "Disabled" : t.mode + " mode"}
              {popup
                ? ""
                : " · " +
                  (t.keywords.length +
                    t.aliases.length +
                    t.related.length +
                    1) +
                  " terms"}
            </p>
          </div>
          {!popup && (
            <button
              className="icon"
              aria-label={"Edit " + t.name}
              onClick={() => open(t)}
            >
              <PencilSimple size={18} />
            </button>
          )}
          <Switch
            label={"Enable " + t.name}
            checked={active(t)}
            change={() =>
              expired ? open(t) : void update({ ...t, enabled: !t.enabled })
            }
          />
        </div>
        <div className="schedule">
          <div className="flex items-start gap-2">
            <CalendarBlank size={17} />
            <div>
              {date(t)}
              {!t.expires && <span className="hint block">Ends manually</span>}
            </div>
          </div>
          {active(t) && (
            <button
              className="link"
              onClick={() => {
                if (confirm("Mark this topic watched and stop protecting it?"))
                  void update({ ...t, enabled: false });
              }}
            >
              <CheckCircle size={16} />
              Watched
            </button>
          )}
        </div>
      </div>
    );
  }
  const mediaControl = (
    <div className="row">
      <EyeSlash size={22} />
      <div className="flex-1">
        <b>Hide unchecked media</b>
        <p className="hint">
          {popup
            ? "Images, video and audio"
            : "Masks detected media even when the text passes."}
        </p>
      </div>
      <Switch
        label="Hide unchecked media"
        checked={cfg.mask}
        change={() => void save({ mask: !cfg.mask })}
      />
    </div>
  );
  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between">
          <div className="brand">
            <img src="mark.svg" alt="" />
            SpoilerShield
          </div>
          {popup ? (
            <button
              className="icon"
              aria-label="Open settings"
              onClick={() => open()}
            >
              <GearSix size={21} />
            </button>
          ) : (
            <div className="local">
              <HardDrive size={18} />
              Stored on this device
            </div>
          )}
        </div>
      </header>
      <main className="wrap">
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        <section
          className={"banner " + (!on || (popup && !applied) ? "muted" : "")}
        >
          <Art on={!!(on && (!popup || applied))} />
          <div className="relative">
            <h1>{status}</h1>
            <p>{subtitle}</p>
            <button
              className="btn"
              onClick={() => void save({ paused: !cfg.paused })}
            >
              {cfg.paused ? (
                <Play size={15} weight="fill" />
              ) : (
                <Pause weight="fill" size={15} />
              )}
              {cfg.paused ? "Resume protection" : "Pause everywhere"}
            </button>
          </div>
        </section>
        <div className="columns">
          <div>
            <section className="panel">
              <div className="heading">
                <h2>Protected topics</h2>
                <button className="link" onClick={() => open("new")}>
                  <Plus size={16} weight="bold" />
                  Add topic
                </button>
              </div>
              {cfg.topics.length ? (
                cfg.topics.map(topicRow)
              ) : (
                <p className="hint py-5">
                  Add a movie, series or event to start filtering.
                </p>
              )}
            </section>
            {!popup && (
              <section className="panel">
                <h2>Media & privacy</h2>
                {mediaControl}
                <div className="row">
                  <HardDrive size={22} />
                  <div className="flex-1">
                    <b>Temporary match cache</b>
                    <p className="hint">
                      Kept in each tab’s memory. Clearing also resets reveals.
                    </p>
                  </div>
                  <button
                    className="btn"
                    onClick={async () => {
                      await save({ cacheEpoch: Date.now() });
                      clear(true);
                      setTimeout(() => clear(false), 2200);
                    }}
                  >
                    {cleared ? "Cleared" : "Clear cache"}
                  </button>
                </div>
              </section>
            )}
          </div>
          <div>
            <section className="panel">
              {!popup && <h2>Website controls</h2>}
              {popup ? (
                tab.site ? (
                  policy(tab.site)
                ) : (
                  <div className="row">
                    <Globe size={21} />
                    <b className="flex-1 break-all">
                      {tab.url?.hostname || "Browser page"}
                    </b>
                    {origin && (
                      <button
                        className="btn"
                        onClick={() => void changeLock(origin, !locked)}
                      >
                        <LockKey size={16} />
                        {locked ? "Unlock" : "Lock site"}
                      </button>
                    )}
                  </div>
                )
              ) : (
                siteKeys.map(policy)
              )}
              {!popup &&
                cfg.locks.map((p) => (
                  <div className="row" key={p}>
                    <LockKey size={21} />
                    <b className="break-all flex-1">{p.slice(0, -2)}</b>
                    <button
                      className="icon"
                      aria-label={"Remove lock for " + p}
                      onClick={() => void changeLock(p, false)}
                    >
                      <Trash size={18} />
                    </button>
                  </div>
                ))}
              {popup ? (
                mediaControl
              ) : (
                <p className="hint pt-4 border-t">
                  Lock site hides the whole page while any topic is active. To
                  lock another website, open the extension on that site.
                </p>
              )}
            </section>
            {!popup && (
              <aside>
                <ShieldCheck size={23} />
                <div>
                  <b>What gets checked</b>
                  <p>
                    Matching runs locally on text, links and media labels in
                    recognized posts. Indirect references, images, audio,
                    notifications and unfamiliar layouts can slip through.
                  </p>
                </div>
              </aside>
            )}
          </div>
        </div>
        {popup && (
          <footer>
            <span>Local text filtering</span>
            <button className="link" onClick={() => open()}>
              All settings <ArrowUpRight size={16} />
            </button>
          </footer>
        )}
      </main>
      {editor && (
        <TopicEditor
          topic={editor}
          existing={cfg.topics.some((t) => t.id === editor.id)}
          close={() => edit(undefined)}
          save={update}
          remove={() =>
            save({ topics: cfg.topics.filter((t) => t.id !== editor.id) })
          }
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
