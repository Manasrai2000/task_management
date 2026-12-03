'use client';

import * as React from 'react';
import { flushSync } from 'react-dom';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type ThemeTransitionOrigin = HTMLElement | { x: number; y: number } | null;

const STORAGE_KEY = 'tm_theme_mode';

interface ThemeContextValue {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setTheme: (mode: ThemeMode, origin?: ThemeTransitionOrigin) => void;
}

interface ViewTransitionLike {
  ready: Promise<void>;
}

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void) => ViewTransitionLike;
};

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

function resolveSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveMode(mode: ThemeMode): ResolvedTheme {
  return mode === 'system' ? resolveSystemTheme() : mode;
}

function applyThemeToDocument(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'dark' ? '#0b1120' : '#0158ff');
  }
}

function getTransitionPoint(origin?: ThemeTransitionOrigin): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 0, y: 0 };
  if (origin && 'getBoundingClientRect' in origin) {
    const rect = origin.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }
  if (origin && 'x' in origin && 'y' in origin) {
    return origin;
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<ThemeMode>('system');
  const [resolvedTheme, setResolvedTheme] = React.useState<ResolvedTheme>('light');
  const resolvedThemeRef = React.useRef<ResolvedTheme>('light');
  const transitionTimerRef = React.useRef<number | null>(null);
  const transitionSeqRef = React.useRef(0);

  React.useEffect(() => {
    let initial: ThemeMode = 'system';
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        initial = saved;
      }
    } catch {
      // Ignore storage read errors
    }

    const resolved = resolveMode(initial);
    resolvedThemeRef.current = resolved;
    setThemeState(initial);
    setResolvedTheme(resolved);
    applyThemeToDocument(resolved);
  }, []);

  React.useEffect(() => {
    if (theme !== 'system' || typeof window === 'undefined') return;

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      const next: ResolvedTheme = media.matches ? 'dark' : 'light';
      resolvedThemeRef.current = next;
      setResolvedTheme(next);
      applyThemeToDocument(next);
    };

    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, [theme]);

  React.useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const setTheme = React.useCallback((mode: ThemeMode, origin?: ThemeTransitionOrigin) => {
    const nextResolved = resolveMode(mode);
    const visualChanged = nextResolved !== resolvedThemeRef.current;

    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Ignore storage write errors
    }

    const commitUpdate = () => {
      resolvedThemeRef.current = nextResolved;
      setThemeState(mode);
      setResolvedTheme(nextResolved);
      applyThemeToDocument(nextResolved);
    };

    if (typeof window === 'undefined' || typeof document === 'undefined') {
      commitUpdate();
      return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || !visualChanged) {
      commitUpdate();
      return;
    }

    const docWithVt = document as DocumentWithViewTransition;
    if (typeof docWithVt.startViewTransition === 'function') {
      const { x, y } = getTransitionPoint(origin);
      const cx = Math.round(x);
      const cy = Math.round(y);
      const endRadius = Math.ceil(
        Math.hypot(
          Math.max(cx, window.innerWidth - cx),
          Math.max(cy, window.innerHeight - cy),
        ),
      );
      const seq = ++transitionSeqRef.current;

      try {
        const transition = docWithVt.startViewTransition(() => {
          flushSync(commitUpdate);
        });
        void transition.ready
          .then(() => {
            if (seq !== transitionSeqRef.current) return;
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${cx}px ${cy}px)`,
                  `circle(${endRadius}px at ${cx}px ${cy}px)`,
                ],
              },
              {
                duration: 1000,
                easing: 'cubic-bezier(0.37, 0, 0.63, 1)',
                pseudoElement: '::view-transition-new(root)',
              },
            );
          })
          .catch(() => {});
        return;
      } catch {
        // Fall through to CSS transition fallback
      }
    }

    const root = document.documentElement;
    root.classList.add('theme-transitioning');
    commitUpdate();
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = window.setTimeout(() => {
      root.classList.remove('theme-transitioning');
      transitionTimerRef.current = null;
    }, 260);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = React.useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
