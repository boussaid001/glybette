/**
 * Design assistant brain — a rule-based intent engine that turns natural
 * language into concrete editor operations. Works fully offline; the shape
 * (reply + confirmable actions) is exactly what an LLM-backed planner would
 * return, so swapping in a real model later changes nothing upstream.
 */
import {
  addElement, insertPage, setPageBackground, newId,
  PRESENTATION_WIDTH, PRESENTATION_HEIGHT,
} from "@core/document";
import type { PresentationDocument as Document, Element as DocElement, SlidePage } from "@core/document";
import { FAMILY_LAYOUTS, THEMES } from "@core/document/templateFamilies";
import { restyleDocument } from "@core/document/restyle";

export type AssistantAction = {
  /** human summary shown on the confirm card */
  label: string;
  detail?: string | undefined;
  /** the mutation — runs only when the user confirms */
  apply: (doc: Document, activePageId: string | null) => Document;
};

export type AssistantReply = {
  text: string;
  action?: AssistantAction | undefined;
};

const norm = (s: string) => s.toLowerCase().trim();

/** fuzzy theme matching — "make it dark", "use the nature theme", "go playful" */
function matchTheme(msg: string) {
  const aliases: [RegExp, string][] = [
    [/dark|corporate|black/, "Corporate dark"],
    [/editorial|light|serif|elegant/, "Editorial light"],
    [/bold|color|indigo|purple|violet/, "Bold color"],
    [/minimal|clean|simple|white/, "Minimal"],
    [/nature|green|organic|eco/, "Nature"],
    [/playful|fun|warm|friendly|peach/, "Playful"],
  ];
  for (const [re, family] of aliases) if (re.test(msg)) return THEMES.find((t) => t.family === family) ?? null;
  return null;
}

function matchTemplate(msg: string) {
  const kinds: [RegExp, string][] = [
    [/title slide|cover|first slide|opening/, "title"],
    [/section/, "section"],
    [/bullet|points|key points|list/, "bullets"],
    [/image|photo|picture/, "image-text"],
    [/quote|citation/, "quote"],
    [/stat|number|percent|big number/, "stat"],
  ];
  for (const [re, kind] of kinds) if (re.test(msg)) return kind;
  return null;
}

function matchColor(msg: string): string | null {
  const hex = msg.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i);
  if (hex) return hex[0];
  const names: Record<string, string> = {
    red: "#e11d48", blue: "#2563eb", green: "#16a34a", yellow: "#eab308",
    purple: "#8b5cf6", violet: "#8b5cf6", pink: "#ec4899", orange: "#f97316",
    black: "#17171c", white: "#ffffff", teal: "#0d9488", indigo: "#4334c8",
    cream: "#faf8f3", navy: "#1e3a5f", gray: "#6b7280", grey: "#6b7280",
  };
  for (const [name, value] of Object.entries(names)) {
    if (new RegExp(`\\b${name}\\b`).test(msg)) return value;
  }
  return null;
}

function centerPatch(width: number, height: number) {
  return {
    x: Math.round((PRESENTATION_WIDTH - width) / 2),
    y: Math.round((PRESENTATION_HEIGHT - height) / 2),
  };
}

function makeTextEl(content: string, fontSize: number, width: number, height: number): DocElement {
  return {
    id: newId(), type: "text", ...centerPatch(width, height), width, height,
    rotation: 0, opacity: 1, content, fontFamily: "Inter", fontSize,
    fontWeight: fontSize > 60 ? 700 : 500, color: "#17171c", align: "center", lineHeight: 1.15,
  } as DocElement;
}

/**
 * The intent matcher — ordered most-specific first. Every mutation is
 * wrapped in a confirmable action; nothing touches the document until the
 * user presses Confirm, the exact pattern from agent-grade interfaces.
 */
