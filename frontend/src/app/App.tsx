import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { LandingPage } from "@modules/landing";

const EditorPage = lazy(() => import("./EditorPage"));
const ProductPreview = lazy(() => import("./ProductPreview"));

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

export default function App() {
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
        <Route
          path="/editor"
          element={
            <Suspense fallback={null}>
              <EditorPage />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
