import type { Site } from "./sites";
export type Mode = "strict" | "balanced" | "permissive";
export type Policy = "filter" | "off" | "lock";
export interface Topic {
  id: string;
  name: string;
  enabled: boolean;
  mode: Mode;
  keywords: string[];
  aliases: string[];
  related: string[];
  sources: string[];
  exclusions: string[];
  patterns: string[];
  viewing: string;
  expires: string;
  timezone: string;
}
export interface Settings {
  paused: boolean;
  mask: boolean;
  topics: Topic[];
  policies: Record<Site, Policy>;
  locks: string[];
  cacheEpoch: number;
}
export function newTopic(): Topic {
  return {
    id: crypto.randomUUID(),
    name: "",
    enabled: true,
    mode: "strict",
    keywords: [],
    aliases: [],
    related: [],
    sources: [],
    exclusions: [],
    patterns: [],
    viewing: "",
    expires: "",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}
export function defaults(): Settings {
  return {
    paused: false,
    mask: true,
    cacheEpoch: 0,
    policies: { reddit: "filter", x: "filter", youtube: "filter" },
    locks: [],
    topics: [
      {
        ...newTopic(),
        id: "doomsday",
        name: "Avengers: Doomsday",
        keywords: [
          "avengers",
          "avenger",
          "doomsday",
          "marvel",
          "mcu",
          "doctor doom",
          "dr doom",
          "marvel studios",
        ],
        aliases: [
          "#AvengersDoomsday",
          "#MarvelStudios",
          "Avengers 5",
          "Avengers5",
          "DoomsdayMovie",
          "Marvel Cinematic Universe",
          "AvengersPH",
          "AvengersDoomsdayPH",
          "MarvelPH",
          "MarvelLeaks",
          "MCUspoilers",
          "MarvelStudiosSpoilers",
          "Avengers spoilers",
          "DoomsdayPH",
        ],
        related: [
          "doom",
          "rdj",
          "robert downey",
          "chris hemsworth",
          "thor",
          "loki",
          "tony stark",
          "iron man",
          "ironman",
          "captain america",
          "steve rogers",
          "spider man",
          "spiderman",
          "fantastic four",
          "fantastic 4",
          "x men",
          "xmen",
          "wakanda",
          "secret wars",
          "multiverse",
          "victor von doom",
          "kang",
          "post credits",
          "mid credits",
          "end credits",
          "may spoiler",
          "spoiler alert",
          "bawal mag spoil",
          "wag mag spoil",
          "huwag mag spoil",
        ],
        sources: [
          "r/marvelstudiosspoilers",
          "r/marvelstudios",
          "r/marvel",
          "@marvel",
          "@marvelstudios",
        ],
      },
    ],
  };
}
export const active = (t: Topic, now = Date.now()) =>
  t.enabled && !(t.expires && Date.parse(t.expires) <= now);
export async function read(): Promise<Settings> {
  const saved = (await chrome.storage.local.get("settings")).settings as
    Settings | undefined;
  return saved ?? defaults();
}
export function originFor(url: URL) {
  return url.protocol + "//" + url.hostname + "/*";
}
