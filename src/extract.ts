const metadata = [
  "src",
  "srcset",
  "poster",
  "alt",
  "href",
  "title",
  "aria-label",
  "post-title",
  "subreddit-prefixed-name",
  "author",
  "permalink",
  "data-url",
  "data-permalink",
  "data-author",
  "data-subreddit",
  "data-id",
  "data-post-id",
  "thingid",
  "data-video-id",
];
export const attributes = [
  ...metadata,
  "data-testid",
  "role",
  "style",
  "id",
  "class",
];
const sources = new Set([
  "href",
  "author",
  "subreddit-prefixed-name",
  "data-author",
  "data-subreddit",
  "permalink",
  "data-permalink",
  "data-url",
]);
function decode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
export function extract(unit: Element) {
  const texts: string[] = [],
    links: string[] = [];
  let length = 0;
  const walker = document.createTreeWalker(
    unit,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode: (node) =>
        node instanceof Element &&
        node.matches(
          "spoiler-shield,style,script,template,noscript,.ytp-chrome-controls,.ytp-progress-bar-container,.ytp-tooltip,shreddit-comment,.thing.comment",
        )
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    },
  );
  let count = 0;
  do {
    const node = walker.currentNode;
    if (node instanceof Element) {
      for (const key of metadata) {
        const raw = node.getAttribute(key);
        if (!raw || raw.startsWith("data:")) continue;
        const value = decode(raw);
        length += value.length;
        (sources.has(key) ? links : texts).push(value);
      }
      if (node instanceof HTMLElement && node.style.backgroundImage) {
        const bg = node.style.backgroundImage;
        if (!bg.includes("data:")) {
          length += bg.length;
          texts.push(decode(bg));
        }
      }
      if (
        node instanceof HTMLImageElement ||
        node instanceof HTMLMediaElement
      ) {
        if (node.currentSrc && !node.currentSrc.startsWith("data:")) {
          texts.push(decode(node.currentSrc));
          length += node.currentSrc.length;
        }
      }
    } else if (node.textContent) {
      length += node.textContent.length;
      texts.push(node.textContent);
    }
    if (++count > 6500 || length > 64000) throw Error("Item too large");
  } while (walker.nextNode());
  return { text: texts.join(" "), source: links.join(" ") };
}
