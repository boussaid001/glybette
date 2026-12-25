import { useMemo, useState } from "react";
import { insertPage, setPageBackground, removeElements, addElement, PRESENTATION_WIDTH, PRESENTATION_HEIGHT } from "@core/document";
import type { Element as DocElement, SlidePage } from "@core/document";
import { FAMILY_LAYOUTS, THEMES } from "@core/document/templateFamilies";
import { useDocumentStore } from "./documentStore";
import { restyleDocument } from "@core/document/restyle";
import { PagePreview } from "./PagePreview";

const RECENT_KEY = "glybette.recentTemplates";

function loadRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as string[]).slice(0, 4) : [];
  } catch {
    return [];
  }
}

function remember(id: string) {
  const next = [id, ...loadRecent().filter((r) => r !== id)].slice(0, 4);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* private mode */
  }
}

/**
 * Template library — 4 visual families × 6 archetypes with search,
 * family filter chips and a recently-used row. Click inserts a new page
 * after the current one; the hover apply button restyles the current page.
 */
export function TemplatesPanel() {
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<string | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>(loadRecent);

  const previews = useMemo(
    () => FAMILY_LAYOUTS.map((layout) => ({ layout, page: layout.build() })),
    [],
  );

  const insert = (index: number) => {
    const layout = FAMILY_LAYOUTS[index]!;
    const { activePageId, mutate, setActivePage } = useDocumentStore.getState();
    const page = layout.build();
    mutate((d) => insertPage(d, page, activePageId ?? undefined));
    setActivePage(page.id);
    remember(layout.id);
    setRecentIds(loadRecent());
  };

  const applyToCurrent = (index: number) => {
    const layout = FAMILY_LAYOUTS[index]!;
    const { activePageId, mutate } = useDocumentStore.getState();
    if (!activePageId) return;
    const built = layout.build();
    mutate((d) => {
      let next = setPageBackground(d, activePageId, built.background);
      if (built.backgroundGradient) next = { ...next };
      // replace all elements with the template's
      const current = next.pages.find((p) => p.id === activePageId);
      if (!current) return next;
      next = removeElements(next, activePageId, current.elements.map((e) => e.id));
      for (const el of built.elements) {
        next = addElement(next, activePageId, el as DocElement);
      }
      return next;
    });
    remember(layout.id);
    setRecentIds(loadRecent());
  };

  const filtered = previews
    .map((p, index) => ({ ...p, index }))
    .filter(({ layout }) => (family ? layout.family === family : true))
    .filter(({ layout }) =>
      query.trim()
        ? layout.name.toLowerCase().includes(query.trim().toLowerCase()) ||
          (layout.family ?? "").toLowerCase().includes(query.trim().toLowerCase())
        : true,
    );

  const recent = recentIds
    .map((id) => previews.find(({ layout }) => layout.id === id))
    .filter((x): x is { layout: (typeof previews)[number]["layout"]; page: SlidePage } => Boolean(x));

  const applyTheme = (themeIndex: number) => {
    const theme = THEMES[themeIndex];
    if (!theme) return;
    useDocumentStore.getState().mutate((d) => restyleDocument(d, theme));
  };

  return (
    <div className="ed-panel-list ed-templates-panel">
      <p className="ed-panel-subhead">Styles</p>
      <div className="ed-themerow">
        {THEMES.map((theme, i) => (
          <button
            key={theme.family}
            type="button"
            className="ed-themecard"
            onClick={() => applyTheme(i)}
            title={`Restyle the whole deck — ${theme.family}`}
          >
            <span className="ed-themecard-swatches" style={{ background: theme.bg }}>
              <i style={{ background: theme.ink }} />
              <i style={{ background: theme.accent }} />
              <i style={{ background: theme.muted }} />
            </span>
            <span className="ed-themecard-name" style={{ fontFamily: theme.fontDisplay }}>Aa</span>
          </button>
        ))}
      </div>
      <div className="ed-panel-search">
        <svg viewBox="0 0 16 16" width="13" height="13"><circle cx="7" cy="7" r="4.5" stroke="currentColor" fill="none" strokeWidth="1.5" /><path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        <input
          type="search"
          placeholder="Search templates…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search templates"
        />
      </div>
      <div className="ed-chiprow" role="tablist" aria-label="Template families">
        <button type="button" className={family === null ? "is-active" : ""} onClick={() => setFamily(null)}>
          All
        </button>
        {THEMES.map((t) => (
          <button
            key={t.family}
            type="button"
            className={family === t.family ? "is-active" : ""}
            onClick={() => setFamily(family === t.family ? null : t.family)}
          >
            {t.family}
          </button>
        ))}
      </div>

      {!query && !family && recent.length > 0 && (
        <>
          <p className="ed-panel-subhead">Recently used</p>
          <div className="ed-templates-grid">
            {recent.map(({ layout, page }) => {
              const index = FAMILY_LAYOUTS.findIndex((l) => l.id === layout.id);
              return (
                <TemplateCard
                  key={`recent-${layout.id}`}
                  name={layout.name}
                  family={layout.family ?? ""}
                  page={page}
                  onInsert={() => insert(index)}
                  onApply={() => applyToCurrent(index)}
                />
              );
            })}
          </div>
        </>
      )}

      <p className="ed-panel-subhead">{family ?? "All templates"}</p>
      <div className="ed-templates-grid">
        {filtered.map(({ layout, page, index }) => (
          <TemplateCard
            key={layout.id}
            name={layout.name}
            family={layout.family ?? ""}
            page={page}
            onInsert={() => insert(index)}
            onApply={() => applyToCurrent(index)}
          />
        ))}
        {filtered.length === 0 && <p className="ed-panel-hint">No templates match “{query}”.</p>}
      </div>
    </div>
  );
}

function TemplateCard({
  name,
  family,
  page,
  onInsert,
  onApply,
}: {
  name: string;
  family: string;
  page: SlidePage;
  onInsert: () => void;
  onApply: () => void;
}) {
  return (
    <div className="ed-template" role="group" aria-label={`${name} template`}>
      <button type="button" className="ed-template-artbtn" onClick={onInsert} title="Insert as new page">
        <span className="ed-template-art">
          <PagePreview page={page} width={188} docWidth={PRESENTATION_WIDTH} docHeight={PRESENTATION_HEIGHT} />
        </span>
      </button>
      <div className="ed-template-meta">
        <span className="ed-template-name">{name}</span>
        <button type="button" className="ed-template-apply" onClick={onApply} title="Apply to current page">
          Apply
        </button>
      </div>
      <span className="ed-template-family">{family}</span>
    </div>
  );
}
