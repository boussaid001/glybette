import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { EditorWorkspace, useDocumentStore } from "@modules/editor-engine";
import { parsePayload } from "@core/document";
import { getDocument, meOrRefresh, updateDocument } from "./api";
import "@modules/editor-engine/internal/editor.css";

type LoadState = "checking" | "loading" | "ready" | "error";

/**
 * Composition root for the editor: guards the session, loads the document,
 * injects persistence. All editing logic lives in the editor-engine module.
 */
export default function EditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [state, setState] = useState<LoadState>("checking");

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await meOrRefresh();
      } catch {
        navigate("/signin", { replace: true });
        return;
      }
      if (!id) {
        setState("error");
        return;
      }
      setState("loading");
      try {
        const record = await getDocument(id);
        if (!alive) return;
        const doc = parsePayload(record.id, record.title, record.data, record.width, record.height);
        useDocumentStore.getState().load(doc);
        setState("ready");
      } catch {
        if (alive) setState("error");
      }
    })();
    return () => {
      alive = false;
      useDocumentStore.getState().unload();
    };
  }, [id, navigate]);

  const persist = useCallback(
    async (title: string, data: string) => {
      if (!id) return;
      await updateDocument(id, { title, data });
    },
    [id],
  );

  if (state !== "ready") {
    return (
      <div className="ed-boot" role="status">
        {state === "error" ? (
          <div className="ed-boot-error">
            <p>This design could not be opened.</p>
            <button type="button" onClick={() => navigate("/dashboard")}>
              Back to dashboard
            </button>
          </div>
        ) : (
          <>
            <img src="/brand/glybette-app-icon.png" alt="" width="46" height="46" />
            <span className="ed-boot-ring" aria-hidden="true" />
            <p>Opening your canvas…</p>
          </>
        )}
      </div>
    );
  }

  return <EditorWorkspace persist={persist} onExit={() => navigate("/dashboard")} />;
}
