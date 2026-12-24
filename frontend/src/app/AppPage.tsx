import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  clearSession,
  loadSession,
  me,
  saveSession,
  type Session,
} from "./api";
import "./app-page.css";

// Post-auth landing. Intentionally minimal — the workspace itself lands later.
// OAuth callbacks arrive here as /app#token=...&role=...
export default function AppPage() {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(loadSession);

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const token = fragment.get("token");
    if (!token) return;
    window.location.hash = "";
    // Hydrate the real profile — the fragment only carries token + role.
    me(token)
      .then((user) => {
        const next = { token, user };
        saveSession(next);
        setSession(next);
      })
      .catch(() => {
        clearSession();
        navigate("/signin", { replace: true });
      });
  }, [navigate]);

  useEffect(() => {
    if (!session) navigate("/signin", { replace: true });
  }, [session, navigate]);

  useEffect(() => {
    document.title = "Glybette · Workspace";
  }, []);

  if (!session) return null;

  const signOut = () => {
    clearSession();
    navigate("/", { replace: true });
  };

  return (
    <div className="ap-root">
      <header className="ap-bar">
        <a className="ap-brand" href="/">
          <img src="/brand/glybette-symbol.png" alt="" width={22} height={22} />
          Glybette
        </a>
        <div className="ap-user">
          {session.user.role === "admin" && (
            <span className="ap-role">admin</span>
          )}
          <span className="ap-mail">{session.user.email || "signed in"}</span>
          <button type="button" className="ap-signout" onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>
      <main className="ap-canvas">
        <div className="ap-empty">
          <p className="ap-empty-kicker">workspace</p>
          <h1 className="ap-empty-title">A blank canvas.</h1>
          <p className="ap-empty-sub">
            You are in. The editor docks here soon.
          </p>
        </div>
      </main>
    </div>
  );
}
