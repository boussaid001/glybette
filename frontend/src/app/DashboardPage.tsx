import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { logout, meOrRefresh, refresh, type SessionUser } from "./api";
import "./dashboard.css";

// Protected post-auth landing. The session lives in HttpOnly cookies; this
// page only ever sees the resolved profile. Intentionally empty canvas —
// the workspace itself lands later.
export default function DashboardPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let alive = true;
    meOrRefresh()
      .then((u) => alive && setUser(u))
      .catch(() => navigate("/signin", { replace: true }))
      .finally(() => alive && setChecked(true));
    return () => {
      alive = false;
    };
  }, [navigate]);

  // Rotate the pair in the background so the session survives the short
  // access-cookie TTL while the tab stays open.
  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(() => {
      refresh().catch(() => {});
    }, 10 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [user]);

  useEffect(() => {
    document.title = "Glybette · Dashboard";
  }, []);

  if (!checked) {
    return <div className="ap-root ap-loading" aria-label="Checking session" />;
  }
  if (!user) return null;

  const signOut = async () => {
    await logout().catch(() => {});
    navigate("/signin", { replace: true });
  };

  return (
    <div className="ap-root">
      <header className="ap-bar">
        <a className="ap-brand" href="/">
          <img src="/brand/glybette-symbol.png" alt="" width={22} height={22} />
          Glybette
        </a>
        <div className="ap-user">
          {user.role === "admin" && <span className="ap-role">admin</span>}
          <span className="ap-mail">{user.email || "signed in"}</span>
          <button type="button" className="ap-signout" onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>
      <main className="ap-canvas">
        <div className="ap-empty">
          <p className="ap-empty-kicker">dashboard</p>
          <h1 className="ap-empty-title">A blank canvas.</h1>
          <p className="ap-empty-sub">
            You are in. The workspace docks here soon.
          </p>
        </div>
      </main>
    </div>
  );
}
