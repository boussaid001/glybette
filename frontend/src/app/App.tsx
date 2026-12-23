import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { LandingPage } from '@modules/landing'

const EditorPage = lazy(() => import('./EditorPage'))

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route
          path="/editor"
          element={
            <Suspense fallback={null}>
              <EditorPage />
            </Suspense>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}
