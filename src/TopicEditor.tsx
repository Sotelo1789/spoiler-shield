import { useEffect, useRef, useState } from "react";
import { X, Trash, Check } from "@phosphor-icons/react";
import { pattern } from "./classifier";
import type { Topic } from "./settings";

const fields = {
  keywords: [
    "Keywords",
    "Words and phrases to hide, in addition to the topic name.",
  ],
  aliases: ["Aliases", "Other spellings, acronyms and hashtags."],
  related: [
    "Related terms",
    "Names and indirect references. Strict matches one, balanced requires two.",
  ],
  sources: [
    "Blocked sources",
    "Accounts, communities or URL paths, such as r/example.",
  ],
  exclusions: [
    "Exceptions",
    "Ignore these exact phrases in word matching. Other matches still apply.",
  ],
  patterns: [
    "Patterns",
    "One per line. Use simple regex such as \\bseason [123]\\b. No groups or repetition.",
  ],
};
function local(iso: string) {
  if (!iso) return "";
  const date = new Date(iso);
  return new Date(+date - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}
export function TopicEditor({
  topic,
  existing,
  close,
  save,
  remove,
}: {
  topic: Topic;
  existing: boolean;
  close: () => void;
  save: (t: Topic) => Promise<void>;
  remove: () => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [auto, setAuto] = useState(!!topic.expires);
  const [busy, setBusy] = useState(false);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  async function submit(form: HTMLFormElement) {
    setError("");
    const data = new FormData(form);
    const get = (key: string) => String(data.get(key) ?? "").trim();
    try {
      const next = {
        ...topic,
        name: get("name"),
        viewing: get("viewing"),
        enabled: data.has("enabled"),
        mode: get("mode") as Topic["mode"],
        expires: auto ? new Date(get("expires")).toISOString() : "",
        timezone: auto ? zone : topic.timezone,
      };
      if (!next.name) throw Error("Enter a topic name.");
      if (
        next.enabled &&
        next.expires &&
        Date.parse(next.expires) <= Date.now()
      )
        throw Error("Choose a future time or turn off automatic expiration.");
      for (const k of Object.keys(fields) as Array<keyof typeof fields>) {
        const values = get(k)
          .split(k === "patterns" ? /\n/ : /[,\n]/)
          .map((v) => v.trim())
          .filter(Boolean);
        if (
          values.length > (k === "patterns" ? 16 : 200) ||
          values.some((v) => v.length > 120)
        )
          throw Error(
            "Use up to 200 entries per field, 120 characters per entry and 16 patterns.",
          );
        next[k] = [...new Set(values)];
      }
      next.patterns.forEach(pattern);
      setBusy(true);
      await save(next);
      close();
    } catch (e) {
      setBusy(false);
      setError((e as Error).message);
    }
  }
  return (
    <dialog ref={dialog} aria-labelledby="editor" onCancel={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(e.currentTarget);
        }}
      >
        <div className="flex items-center justify-between border-b p-5">
          <h2 id="editor">{existing ? "Edit topic" : "New topic"}</h2>
          <button
            type="button"
            className="icon"
            onClick={close}
            aria-label="Close"
          >
            <X size={19} />
          </button>
        </div>
        <div className="fields">
          <div className="grid sm:grid-cols-[1fr_145px] gap-4">
            <label>
              Topic name
              <input
                name="name"
                required
                maxLength={90}
                placeholder="Movie, show or event"
                defaultValue={topic.name}
              />
            </label>
            <label>
              Matching mode
              <select name="mode" defaultValue={topic.mode}>
                <option value="strict">Strict</option>
                <option value="balanced">Balanced</option>
                <option value="permissive">Permissive</option>
              </select>
            </label>
          </div>
          <label className="flex gap-2 items-center">
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={topic.enabled}
            />{" "}
            Enable topic
          </label>
          <p className="hint">
            Strict also checks misspellings and disguised words. Permissive
            skips related terms. Separate entries with commas or new lines.
          </p>
          {(Object.keys(fields) as Array<keyof typeof fields>).map((k) => (
            <label key={k}>
              {fields[k][0]}
              <span className="hint block">{fields[k][1]}</span>
              <textarea
                rows={k === "related" ? 4 : 2}
                name={k}
                defaultValue={topic[k].join(k === "patterns" ? "\n" : ", ")}
              />
            </label>
          ))}
          <label>
            Planned viewing date <span className="hint">(optional)</span>
            <input name="viewing" type="date" defaultValue={topic.viewing} />
          </label>
          <label className="flex gap-2 items-center">
            <input
              type="checkbox"
              checked={auto}
              onChange={(e) => setAuto(e.target.checked)}
            />{" "}
            End protection automatically
          </label>
          {auto ? (
            <label>
              Stop at local time ({zone})
              <input
                name="expires"
                type="datetime-local"
                required
                defaultValue={local(topic.expires)}
              />
            </label>
          ) : (
            <p className="hint">
              Protection stays on until you mark this topic watched or disable
              it.
            </p>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="flex items-center gap-3 border-t p-4">
          {existing && (
            <button
              className="icon danger"
              type="button"
              aria-label="Delete topic"
              onClick={async () => {
                if (confirm("Delete this topic and all its rules?"))
                  try {
                    await remove();
                    close();
                  } catch {
                    setError("Could not delete topic.");
                  }
              }}
            >
              <Trash size={20} />
            </button>
          )}
          <button type="button" className="ml-auto btn" onClick={close}>
            Cancel
          </button>
          <button disabled={busy} className="btn primary">
            <Check size={16} />
            Save topic
          </button>
        </div>
      </form>
    </dialog>
  );
}
