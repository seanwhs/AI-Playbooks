// AppShell — header, skip link, global search palette host, theme toggle,
// toast host, optional-auth banner, and footer.

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Moon, Search, Sun } from 'lucide-react';
import { env, ANONYMOUS_BANNER } from '../../lib/env';
import { readJson, removeItem, STORAGE_KEYS, writeJson } from '../../lib/storage';
import { subscribeToasts } from '../../lib/toast';
import { SearchPalette } from '../features/SearchPalette';

export function AppShell({ children }: { children: ReactNode }): React.JSX.Element {
  const [paletteOpen, setPaletteOpen] = useState<boolean>(false);
  const [dark, setDark] = useState<boolean>(() => document.documentElement.classList.contains('dark'));
  const [toasts, setToasts] = useState<{ id: number; message: string }[]>([]);

  // Cmd/Ctrl+K opens the palette (§4).
  useEffect(() => {
    const handler = (ev: KeyboardEvent): void => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // Toast host (§10 storage failure mode + step clamp notices).
  useEffect(() => {
    let counter = 0;
    const unsub = subscribeToasts((message) => {
      counter += 1;
      const id = counter;
      setToasts((t) => [...t, { id, message }]);
      window.setTimeout(() => {
        setToasts((t) => t.filter((x) => x.id !== id));
      }, 4200);
    });
    return () => {
      unsub();
    };
  }, []);

  const toggleTheme = (): void => {
    const next = document.documentElement.classList.toggle('dark');
    setDark(next);
    if (next) writeJson(STORAGE_KEYS.theme, 'dark');
    else removeItem(STORAGE_KEYS.theme);
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:shadow">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4">
          <Link to="/" className="flex items-center gap-2 font-bold text-ink" aria-label="AI Playbooks home">
            <LogoMark />
            <span>AI Playbooks</span>
          </Link>
          <nav aria-label="Primary" className="ml-2 flex items-center gap-1 text-sm">
            <Link to="/" className="rounded-md px-2.5 py-1.5 text-muted hover:text-ink">
              Catalog
            </Link>
            <Link to="/basics" className="rounded-md px-2.5 py-1.5 text-muted hover:text-ink">
              Basics
            </Link>
            <Link to="/glossary" className="hidden rounded-md px-2.5 py-1.5 text-muted hover:text-ink lg:inline">
              Glossary
            </Link>
            <Link to="/use-cases" className="rounded-md px-2.5 py-1.5 text-muted hover:text-ink">

              Use cases
            </Link>
            <Link to="/playbooks" className="rounded-md px-2.5 py-1.5 text-muted hover:text-ink">
              Playbooks
            </Link>
            <Link to="/modes" className="hidden rounded-md px-2.5 py-1.5 text-muted hover:text-ink md:inline">
              Modes
            </Link>
            <Link to="/triage" className="hidden rounded-md px-2.5 py-1.5 text-muted hover:text-ink lg:inline">
              Triage
            </Link>
            <Link to="/sources" className="rounded-md px-2.5 py-1.5 text-muted hover:text-ink">
              Sources
            </Link>
            <Link to="/about" className="rounded-md px-2.5 py-1.5 text-muted hover:text-ink">
              About
            </Link>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open search (Cmd+K)"
              className="flex items-center gap-2 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs text-muted hover:text-ink"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden rounded border border-line px-1 font-mono text-[10px] sm:inline">⌘K</kbd>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="rounded-md border border-line bg-surface p-2 text-muted hover:text-ink"
            >
              {dark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      {env.authEnabled && (
        <p role="status" className="border-b border-line bg-conflict/10 px-4 py-2 text-center text-xs text-conflict">
          {ANONYMOUS_BANNER}
        </p>
      )}

      <main id="main" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-muted">
          <p>
            AI Playbooks — deterministic, animated-diagram lessons for production AI engineering. MIT licensed.
          </p>
          <p className="font-mono">React 19 · Pure SVG scenes · Zero backend</p>
        </div>
      </footer>

      <SearchPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      <div aria-live="polite" className="pointer-events-none fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2">
        {toasts.map((t) => (
          <p key={t.id} role="status" className="pointer-events-auto rounded-lg border border-line bg-surface px-4 py-2 text-sm text-ink shadow-lg">
            {t.message}
          </p>
        ))}
      </div>
    </div>
  );
}

function LogoMark(): React.JSX.Element {
  return (
    <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--c-surface)" stroke="var(--c-line)" />
      <path d="M9 10L22 15L11 23" fill="none" stroke="var(--c-muted)" strokeWidth="1.5" />
      <circle cx="9" cy="10" r="3" fill="var(--c-active)" />
      <circle cx="22" cy="15" r="3" fill="var(--c-ok)" />
      <circle cx="11" cy="23" r="3" fill="var(--c-conflict)" />
    </svg>
  );
}

// Re-exported so tests can seed theme state through the same helpers.
export { readJson as _readThemeJson };
