import { useEffect } from "react";
import { fontsInUse, googleFontsUrl } from "@core/document";
import { useDocumentStore } from "./documentStore";

const loaded = new Set<string>();

/**
 * Injects Google Fonts stylesheets for exactly the families in use (plus any
 * extra the picker wants to preview). System fonts never hit the network.
 * Links are cached module-wide so reopening a document costs nothing.
 */
export function useFontLoader(previewFamilies: readonly string[] = []) {
  const doc = useDocumentStore((s) => s.doc);

  useEffect(() => {
    const wanted = new Set<string>(previewFamilies);
    if (doc) {
      for (const family of fontsInUse(doc.pages)) wanted.add(family);
    }
    const pending = [...wanted].filter((f) => !loaded.has(f));
    if (pending.length === 0) return;
    const url = googleFontsUrl(pending);
    if (!url) {
      pending.forEach((f) => loaded.add(f));
      return;
    }
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = url;
    document.head.appendChild(link);
    pending.forEach((f) => loaded.add(f));
  }, [doc, previewFamilies]);
}
