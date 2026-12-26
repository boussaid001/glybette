import { useMemo, useState } from "react";
import { insertPage, setPageBackground, removeElements, addElement, PRESENTATION_WIDTH, PRESENTATION_HEIGHT } from "@core/document";
import type { Element as DocElement, SlidePage } from "@core/document";
import { FAMILY_LAYOUTS, THEMES } from "@core/document/templateFamilies";
import type { TemplateTheme } from "@core/document/templateFamilies";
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

type PageEntry = { layout: (typeof FAMILY_LAYOUTS)[number]; page: SlidePage };
type Deck = { theme: TemplateTheme; pages: PageEntry[] };

/**
 * Template library — the deck model. A template is a coordinated family
 * of pages, not a flat pile of slides: browse the twelve families, open
 * one to see every page inside, apply the whole deck or pick individual
 * pages. Search drops to a flat page-level view across all decks, the
 * fast path when you know exactly what you want ("timeline").
 */
export function TemplatesPanel() {
  const [query, setQuery] = useState("");
  const [color, setColor] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [openDeck, setOpenDeck] = useState<string | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>(loadRecent);

  const previews = useMemo<PageEntry[]>(
    () => FAMILY_LAYOUTS.map((layout) => ({ layout, page: layout.build() })),
    [],
  );

  const decks = useMemo<Deck[]>(
    () =>
      THEMES.map((theme) => ({
        theme,
        pages: previews.filter((p) => p.layout.family === theme.family),
      })),
    [previews],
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

  const applyAllPages = (familyName: string) => {
    const { activePageId, mutate, setActivePage } = useDocumentStore.getState();
    const layouts = FAMILY_LAYOUTS.filter((l) => l.family === familyName);
    if (layouts.length === 0) return;
    const built = layouts.map((l) => l.build());
    mutate((d) => {
      let next = d;
      let anchor = activePageId ?? undefined;
      for (const page of built) {
        next = insertPage(next, page, anchor);
        anchor = page.id;
      }
      return next;
    });
    setActivePage(built[0]!.id);
    remember(familyName);
    setRecentIds(loadRecent());
  };

  const colorOf = (familyName: string | undefined) => {
    const theme = THEMES.find((t) => t.family === familyName);
    if (!theme) return null;
    if (theme.dark) return "dark";
    if (theme.accent === "#111111") return "white";
    if (theme.bg === "#fff4e4") return "warm";
    if (theme.bg === "#f4f1e8") return "green";
    if (theme.bg === "#faf8f3") return "cream";
    return "color";
  };

  const searching = query.trim().length > 0;
  const searchResults = searching
    ? previews
        .map((p, index) => ({ ...p, index }))
        .filter(({ layout }) =>
          layout.name.toLowerCase().includes(query.trim().toLowerCase()) ||
          (layout.family ?? "").toLowerCase().includes(query.trim().toLowerCase()),
        )
    : [];

  const visibleDecks = decks.filter(({ theme }) => {
    if (!color) return true;
    if (color === "dark") return theme.dark;
    if (color === "light") return !theme.dark;
    return colorOf(theme.family) === color;
  });

  const recent = recentIds
    .map((id) => previews.find(({ layout }) => layout.id === id))
    .filter((x): x is PageEntry => Boolean(x));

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
      <div className="ed-panel-searchrow">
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
        <button
          type="button"
          className={`ed-filterbtn${filtersOpen ? " is-active" : ""}${color ? " has-filters" : ""}`}
          onClick={() => setFiltersOpen((v) => !v)}
          aria-label="Template filters"
          aria-expanded={filtersOpen}
          title="Filter by color and style"
        >
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M2 4.5h12M2 8h12M2 11.5h12" />
            <circle cx="5.5" cy="4.5" r="1.6" fill="var(--bg-card)" />
            <circle cx="10.5" cy="8" r="1.6" fill="var(--bg-card)" />
            <circle cx="6.5" cy="11.5" r="1.6" fill="var(--bg-card)" />
          </svg>
        </button>
      </div>
      {filtersOpen && (
        <div className="ed-filterpop" role="group" aria-label="Template filters">
          <p className="ed-filterpop-label">Color</p>
          <div className="ed-filterpop-colors">
            {([
              ["light", "Light", "#ffffff"],
              ["dark", "Dark", "#17171c"],
              ["warm", "Warm", "#ffd9a0"],
              ["green", "Green", "#3e7c4f"],
              ["cream", "Cream", "#f4f1e8"],
              ["color", "Bold", "#4334c8"],
            ] as const).map(([key, label, swatch]) => (
              <button
                key={key}
                type="button"
                className={`ed-filtercolor${color === key ? " is-active" : ""}`}
                onClick={() => setColor(color === key ? null : key)}
                aria-label={`${label} templates`}
                aria-pressed={color === key}
                title={label}
              >
                <span style={{ background: swatch }} />
                {label}
              </button>
            ))}
          </div>
          <div className="ed-filterpop-actions">
            <button type="button" onClick={() => { setColor(null); }} disabled={!color}>
              Clear all
            </button>
            <button type="button" className="is-primary" onClick={() => setFiltersOpen(false)}>
              Apply
            </button>
          </div>
        </div>
      )}

      {searching ? (
        <>
          <p className="ed-panel-subhead">Pages matching “{query.trim()}”</p>
          <div className="ed-templates-grid">
            {searchResults.map(({ layout, page, index }) => (
              <TemplateCard
                key={layout.id}
                name={layout.name}
                family={layout.family ?? ""}
                page={page}
                onInsert={() => insert(index)}
                onApply={() => applyToCurrent(index)}
              />
            ))}
            {searchResults.length === 0 && <p className="ed-panel-hint">No templates match “{query}”.</p>}
          </div>
        </>
      ) : openDeck ? (
        <DeckDetail
          deck={decks.find((d) => d.theme.family === openDeck)!}
          onBack={() => setOpenDeck(null)}
          onApplyAll={() => applyAllPages(openDeck)}
          onInsertPage={insert}
          onApplyPage={applyToCurrent}
        />
      ) : (
        <>
          {!color && recent.length > 0 && (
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
          <p className="ed-panel-subhead">Templates</p>
          <div className="ed-templates-grid">
            {visibleDecks.map(({ theme, pages }) => (
              <DeckCard
                key={theme.family}
                family={theme.family}
                pageCount={pages.length}
                cover={pages[0]?.page}
                onOpen={() => setOpenDeck(theme.family)}
              />
            ))}
            {visibleDecks.length === 0 && <p className="ed-panel-hint">No templates match the filter.</p>}
          </div>
        </>
      )}
    </div>
  );
}

function DeckCard({
  family,
  pageCount,
  cover,
  onOpen,
}: {
  family: string;
  pageCount: number;
  cover: SlidePage | undefined;
  onOpen: () => void;
}) {
  return (
    <div className="ed-template ed-deckcard" role="group" aria-label={`${family} template`}>
      <button type="button" className="ed-template-artbtn" onClick={onOpen} title={`Open ${family} — see all pages`} data-testid={`deck-${family.replace(/\s+/g, "-")}`}>
        <span className="ed-template-art">
          {cover && <PagePreview page={cover} width={164} docWidth={PRESENTATION_WIDTH} docHeight={PRESENTATION_HEIGHT} />}
        </span>
        <span className="ed-deckcount">{pageCount} pages</span>
      </button>
      <div className="ed-template-meta">
        <span className="ed-template-name">{family}</span>
      </div>
    </div>
  );
}

function DeckDetail({
  deck,
  onBack,
  onApplyAll,
  onInsertPage,
  onApplyPage,
}: {
  deck: Deck;
  onBack: () => void;
  onApplyAll: () => void;
  onInsertPage: (index: number) => void;
  onApplyPage: (index: number) => void;
}) {
  return (
    <div className="ed-deckdetail" data-testid="deck-detail">
      <div className="ed-deckdetail-head">
        <button type="button" className="ed-deckback" onClick={onBack} title="All templates" data-testid="deck-back">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <div className="ed-deckdetail-title">
          <strong>{deck.theme.family}</strong>
          <span>{deck.pages.length} coordinated pages</span>
        </div>
      </div>
      <button type="button" className="ed-deckapplyall" onClick={onApplyAll} data-testid="deck-apply-all">
        Apply all {deck.pages.length} pages
      </button>
      <div className="ed-templates-grid">
        {deck.pages.map(({ layout, page }) => {
          const index = FAMILY_LAYOUTS.findIndex((l) => l.id === layout.id);
          return (
            <TemplateCard
              key={layout.id}
              name={layout.name}
              family=""
              page={page}
              onInsert={() => onInsertPage(index)}
              onApply={() => onApplyPage(index)}
            />
          );
        })}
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
          <PagePreview page={page} width={164} docWidth={PRESENTATION_WIDTH} docHeight={PRESENTATION_HEIGHT} />
        </span>
      </button>
      <div className="ed-template-meta">
        <span className="ed-template-name">{name}</span>
        <button type="button" className="ed-template-apply" onClick={onApply} title="Apply to current page">
          Apply
        </button>
      </div>
      {family && <span className="ed-template-family">{family}</span>}
    </div>
  );
}
