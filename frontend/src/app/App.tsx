import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import { LandingPage } from "@modules/landing";
import AuthPage from "./AuthPage";
import DashboardPage from "./DashboardPage";
import PricingPage from "./PricingPage";
import StaticPage from "./StaticPage";
import { warmSession } from "./api";
import NotFound from "./NotFound";

const ProductPreview = lazy(() => import("./ProductPreview"));
const EditorPage = lazy(() => import("./EditorPage"));
const SharedViewPage = lazy(() => import("./SharedViewPage"));
const JoinPage = lazy(() => import("./JoinPage"));

function EditorRedirect() {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={`/design/${id}`} replace />;
}

function PreviewFallback() {
  return (
    <div
      className="lp-app lp-app-loading"
      aria-label="Loading Glybette editor preview"
    >
      <span>Preparing the canvas…</span>
    </div>
  );
}

/** Keeps the session pair warm — the access cookie dies hourly, so rotating
    it on a timer and on window focus means API calls almost never hit an
    expired token in the first place. Cheap insurance behind the 401-retry. */
function useSessionWarmth() {
  useEffect(() => {
    const id = window.setInterval(() => void warmSession(), 10 * 60 * 1000);
    const onFocus = () => void warmSession();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, []);
}

export default function App() {
  useSessionWarmth();
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <LandingPage
              productPreview={
                <Suspense fallback={<PreviewFallback />}>
                  <ProductPreview />
                </Suspense>
              }
            />
          }
        />
        <Route path="/signin" element={<AuthPage mode="signin" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route
          path="/design/:id"
          element={
            <Suspense fallback={<div className="ed-boot" role="status"><span className="ed-boot-ring" /></div>}>
              <EditorPage />
            </Suspense>
          }
        />
        <Route
          path="/shared/:token"
          element={
            <Suspense fallback={<div className="ed-boot" role="status"><span className="ed-boot-ring" /></div>}>
              <SharedViewPage />
            </Suspense>
          }
        />
        <Route
          path="/join/:token"
          element={
            <Suspense fallback={<div className="ed-boot" role="status"><span className="ed-boot-ring" /></div>}>
              <JoinPage />
            </Suspense>
          }
        />
        <Route path="/app" element={<Navigate to="/dashboard" replace />} />
        <Route path="/editor/:id" element={<EditorRedirect />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/changelog" element={<StaticPage page="changelog" />} />
        <Route path="/docs" element={<StaticPage page="docs" />} />
        <Route path="/terms" element={<StaticPage page="terms" />} />
        <Route path="/privacy" element={<StaticPage page="privacy" />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
