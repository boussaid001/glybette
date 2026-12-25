import { describe, expect, it } from "vitest";
import { restyleColor, restyleDocument } from "./restyle";
import { THEMES, FAMILY_LAYOUTS } from "./templateFamilies";
import { createDocument, insertPage } from "./operations";

const corporate = THEMES.find((t) => t.family === "Corporate dark")!;
const editorial = THEMES.find((t) => t.family === "Editorial light")!;

describe("restyleColor", () => {
  it("maps exact palette colors role-to-role", () => {
    expect(restyleColor(corporate.ink, editorial, false)).toBe(editorial.ink);
    expect(restyleColor(corporate.accent, editorial, false)).toBe(editorial.accent);
    expect(restyleColor(corporate.muted, editorial, false)).toBe(editorial.muted);
  });

  it("preserves saturated foreign colors", () => {
    expect(restyleColor("#ff2d78", editorial, false)).toBe("#ff2d78");
  });

  it("is case-insensitive", () => {
    expect(restyleColor(corporate.accent.toUpperCase(), editorial, false)).toBe(editorial.accent);
  });
});

describe("restyleDocument", () => {
  it("recolors a template-built page onto the target theme", () => {
    const title = FAMILY_LAYOUTS.find((l) => l.id === "corporate-dark-title")!.build();
    let doc = createDocument("deck-1", "Deck");
    doc = insertPage(doc, title, undefined);
    const restyled = restyleDocument(doc, editorial);
    const page = restyled.pages.find((p) => p.id === title.id)!;
    expect(page.background).toBe(editorial.bg);
    const titleText = page.elements.find((e) => e.type === "text" && e.content.includes("big idea"));
    expect(titleText && titleText.type === "text" ? titleText.color : null).toBe(editorial.ink);
    expect(titleText && titleText.type === "text" ? titleText.fontFamily : null).toBe(editorial.fontDisplay);
  });

  it("keeps element positions untouched", () => {
    const title = FAMILY_LAYOUTS.find((l) => l.id === "minimal-title")!.build();
    let doc = createDocument("deck-1", "Deck");
    doc = insertPage(doc, title, undefined);
    const before = title.elements[0]!;
    const restyled = restyleDocument(doc, corporate);
    const page = restyled.pages.find((p) => p.id === title.id)!;
    expect(page.elements[0]!.x).toBe(before.x);
    expect(page.elements[0]!.y).toBe(before.y);
  });
});
