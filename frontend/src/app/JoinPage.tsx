import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { acceptInvite, meOrRefresh } from "./api";
import "@modules/editor-engine/internal/editor.css";

type JoinState = "checking" | "joining" | "error";

/**
 * Invite acceptance — `/join/:token`. Requires an account: the token only
 * converts into access for a signed-in user, which keeps collaborator
 * identity real on cursors and comments.
 */
export default function JoinPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [state, setState] = useState<JoinState>("checking");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await meOrRefresh();
      } catch {
        navigate(`/signin?next=/join/${token ?? ""}`, { replace: true });
        return;
      }
      if (!token) {
        setState("error");
        setMessage("This invite link is incomplete.");
        return;
      }
      setState("joining");
      try {
        const result = await acceptInvite(token);
        if (!alive) return;
        navigate(`/editor/${result.document.id}`, { replace: true });
      } catch {
        if (!alive) return;
        setState("error");
        setMessage("This invite link is invalid or has expired.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [token, navigate]);

  return (
    <div className="ed-boot" role="status">
      {state === "error" ? (
        <div className="ed-boot-error">
          <p>{message}</p>
          <Link to="/dashboard">Back to dashboard</Link>
        </div>
      ) : (
        <>
          <img src="/brand/glybette-app-icon.png" alt="" width="46" height="46" />
          <span className="ed-boot-ring" aria-hidden="true" />
          <p>Joining the design…</p>
        </>
      )}
    </div>
  );
}