export function think(rawInput: string): AssistantReply {
  const msg = norm(rawInput);
  if (!msg) return { text: "Say the word and I'll design it." };

  // --- greetings / help ---
  if (/^(hi|hello|hey|salut|yo)\b/.test(msg)) {
    return {
      text: "Hey! I'm your design assistant. I can restyle the whole deck, insert template slides, change backgrounds, add text and shapes, set transitions — try \"make it dark\" or \"add a title slide\".",
    };
  }
  if (/help|what can you do|capabilit/.test(msg)) {
    return {
      text: "Here's what I do best:\n• \"Make it dark / minimal / playful\" — restyle the whole deck\n• \"Add a title slide\" (or section, bullets, quote, stats…)\n• \"Background blue\" or \"background #1e3a5f\"\n• \"Add a title saying…\" — text onto the slide\n• \"Add a rectangle / circle / chart / qr code\"\n• \"Fade transitions\" — motion for the whole deck",
    };
  }

  // --- restyle whole deck ---
  const theme = matchTheme(msg);
  if (theme && /restyle|theme|style|make it|apply|use|go |deck|whole/.test(msg)) {
    return {
      text: `I'll restyle the entire deck to **${theme.family}** — every color and font remapped, layout untouched.`,
      action: {
        label: `Restyle deck — ${theme.family}`,
        detail: `${theme.fontDisplay} headings, ${theme.bg} canvas`,
        apply: (doc) => restyleDocument(doc, theme),
      },
    };
  }

  // --- insert template slides ---
  const kind = matchTemplate(msg);
  if (/add|insert|new|create|give me/.test(msg) && kind) {
    const layout = FAMILY_LAYOUTS.find((l) => l.id.endsWith(`-${kind}`) && l.family === "Corporate dark")
      ?? FAMILY_LAYOUTS.find((l) => l.id.endsWith(`-${kind}`));
    if (layout) {
      return {
        text: `I'll insert a **${layout.name}** (${layout.family}) after the current page.`,
        action: {
          label: `Insert ${layout.name}`,
          detail: layout.family,
          apply: (doc, activePageId) => insertPage(doc, layout.build() as SlidePage, activePageId ?? undefined),
        },
      };
    }
  }

  // --- background color ---
  const color = matchColor(msg);
  if (color && /background|bg|backdrop/.test(msg)) {
    return {
      text: `Setting this page's background to **${color}**.`,
      action: {
        label: `Background → ${color}`,
        apply: (doc, activePageId) => (activePageId ? setPageBackground(doc, activePageId, color) : doc),
      },
    };
  }

  // --- free text: "add a title saying X" / "write X" ---
  const saying = msg.match(/(?:title|text|write|say|saying|heading)(?:\s+(?:that|saying|says?|with))?\s*[:"]?\s*(.+)$/);
  if (/title|heading/.test(msg) && saying?.[1]) {
    const content = saying[1].replace(/^["']|["']$/g, "");
    return {
      text: `Adding a big centered title: "${content}".`,
      action: {
        label: "Add title",
        detail: content.slice(0, 40),
        apply: (doc, activePageId) => {
          if (!activePageId) return doc;
          return addElement(doc, activePageId, { ...makeTextEl(content, 96, 1400, 240), y: 320 } as DocElement);
        },
      },
    };
  }
  if (/add text|write/.test(msg) && saying?.[1]) {
    const content = saying[1].replace(/^["']|["']$/g, "");
    return {
      text: `Adding text: "${content}".`,
      action: {
        label: "Add text",
        detail: content.slice(0, 40),
        apply: (doc, activePageId) => (activePageId ? addElement(doc, activePageId, makeTextEl(content, 42, 1100, 160)) : doc),
      },
    };
  }

  // --- shapes ---
  const shapeMatch = msg.match(/rect|rectangle|square|circle|ellipse|triangle/);
  if (shapeMatch && /add|insert|draw|create/.test(msg)) {
    const kindMap: Record<string, string> = { rect: "rect", rectangle: "rect", square: "rect", circle: "ellipse", ellipse: "ellipse", triangle: "triangle" };
    const shapeKind = kindMap[shapeMatch[0]!] ?? "rect";
    const fill = matchColor(msg) ?? "#8b5cf6";
    return {
      text: `Adding a ${shapeMatch[0]} in ${fill}.`,
      action: {
        label: `Add ${shapeMatch[0]}`,
        apply: (doc, activePageId) => {
          if (!activePageId) return doc;
          return addElement(doc, activePageId, {
            id: newId(), type: "shape", shapeKind, ...centerPatch(320, 320), width: 320, height: 320,
            rotation: 0, opacity: 1, fill, stroke: "transparent", strokeWidth: 0, cornerRadius: shapeKind === "rect" ? 24 : 0,
          } as DocElement);
        },
      },
    };
  }

  // --- qr code ---
  if (/qr/.test(msg) && /add|insert|create|make/.test(msg)) {
    const url = msg.match(/(?:for|to|linking|with)\s+(\S+\.\S+)/)?.[1] ?? "https://glybette.com";
    return {
      text: `Adding a scannable QR code pointing at **${url}**.`,
      action: {
        label: "Add QR code",
        detail: url,
        apply: (doc, activePageId) => {
          if (!activePageId) return doc;
          return addElement(doc, activePageId, {
            id: newId(), type: "qr", ...centerPatch(300, 300), width: 300, height: 300,
            rotation: 0, opacity: 1, data: url, foreground: "#17171c", background: "#ffffff",
          } as unknown as DocElement);
        },
      },
    };
  }

  // --- transitions ---
  if (/transition|fade|slide|zoom|wipe/.test(msg) && /transition|everywhere|all pages|deck/.test(msg)) {
    const type = (/fade/.test(msg) && "fade") || (/zoom/.test(msg) && "zoom") || (/wipe/.test(msg) && "wipe") || (/slide/.test(msg) && "slide") || "fade";
    return {
      text: `I'll set a **${type}** transition on every page of the deck.`,
      action: {
        label: `${type[0]!.toUpperCase() + type.slice(1)} transitions everywhere`,
        apply: (doc) => ({
          ...doc,
          pages: doc.pages.map((p) => ({ ...p, transition: { type, durationMs: 600 } })),
        }),
      },
    };
  }

  // --- fallback: never a dead end ---
  return {
    text: `I'm not sure how to do that yet — but here's what I can: restyle the deck ("make it minimal"), insert slides ("add a title slide"), backgrounds ("background navy"), text ("add a title saying…"), shapes, QR codes, and transitions. What are we designing?`,
  };
}
