import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { EditorWorkspace, useDocumentStore } from "@modules/editor-engine";
import { parsePayload } from "@core/document";
import { addComment, createDocument, createInvite, listCollaborators, removeCollaborator, deleteComment, deleteDocument, deleteUpload, getBrandKit, getDocument, listComments, listDocuments, listUploads, listVersions, meOrRefresh, milestoneVersion, putBrandKit, resolveComment, restoreVersion, shareDocument, updateDocument, uploadFile } from "./api";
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
  const [shareToken, setShareToken] = useState<string | null>(null);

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
        setShareToken(record.shareToken || null);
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

  const toggleShare = async (enable: boolean) => {
    if (!id) return "";
    const token = await shareDocument(id, enable);
    setShareToken(token || null);
    return token;
  };

  const removeDocument = async () => {
    if (!id) return;
    if (!window.confirm("Move this design to trash? This cannot be undone.")) return;
    await deleteDocument(id);
    navigate("/dashboard");
  };

  const duplicateDocument = async () => {
    const state = useDocumentStore.getState();
    if (!id || !state.doc) return;
    const copy = await createDocument({
      title: `${state.doc.title} (copy)`,
      type: "presentation",
      width: state.doc.width,
      height: state.doc.height,
      data: JSON.stringify({ pages: state.doc.pages }),
    });
    // the effect re-runs on id change and loads the copy fresh
    navigate(`/editor/${copy.id}`);
  };

  const uploadsApi = {
    list: listUploads,
    upload: uploadFile,
    remove: deleteUpload,
  };

  const brandApi = { getBrandKit, putBrandKit };
  const projectsApi = { listDocuments, getDocument };
  const commentsApi = { list: listComments, add: addComment, resolve: resolveComment, remove: deleteComment };
  const versionsApi = { list: listVersions, milestone: milestoneVersion, restore: restoreVersion };
  const collabShareApi = id
    ? {
        listCollaborators: () => listCollaborators(id),
        removeCollaborator: (userId: string) => removeCollaborator(id, userId),
        createInvite: (role: "viewer" | "editor", email: string) => createInvite(id, role, email),
      }
    : undefined;

  return (
    <EditorWorkspace
      persist={persist}
      onExit={() => navigate("/dashboard")}
      onToggleShare={toggleShare}
      onDelete={() => void removeDocument()}
      onDuplicate={() => void duplicateDocument()}
      initialShareToken={shareToken}
      uploadsApi={uploadsApi}
      brandApi={brandApi}
      projectsApi={projectsApi}
      currentDocumentId={id ?? null}
      commentsApi={commentsApi}
      versionsApi={versionsApi}
      collabShareApi={collabShareApi}
    />
  );
}
