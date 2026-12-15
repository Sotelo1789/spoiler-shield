import type { Topic } from "./settings";

export function normalize(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\p{Cf}\u034f\uFE00-\uFE0F]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}
function words(value: string) {
  return (
    " " +
    normalize(value)
      .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
      .trim() +
    " "
  );
}
function fold(value: string) {
  const chars: Record<string, string> = {
    "0": "o",
    "1": "i",
    "3": "e",
    "4": "a",
    "5": "s",
    "7": "t",
    "@": "a",
    $: "s",
    а: "a",
    е: "e",
    о: "o",
    і: "i",
    с: "c",
  };
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[013457@$аеоіс]/g, (c) => chars[c]);
}
// A small linear subset. No groups, alternation, backreferences or repetitions.
export function pattern(source: string) {
  if (
    !source ||
    source.length > 100 ||
    /[(){}*+?|]/.test(source) ||
    /\\[^bswd.\-\[\]\\^$]/.test(source)
  )
    throw Error(
      "Use up to 100 characters with literals, anchors, dots, character classes or \\b, \\s, \\w and \\d. Groups and repetition are disabled.",
    );
  let expression;
  try {
    expression = new RegExp(source, "iu");
  } catch {
    throw Error("Check the syntax of your pattern.");
  }
  if (expression.test("") || expression.exec("example")?.[0] === "")
    throw Error("Patterns must match more than an empty string.");
  return expression;
}
export function close(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0,
    j = 0,
    edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length >= b.length) i++;
    if (b.length >= a.length) j++;
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}
function dictionary(list: string[]) {
  return [...new Set(list.map(words).filter((w) => w.trim()))];
}
function compile(topic: Topic) {
  const primary = dictionary([topic.name, ...topic.keywords, ...topic.aliases]);
  const related = dictionary(topic.related);
  const exceptions = dictionary(topic.exclusions);
  const sources = dictionary(topic.sources);
  const expressions = topic.patterns.map(pattern);
  const fuzzy = primary
    .map((k) => fold(k.trim()))
    .filter((k) => /^[a-z]{6,25}$/.test(k));
  const joined = primary
    .map((k) => fold(k.replaceAll(" ", "")))
    .filter((k) => k.length >= 6);
  return (input: string, source: string) => {
    const plain = words(input);
    const sourceWords = words(source);
    if (
      sources.some((k) => sourceWords.includes(k)) ||
      expressions.some((p) => p.test(input))
    )
      return true;
    // Remove the exception phrase only, so other evidence can still block.
    let text = plain;
    for (const k of exceptions) text = text.replaceAll(k, " ");
    if (primary.some((k) => text.includes(k))) return true;
    if (topic.mode === "permissive") return false;
    if (topic.mode === "balanced")
      return related.filter((k) => text.includes(k)).length >= 2;
    if (related.some((k) => text.includes(k))) return true;
    const folded = words(fold(exceptions.length ? text : input));
    if (primary.some((k) => folded.includes(k))) return true;
    const compact = folded.replaceAll(" ", "");
    if (joined.some((k) => compact.includes(k))) return true;
    return folded
      .split(" ")
      .some(
        (token) =>
          token.length >= 5 &&
          token.length <= 26 &&
          fuzzy.some((k) => close(k, token)),
      );
  };
}
export function classifier(topics: Topic[]) {
  const rules = topics.map(compile);
  const strict = topics.some((t) => t.mode === "strict");
  // Only exact strings reuse decisions. Bound both count and retained text in RAM.
  const cache = new Map<string, boolean>();
  return (text: string, source = "") => {
    if (text.length + source.length > 64000) return true;
    const key = text.length + ":" + text + source;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    const input = normalize(text + " " + source);
    const result =
      (!input && strict) || rules.some((rule) => rule(input, source));
    if (key.length <= 4096) {
      if (cache.size >= 384) cache.delete(cache.keys().next().value!);
      cache.set(key, result);
    }
    return result;
  };
}
