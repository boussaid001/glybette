import { useEffect, useRef, useState } from "react";
import { useDocumentStore } from "./documentStore";
import { think, type AssistantAction } from "./assistant";

type Msg = {
  id: number;
  role: "user" | "assistant";
  text: string;
  action?: AssistantAction | undefined;
  actionState?: "pending" | "applied" | "denied" | undefined;
};

type UiState = "mini" | "panel";

let nextId = 1;

const SUGGESTIONS = [
  { label: "Make it dark", prompt: "make it dark" },
  { label: "Add a title slide", prompt: "add a title slide" },
  { label: "Background navy", prompt: "background navy" },
  { label: "Fade transitions", prompt: "fade transitions everywhere" },
];

function SparkIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.5l2.1 6.4a2.5 2.5 0 0 0 1.6 1.6l6.4 2.1-6.4 2.1a2.5 2.5 0 0 0-1.6 1.6L12 22.7l-2.1-6.4a2.5 2.5 0 0 0-1.6-1.6L1.9 12.6l6.4-2.1a2.5 2.5 0 0 0 1.6-1.6L12 2.5z" />
    </svg>
  );
}

function Orb({ size = 30 }: { size?: number }) {
  return (
    <span className="ed-ai-orb" style={{ width: size, height: size }}>
      <SparkIcon size={size * 0.5} />
    </span>
  );
}

function SendIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  );
}

function TypingDots() {
  return (
    <div className="ed-ai-typing" aria-label="Assistant is thinking">
      <span /><span /><span />
    </div>
  );
}

function ActionCard({ msg, onConfirm, onDeny }: { msg: Msg; onConfirm: () => void; onDeny: () => void }) {
  const [open, setOpen] = useState(false);
  if (msg.actionState === "applied") {
    return (
      <div className="ed-ai-status ed-ai-status-ok">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
        Applied — undo with Ctrl+Z anytime
      </div>
    );
  }
  if (msg.actionState === "denied") {
    return <div className="ed-ai-status">Dismissed</div>;
  }
  return (
    <div className="ed-ai-card" data-testid="assistant-action">
      <div className="ed-ai-cardtop">
        <span className="ed-ai-cardicon"><SparkIcon size={11} /></span>
        <span className="ed-ai-cardhead">Proposed change</span>
      </div>
      <div className="ed-ai-cardtitle">{msg.action!.label}</div>
      {msg.action!.detail && (
        <>
          <button className="ed-ai-cardexp" onClick={() => setOpen(!open)}>
            <span>What will happen</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform .18s" }}>
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {open && <div className="ed-ai-carddetail">{msg.action!.detail}</div>}
        </>
      )}
      <div className="ed-ai-cardrow">
        <button className="ed-ai-deny" onClick={onDeny} data-testid="assistant-deny">Deny</button>
        <button className="ed-ai-confirm" onClick={onConfirm} data-testid="assistant-confirm">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
          Confirm
        </button>
      </div>
    </div>
  );
}

/**
 * The design assistant. Resting as a quiet orb bottom-right — off the
 * canvas, never over content — expanding into the conversation surface.
 * The empty state teaches through tappable suggestion chips rather than
 * a wall of text; replies arrive behind a typing beat so the system
 * feels considered rather than mechanical. Mutations never apply
 * silently: every one is a confirmable card flowing through the store's
 * editable choke point, so roles and modes govern the assistant too.
 */
export function AssistantPanel() {
  const [ui, setUi] = useState<UiState>("mini");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const editable = useDocumentStore((s) => s.editable);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, typing, ui]);
  useEffect(() => {
    if (ui === "panel") inputRef.current?.focus();
  }, [ui]);

  if (!editable) return null;

  const send = (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || typing) return;
    setInput("");
    setMsgs((prev) => [...prev, { id: nextId++, role: "user", text }]);
    setTyping(true);
    // the thinking beat — long enough to feel considered, short enough to stay snappy
    window.setTimeout(() => {
      const reply = think(text);
      setMsgs((prev) => [
        ...prev,
        {
          id: nextId++, role: "assistant", text: reply.text,
          action: reply.action, actionState: reply.action ? "pending" : undefined,
        },
      ]);
      setTyping(false);
    }, 520);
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

  /* ---- resting: the quiet orb, bottom-right, off the canvas ---- */
  if (ui === "mini") {
    return (
      <button className="ed-ai-fab" onClick={() => setUi("panel")} title="Design assistant" data-testid="assistant-open">
        <Orb size={38} />
      </button>
    );
  }

  const empty = msgs.length === 0;

  return (
    <div className="ed-ai-panel" data-testid="assistant-panel">
      <div className="ed-ai-panelhead">
        <Orb size={32} />
        <div className="ed-ai-paneltitle">
          <strong>Design assistant</strong>
          <span>{typing ? "thinking…" : "confirms before applying"}</span>
        </div>
        <button className="ed-ai-iconbtn" onClick={() => setUi("mini")} title="Close" data-testid="assistant-close">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>

      <div className="ed-ai-thread" ref={threadRef}>
        {empty && (
          <div className="ed-ai-hero">
            <p className="ed-ai-herotext">
              Tell me what to build and I'll draft it for your confirmation.
            </p>
            <div className="ed-ai-chips">
              {SUGGESTIONS.map((s) => (
                <button key={s.prompt} className="ed-ai-chip" onClick={() => send(s.prompt)}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}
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
        {typing && <TypingDots />}
      </div>

      <div className="ed-ai-panelinput">
        <div className="ed-ai-inputpill">
          <input
            ref={inputRef}
            className="ed-ai-input"
            placeholder="Ask or search anything"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") send(); }}
            data-testid="assistant-input"
          />
          <button className="ed-ai-send" onClick={() => send()} disabled={!input.trim() || typing} title="Send" data-testid="assistant-send">
            <SendIcon />
          </button>
        </div>
      </div>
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
