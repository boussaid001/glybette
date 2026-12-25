import { useEffect, useRef, useState } from "react";

export type CollabShareApi = {
  listCollaborators: () => Promise<{ userId: string; role: "viewer" | "editor"; email: string; name: string; avatarUrl?: string }[]>;
  removeCollaborator: (userId: string) => Promise<void>;
  createInvite: (role: "viewer" | "editor", email: string) => Promise<{ token: string }>;
};

/**
 * Share dialog — invite people by email or link with roles, manage
 * collaborators, plus the public view link. APIs are injected so the
 * module stays composition-root-free.
 */
export function ShareDialog({
  shareToken,
  onToggle,
  onClose,
  collabApi,
}: {
  shareToken: string | null;
  onToggle: (enable: boolean) => Promise<string>;
  onClose: () => void;
  collabApi?: CollabShareApi | undefined;
}) {
  const [token, setToken] = useState(shareToken);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number>(0);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"viewer" | "editor">("editor");
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteMsg, setInviteMsg] = useState("");
  const [collaborators, setCollaborators] = useState<
    { userId: string; role: "viewer" | "editor"; email: string; name: string; avatarUrl?: string }[]
  >([]);
  const [inviteLinks, setInviteLinks] = useState<{ role: "viewer" | "editor"; url: string }[]>([]);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  useEffect(() => {
    if (!collabApi) return;
    void collabApi.listCollaborators().then(setCollaborators).catch(() => {});
  }, [collabApi]);

  const invite = async () => {
    if (!collabApi || inviteBusy) return;
    setInviteBusy(true);
    setInviteMsg("");
    try {
      const email = inviteEmail.trim();
      const result = await collabApi.createInvite(inviteRole, email);
      const url = `${window.location.origin}/join/${result.token}`;
      if (email) {
        setInviteMsg(`Invited ${email} — they'll see it in "Shared with me"`);
      } else {
        setInviteLinks((links) => [...links, { role: inviteRole, url }]);
      }
      setInviteEmail("");
      const list = await collabApi.listCollaborators().catch(() => null);
      if (list) setCollaborators(list);
    } catch {
      setInviteMsg("Invite failed — try again");
    } finally {
      setInviteBusy(false);
    }
  };

  const removeCollab = async (userId: string) => {
    if (!collabApi) return;
    setCollaborators((list) => list.filter((c) => c.userId !== userId));
    await collabApi.removeCollaborator(userId).catch(() => {});
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked — field stays selectable */
    }
  };

  const url = token ? `${window.location.origin}/shared/${token}` : "";

  const toggle = async (enable: boolean) => {
    setBusy(true);
    try {
      const next = await onToggle(enable);
      setToken(next || null);
    } finally {
      setBusy(false);
    }
  };

  const copy = () => void copyText(url);

  return (
    <div className="ed-modal-veil" onClick={onClose} role="presentation">
      <div className="ed-share" role="dialog" aria-label="Share this design" onClick={(e) => e.stopPropagation()}>
        <div className="ed-share-head">
          <h2>Share this design</h2>
          <button type="button" className="ed-iconbtn" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 12 12" width="12" height="12"><path d="m2 2 8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </div>

        {collabApi && collaborators.length > 0 && (
          <div className="ed-share-people" aria-label="People with access">
            {collaborators.slice(0, 6).map((c) =>
              c.avatarUrl ? (
                <img key={c.userId} className="ed-share-person" src={c.avatarUrl} alt={c.name || c.email} title={`${c.name || c.email} — ${c.role}`} referrerPolicy="no-referrer" />
              ) : (
                <span
                  key={c.userId}
                  className="ed-share-person ed-share-person-initial"
                  style={{ background: stringToColor(c.email || c.name) }}
                  title={`${c.name || c.email} — ${c.role}`}
                >
                  {(c.name || c.email).slice(0, 1).toUpperCase()}
                </span>
              ),
            )}
            {collaborators.length > 6 && <span className="ed-share-person ed-share-person-more">+{collaborators.length - 6}</span>}
          </div>
        )}
        {collabApi && (
          <>
            <div className="ed-share-divider">People with access</div>
            <div className="ed-share-invite-row">
              <input
                type="email"
                placeholder="Email — or leave empty for a link"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void invite();
                }}
                aria-label="Invite email"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as "viewer" | "editor")}
                aria-label="Invite role"
              >
                <option value="editor">Can edit</option>
                <option value="viewer">Can view</option>
              </select>
              <button type="button" className="ed-share-invite-btn" onClick={() => void invite()} disabled={inviteBusy}>
                Invite
              </button>
            </div>
            {inviteMsg && <div className="ed-share-msg">{inviteMsg}</div>}
            {inviteLinks.length > 0 && (
              <div className="ed-share-invite-links">
                {inviteLinks.map((link) => (
                  <div key={link.url} className="ed-share-invite-link">
                    <span>{link.role === "editor" ? "Edit" : "View"} link created</span>
                    <button type="button" onClick={() => void copyText(link.url)}>
                      {copied ? "Copied ✓" : "Copy link"}
                    </button>
                  </div>
                ))}
              </div>
            )}
            {collaborators.length > 0 && (
              <div className="ed-share-collab-list">
                {collaborators.map((collab) => (
                  <div key={collab.userId} className="ed-share-collab">
                    {collab.avatarUrl ? (
                      <img className="ed-share-collab-avatar" src={collab.avatarUrl} alt="" referrerPolicy="no-referrer" />
                    ) : (
                      <span
                        className="ed-share-collab-avatar"
                        style={{ background: stringToColor(collab.email || collab.name) }}
                      >
                        {(collab.name || collab.email).slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="ed-share-collab-info">
                      <div className="ed-share-collab-name">{collab.name || collab.email}</div>
                      <div className="ed-share-collab-email">{collab.email}</div>
                    </div>
                    <select value={collab.role} disabled aria-label="Role">
                      <option value="editor">Can edit</option>
                      <option value="viewer">Can view</option>
                    </select>
                    <button
                      type="button"
                      className="ed-share-collab-remove"
                      onClick={() => void removeCollab(collab.userId)}
                      aria-label={`Remove ${collab.name || collab.email}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        <div className="ed-share-divider">Public link</div>
        <div className="ed-share-row">
          <div className="ed-share-rowtext">
            <strong>Public view link</strong>
            <span>Anyone with the link can view — no account needed</span>
          </div>
          <button
            type="button"
            className={`ed-switch${token ? " ed-switch-on" : ""}`}
            onClick={() => void toggle(!token)}
            disabled={busy}
            role="switch"
            aria-checked={!!token}
            aria-label="Enable public link"
          >
            <span className="ed-switch-knob" />
          </button>
        </div>

        {token && (
          <div className="ed-share-linkrow">
            <input className="ed-share-url" readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Share link" />
            <button type="button" className="ed-btn ed-btn-primary" onClick={() => void copy()}>
              {copied ? "Copied ✓" : "Copy link"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function stringToColor(input: string): string {
  const palette = ["#8b5cf6", "#06b6d4", "#f59e0b", "#10b981", "#ef4444", "#ec4899", "#3b82f6"];
  let hash = 0;
  for (let i = 0; i < input.length; i++) hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length]!;
}
