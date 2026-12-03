'use client';

import * as React from 'react';
import {
  applyTokensToDocument,
  DEFAULT_DESIGN_TOKENS,
  DENSITY_PRESETS,
  DESIGN_TOKEN_DEFINITIONS,
  DesignTokens,
} from '@/config/design-system';
import { useTheme } from '@/providers/theme-provider';

const STORAGE_KEY = 'tm_design_system_tokens_v5';

interface DesignSystemContextValue {
  tokens: DesignTokens;
  updateToken: <K extends keyof DesignTokens>(key: K, value: DesignTokens[K]) => void;
  applyPreset: (presetName: keyof typeof DENSITY_PRESETS) => void;
  resetTokens: () => void;
  exportCssVariables: () => string;
}

const DesignSystemContext = React.createContext<DesignSystemContextValue | null>(null);

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

export function DesignSystemProvider({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  const [tokens, setTokens] = React.useState<DesignTokens>(DEFAULT_DESIGN_TOKENS);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<DesignTokens>;
        const merged = { ...DEFAULT_DESIGN_TOKENS, ...parsed };
        setTokens(merged);
        return;
      }
    } catch {
      // Ignore invalid localStorage payload
    }
  }, []);

  useIsomorphicLayoutEffect(() => {
    applyTokensToDocument(tokens, resolvedTheme);
  }, [tokens, resolvedTheme]);

  const persistAndApply = React.useCallback(
    (next: DesignTokens) => {
      setTokens(next);
      applyTokensToDocument(next, resolvedTheme);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
    },
    [resolvedTheme],
  );

  const updateToken = React.useCallback(
    <K extends keyof DesignTokens>(key: K, value: DesignTokens[K]) => {
      setTokens((prev) => {
        const next = { ...prev, [key]: value };
        applyTokensToDocument(next, resolvedTheme);
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
    },
    [resolvedTheme],
  );

  const applyPreset = React.useCallback(
    (presetName: keyof typeof DENSITY_PRESETS) => {
      const preset = DENSITY_PRESETS[presetName];
      if (!preset) return;
      persistAndApply({ ...tokens, ...preset });
    },
    [persistAndApply, tokens],
  );

  const resetTokens = React.useCallback(() => {
    setTokens(DEFAULT_DESIGN_TOKENS);
    applyTokensToDocument(DEFAULT_DESIGN_TOKENS, resolvedTheme);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, [resolvedTheme]);

  const exportCssVariables = React.useCallback(() => {
    const lines = DESIGN_TOKEN_DEFINITIONS.map(
      (def) => `  ${def.cssVar}: ${tokens[def.key]};`,
    );
    return `:root {\n${lines.join('\n')}\n}`;
  }, [tokens]);

  return (
    <DesignSystemContext.Provider
      value={{
        tokens,
        updateToken,
        applyPreset,
        resetTokens,
        exportCssVariables,
      }}
    >
      {children}
    </DesignSystemContext.Provider>
  );
}

export function useDesignSystem() {
  const ctx = React.useContext(DesignSystemContext);
  if (!ctx) {
    throw new Error('useDesignSystem must be used within DesignSystemProvider');
  }
  return ctx;
}
