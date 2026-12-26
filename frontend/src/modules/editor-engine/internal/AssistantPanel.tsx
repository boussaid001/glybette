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

let nextId = 1;
const WELCOME: Msg = {
  id: 0,
  role: "assistant",
  text: "I'm your design assistant. Tell me what to build — \"make it dark\", \"add a title slide\", \"background navy\" — and I'll draft it for your confirmation.",
};

function SparkIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
    </svg>
  );
}

/**
 * The design assistant — a floating spark pill that expands into a chat
 * shelf. Actions never apply silently: every mutation renders as a card
 * with Confirm / Deny, the agent-grade pattern, and runs through the same
 * store choke point as human edits (so roles and modes still govern it).
 */
export function AssistantPanel() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([WELCOME]);
  const [input, setInput] = useState("");
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mutate = useDocumentStore((s) => s.mutate);
  const editable = useDocumentStore((s) => s.editable);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, open]);
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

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
  };

  const confirm = (msgId: number) => {
    const msg = msgs.find((m) => m.id === msgId);
    if (!msg?.action) return;
    const { activePageId } = useDocumentStore.getState();
    mutate((doc) => msg.action!.apply(doc, activePageId));
    setMsgs((prev) => prev.map((m) => (m.id === msgId ? { ...m, actionState: "applied" } : m)));
  };
  const deny = (msgId: number) => {
    setMsgs((prev) => prev.map((m) => (m.id === msgId ? { ...m, actionState: "denied" } : m)));
  };

  if (!editable) return null;
  if (!open) {
    return (
      <button
        className="ed-assist-fab"
        onClick={() => setOpen(true)}
        title="Design assistant"
        data-testid="assistant-open"
      >
        <SparkIcon />
        <span>Assistant</span>
      </button>
    );
  }

  return (
    <div className="ed-assist" data-testid="assistant-panel">
      <div className="ed-assist-head">
        <span className="ed-assist-headicon"><SparkIcon /></span>
        <div className="ed-assist-headtext">
          <strong>Design assistant</strong>
          <span>confirms before applying</span>
        </div>
        <button className="ed-iconbtn" title="Close" onClick={() => setOpen(false)} data-testid="assistant-close">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>

      <div className="ed-assist-thread" ref={threadRef}>
        {msgs.map((m) => (
          <div key={m.id} className={`ed-assist-msg ed-assist-msg-${m.role}`}>
            <div className="ed-assist-bubble">
              {m.text.split("\n").map((line, i) => (
                <p key={i}>{renderBold(line)}</p>
              ))}
            </div>
            {m.action && m.actionState === "pending" && (
              <div className="ed-assist-card" data-testid="assistant-action">
                <div className="ed-assist-cardlabel">Proposed change</div>
                <div className="ed-assist-cardtitle">{m.action.label}</div>
                {m.action.detail && <div className="ed-assist-carddetail">{m.action.detail}</div>}
                <div className="ed-assist-cardrow">
                  <button className="ed-assist-deny" onClick={() => deny(m.id)} data-testid="assistant-deny">Deny</button>
                  <button className="ed-assist-confirm" onClick={() => confirm(m.id)} data-testid="assistant-confirm">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                    Confirm
                  </button>
                </div>
              </div>
            )}
            {m.action && m.actionState === "applied" && (
              <div className="ed-assist-status ed-assist-status-ok">Applied — undo with Ctrl+Z anytime</div>
            )}
            {m.action && m.actionState === "denied" && (
              <div className="ed-assist-status">Dismissed</div>
            )}
          </div>
        ))}
      </div>

      <div className="ed-assist-inputrow">
        <input
          ref={inputRef}
          className="ed-assist-input"
          placeholder="Ask me to design…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") send(); }}
          data-testid="assistant-input"
        />
        <button className="ed-assist-send" onClick={send} disabled={!input.trim()} title="Send" data-testid="assistant-send">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
        </button>
      </div>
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
