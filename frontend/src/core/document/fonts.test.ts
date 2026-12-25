import { describe, expect, it } from "vitest";
import { FONT_CATALOG, findFont, fontsInUse, googleFontsUrl } from "./fonts";

describe("font catalog", () => {
  it("covers every category", () => {
    const categories = new Set(FONT_CATALOG.map((f) => f.category));
    expect(categories.has("sans")).toBe(true);
    expect(categories.has("serif")).toBe(true);
    expect(categories.has("display")).toBe(true);
    expect(categories.has("handwriting")).toBe(true);
    expect(categories.has("mono")).toBe(true);
  });

  it("has no duplicate families", () => {
    const names = FONT_CATALOG.map((f) => f.family);
    expect(new Set(names).size).toBe(names.length);
  });

  it("system fonts carry no google param, google fonts do", () => {
    expect(findFont("Arial")?.google).toBeUndefined();
    expect(findFont("Poppins")?.google).toBeTruthy();
  });
});

describe("googleFontsUrl", () => {
  it("returns null when only system fonts are requested", () => {
    expect(googleFontsUrl(["Arial", "Georgia"])).toBeNull();
  });

  it("builds one batched css2 url, deduped", () => {
    const url = googleFontsUrl(["Poppins", "Poppins", "Lobster"]);
    expect(url).toContain("fonts.googleapis.com/css2");
    expect(url).toContain("family=Poppins");
    expect(url).toContain("family=Lobster");
    expect(url!.match(/family=Poppins/g)!.length).toBe(1);
  });

  it("loads unknown families through the generic param — they are Google library fonts", () => {
    expect(googleFontsUrl(["ABeeZee"])).toBe(
      "https://fonts.googleapis.com/css2?family=ABeeZee&display=swap",
    );
  });

  it("encodes spaces in library family names", () => {
    const url = googleFontsUrl(["Open Sauce One"]);
    expect(url).toContain("family=Open+Sauce+One");
  });
});

describe("fontsInUse", () => {
  it("collects unique text families across pages", () => {
    const pages = [
      { elements: [{ type: "text", fontFamily: "Poppins" }, { type: "shape" }, { type: "text", fontFamily: "Lobster" }] },
      { elements: [{ type: "text", fontFamily: "Poppins" }] },
    ];
    expect(fontsInUse(pages).sort()).toEqual(["Lobster", "Poppins"]);
  });

  it("returns empty for a fontless document", () => {
    expect(fontsInUse([{ elements: [{ type: "shape" }] }])).toEqual([]);
  });
});
