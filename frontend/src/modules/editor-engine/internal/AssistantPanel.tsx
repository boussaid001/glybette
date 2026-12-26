import { useEffect, useRef, useState } from "react";
import { useDocumentStore } from "./documentStore";
import { think, type AssistantAction } from "./assistant";

type Msg = {
  id: number;
  role: "user" | "assistant";
  text: string;
  action?: AssistantAction;
  actionState?: "pending" | "applied" | "denied";
};

type UiState = "mini" | "pill" | "panel";

let nextId = 1;
const WELCOME: Msg = {
  id: 0,
  role: "assistant",
  text: "I'm your design assistant. Tell me what to build — \"make it dark\", \"add a title slide\", \"background navy\" — and I'll draft it for your confirmation.",
};

function SparkIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.5l2.1 6.4a2.5 2.5 0 0 0 1.6 1.6l6.4 2.1-6.4 2.1a2.5 2.5 0 0 0-1.6 1.6L12 22.7l-2.1-6.4a2.5 2.5 0 0 0-1.6-1.6L1.9 12.6l6.4-2.1a2.5 2.5 0 0 0 1.6-1.6L12 2.5z" />
    </svg>
  );
}

function ExpandIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  );
}

function ActionCard({ msg, onConfirm, onDeny }: { msg: Msg; onConfirm: () => void; onDeny: () => void }) {
  const [open, setOpen] = useState(false);
  if (msg.actionState === "applied") {
    return <div className="ed-ai-status ed-ai-status-ok"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg> Applied — undo with Ctrl+Z anytime</div>;
  }
  if (msg.actionState === "denied") {
    return <div className="ed-ai-status">Dismissed</div>;
  }
  return (
    <div className="ed-ai-card" data-testid="assistant-action">
      <div className="ed-ai-cardhead">Proposed change</div>
      <div className="ed-ai-cardtitle">{msg.action!.label}</div>
      {msg.action!.detail && (
        <>
          <button className="ed-ai-cardexp" onClick={() => setOpen(!open)}>
            <span>What will happen</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }}>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {open && <div className="ed-ai-carddetail">{msg.action!.detail}</div>}
        </>
      )}
      <div className="ed-ai-cardrow">
        <button className="ed-ai-deny" onClick={onDeny} data-testid="assistant-deny">Deny</button>
        <button className="ed-ai-confirm" onClick={onConfirm} data-testid="assistant-confirm">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
          Confirm
        </button>
      </div>
    </div>
  );
}

/**
 * The design assistant — three-state floating interface:
 *   mini  — a tiny resting pill, out of the way
 *   pill  — the ask-anything input bar, Canva-style
 *   panel — the full conversation with confirmable action cards
 * Mutations never apply silently; everything flows through the store's
 * editable choke point so roles and modes govern the assistant too.
 */
export function AssistantPanel() {
  const [ui, setUi] = useState<UiState>("pill");
  const [msgs, setMsgs] = useState<Msg[]>([WELCOME]);
  const [input, setInput] = useState("");
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const editable = useDocumentStore((s) => s.editable);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, ui]);
  useEffect(() => {
    if (ui !== "mini") inputRef.current?.focus();
  }, [ui]);

  if (!editable) return null;

  const send = () => {
    const text = input.trim();
    if (!text) return;
    setInput("");
    const reply = think(text);
    setMsgs((prev) => [
      ...prev,
      { id: nextId++, role: "user", text },
      {
        id: nextId++, role: "assistant", text: reply.text,
        action: reply.action, actionState: reply.action ? "pending" : undefined,
      },
    ]);
    setUi("panel");
  };

  const confirm = (msgId: number) => {
    const msg = msgs.find((m) => m.id === msgId);
    if (!msg?.action) return;
    const { activePageId } = useDocumentStore.getState();
    useDocumentStore.getState().mutate((doc) => msg.action!.apply(doc, activePageId));
    setMsgs((prev) => prev.map((m) => (m.id === msgId ? { ...m, actionState: "applied" } : m)));
  };
  const deny = (msgId: number) => {
    setMsgs((prev) => prev.map((m) => (m.id === msgId ? { ...m, actionState: "denied" } : m)));
  };

  /* ---- mini: the tiny resting pill ---- */
  if (ui === "mini") {
    return (
      <div className="ed-ai-mini">
        <button className="ed-ai-minibtn ed-ai-miniface" onClick={() => setUi("pill")} title="Design assistant" data-testid="assistant-open">
          <SparkIcon />
        </button>
        <span className="ed-ai-minisep" />
        <button className="ed-ai-minibtn" onClick={() => setUi("panel")} title="Open conversation">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M9 3v18" /></svg>
        </button>
      </div>
    );
  }

  const inputBar = (
    <div className="ed-ai-inputpill">
      <span className="ed-ai-inputface"><SparkIcon size={15} /></span>
      <input
        ref={inputRef}
        className="ed-ai-input"
        placeholder="Ask or search anything"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") send(); }}
        data-testid="assistant-input"
      />
      {ui === "pill" && (
        <button className="ed-ai-iconbtn" onClick={() => setUi("mini")} title="Collapse">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      )}
      <span className="ed-ai-inputsep" />
      {ui === "pill" && (
        <button className="ed-ai-iconbtn" onClick={() => setUi("panel")} title="Open conversation" data-testid="assistant-expand">
          <ExpandIcon />
        </button>
      )}
      <button className="ed-ai-send" onClick={send} disabled={!input.trim()} title="Send" data-testid="assistant-send">
        <SendIcon />
      </button>
    </div>
  );

  /* ---- pill: just the input bar ---- */
  if (ui === "pill") {
    return <div className="ed-ai-pillwrap" data-testid="assistant-pill">{inputBar}</div>;
  }

  /* ---- panel: the full conversation ---- */
  return (
    <div className="ed-ai-panel" data-testid="assistant-panel">
      <div className="ed-ai-panelhead">
        <span className="ed-ai-panelface"><SparkIcon size={15} /></span>
        <div className="ed-ai-paneltitle">
          <strong>Design assistant</strong>
          <span>confirms before applying</span>
        </div>
        <button className="ed-ai-iconbtn" onClick={() => setUi("pill")} title="Shrink to bar">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" /></svg>
        </button>
        <button className="ed-ai-iconbtn" onClick={() => setUi("mini")} title="Close" data-testid="assistant-close">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>

      <div className="ed-ai-thread" ref={threadRef}>
        {msgs.map((m) => (
          <div key={m.id} className={`ed-ai-msg ed-ai-msg-${m.role}`}>
            {m.role === "user" ? (
              <div className="ed-ai-userpill">{m.text}</div>
            ) : (
              <>
                <div className="ed-ai-assistanttext">
                  {m.text.split("\n").map((line, i) => (
                    <p key={i}>{renderBold(line)}</p>
                  ))}
                </div>
                {m.action && (
                  <ActionCard msg={m} onConfirm={() => confirm(m.id)} onDeny={() => deny(m.id)} />
                )}
              </>
            )}
          </div>
        ))}
      </div>

      <div className="ed-ai-panelinput">{inputBar}</div>
      <div className="ed-ai-disclaimer">AI can make mistakes. Double-check replies.</div>
    </div>
  );
}

/** tiny markdown-lite: **bold** segments */
function renderBold(line: string) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>,
  );
}
