import { describe, it, expect } from "vitest";
import { classifier, pattern, normalize } from "../src/classifier";
import { defaults, active, newTopic } from "../src/settings";

const topic = defaults().topics[0];
const blocked = classifier([topic]);
describe("default protection", () => {
  it.each([
    "Avengers!",
    "ＭＣＵ",
    "Doo\u200bMsDaY",
    "new #AvengersDoomsdayPH trailer",
    "@MarvelStudios",
    "avengrs",
    "D00m5d4y",
    "a.v.e.n.g.e.r.s",
    "new Avengers5 reaction",
    "May spoiler sa sine",
    "Grabe si RDJ!",
    "Huwag mag-spoil",
    "doctor-doom",
    "x-men",
    "Mаrvel",
    "Iron Man",
    "",
  ])("hides %s", (value) => expect(blocked(value)).toBe(true));
  it.each([
    "Bread recipe",
    "Kinain ko na",
    "Cooking with metal",
    "the wonder of the city",
    "Roomy days",
  ])("shows %s", (value) => expect(blocked(value)).toBe(false));
  it("normalizes whitespace and format characters", () =>
    expect(normalize("\uFEFFABC  \tDef")).toBe("abc def"));
  it("bounds the input", () => expect(blocked("a".repeat(65000))).toBe(true));
  it("checks source changes", () => {
    expect(blocked("Hello", "https://example.com")).toBe(false);
    expect(blocked("Hello", "https://reddit.com/r/marvelstudiosspoilers")).toBe(
      true,
    );
  });
  it("respects the manual viewing date", () =>
    expect(active(topic, Date.parse("2027-01-01"))).toBe(true));
  it("uses the explicit offset and timestamp", () => {
    const t = { ...topic, expires: "2030-01-01T23:00:00+08:00" };
    expect(active(t, Date.parse("2030-01-01T14:59:59Z"))).toBe(true);
    expect(active(t, Date.parse("2030-01-01T15:00:00Z"))).toBe(false);
  });
});
describe("custom rules", () => {
  const custom = {
    ...newTopic(),
    name: "Cloud Atlas",
    related: ["hill", "field"],
    sources: ["r/cinema"],
    exclusions: ["cloud atlas map"],
    patterns: ["season [234]"],
  };
  const check = classifier([custom]);
  it("keeps profiles independent", () => {
    expect(check("cloud atlas map")).toBe(false);
    expect(check("cloud atlas map and Cloud Atlas")).toBe(true);
    expect(check("cloud atlas map", "/r/cinema/")).toBe(true);
    expect(check("season 3")).toBe(true);
    expect(check("Avengers")).toBe(false);
    expect(classifier([topic, custom])("Avengers")).toBe(true);
  });
  it("narrows matching modes", () => {
    const middle = classifier([{ ...custom, mode: "balanced" }]);
    expect(middle("hill")).toBe(false);
    expect(middle("hill field")).toBe(true);
    expect(classifier([{ ...custom, mode: "permissive" }])("hill field")).toBe(
      false,
    );
    expect(check("hill")).toBe(true);
  });
  it.each(["(a+)+", "\\1", "[", "a|b", "\\b", "a.*", "a{3}"])(
    "rejects %s",
    (s) => expect(() => pattern(s)).toThrow(),
  );
});
