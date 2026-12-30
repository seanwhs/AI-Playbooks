import { HashRouter, Route, Routes } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { AppShell } from './components/layout/AppShell';
import { ProgressProvider } from './hooks/useProgress';
import { RouteErrorBoundary } from './components/features/ErrorBoundary';

// Route-level code splitting (§2): each page is its own chunk; lesson data
// hydrates lazily inside LessonPage via the per-lesson loader map.
const Home = lazy(() => import('./pages/Home'));
const TrackPage = lazy(() => import('./pages/TrackPage'));
const CoursePage = lazy(() => import('./pages/CoursePage'));
const LessonPage = lazy(() => import('./pages/LessonPage'));
const SourcesPage = lazy(() => import('./pages/SourcesPage'));
const PlaybooksPage = lazy(() => import('./pages/PlaybooksPage'));
const UseCasesPage = lazy(() => import('./pages/UseCasesPage'));
const BasicsPage = lazy(() => import('./pages/BasicsPage'));
const GlossaryPage = lazy(() => import('./pages/GlossaryPage'));
const TriagePage = lazy(() => import('./pages/TriagePage'));
const ModesPage = lazy(() => import('./pages/ModesPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const NotFound = lazy(() => import('./pages/NotFound'));

function PageFallback(): React.JSX.Element {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" aria-busy="true">
      <p className="text-sm text-muted">Loading…</p>
    </div>
  );
}

export default function App(): React.JSX.Element {
  return (
    <ProgressProvider>
      <HashRouter>
        <AppShell>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route
                path="/"
                element={
                  <RouteErrorBoundary>
                    <Home />
                  </RouteErrorBoundary>
                }
              />
              <Route
                path="/tracks/:trackId"
                element={
                  <RouteErrorBoundary>
                    <TrackPage />
                  </RouteErrorBoundary>
                }
              />
              <Route
                path="/courses/:courseId"
                element={
                  <RouteErrorBoundary>
                    <CoursePage />
                  </RouteErrorBoundary>
                }
              />
              <Route
                path="/lessons/:lessonId"
                element={
                  <RouteErrorBoundary>
                    <LessonPage />
                  </RouteErrorBoundary>
                }
              />
              <Route path="/playbooks" element={<RouteErrorBoundary><PlaybooksPage /></RouteErrorBoundary>} />
              <Route path="/playbooks/:id" element={<RouteErrorBoundary><PlaybooksPage /></RouteErrorBoundary>} />
              <Route path="/use-cases" element={<RouteErrorBoundary><UseCasesPage /></RouteErrorBoundary>} />
              <Route path="/basics" element={<RouteErrorBoundary><BasicsPage /></RouteErrorBoundary>} />
              <Route path="/glossary" element={<RouteErrorBoundary><GlossaryPage /></RouteErrorBoundary>} />
              <Route path="/triage" element={<RouteErrorBoundary><TriagePage /></RouteErrorBoundary>} />
              <Route path="/modes" element={<RouteErrorBoundary><ModesPage /></RouteErrorBoundary>} />
              <Route path="/about" element={<RouteErrorBoundary><AboutPage /></RouteErrorBoundary>} />
              <Route
                path="/sources"
                element={
                  <RouteErrorBoundary>
                    <SourcesPage />
                  </RouteErrorBoundary>
                }
              />
              <Route
                path="*"
                element={
                  <RouteErrorBoundary>
                    <NotFound />
                  </RouteErrorBoundary>
                }
              />
            </Routes>
          </Suspense>
        </AppShell>
      </HashRouter>
    </ProgressProvider>
  );
}
