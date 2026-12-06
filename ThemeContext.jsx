import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'isle-appearance';

const THEME_OPTIONS = [
  {
    id: 'default',
    label: 'Default',
    description: 'The current Isle look with a polished ocean-blue feel.',
  },
  {
    id: 'national',
    label: 'National Colors',
    description: 'A bright white canvas with bold national-color accents.',
  },
  {
    id: 'gamified',
    label: 'Gamification',
    description: 'Playful visuals, animated gradients, and more energy.',
  },
  {
    id: 'classy',
    label: 'Classy',
    description: 'Elegant serif typography and a refined premium finish.',
  },
  {
    id: 'smoky',
    label: 'Smoky Black',
    description: 'A smoky black atmosphere with white text and restrained contrast.',
  },
  {
    id: 'mono',
    label: 'Pure Mono',
    description: 'Pure white and pure black for a crisp monochrome interface.',
  },
];

const MODE_OPTIONS = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

const DEFAULT_APPEARANCE = {
  theme: 'default',
  mode: 'light',
};

const ThemeContext = createContext({
  appearance: DEFAULT_APPEARANCE,
  setTheme: () => {},
  setMode: () => {},
  updateAppearance: () => {},
  themeOptions: THEME_OPTIONS,
  modeOptions: MODE_OPTIONS,
});

const sanitizeAppearance = (value) => {
  const themeIds = new Set(THEME_OPTIONS.map((option) => option.id));
  const modeIds = new Set(MODE_OPTIONS.map((option) => option.id));

  return {
    theme: themeIds.has(value?.theme) ? value.theme : DEFAULT_APPEARANCE.theme,
    mode: modeIds.has(value?.mode) ? value.mode : DEFAULT_APPEARANCE.mode,
  };
};

export function ThemeProvider({ children }) {
  const [appearance, setAppearance] = useState(() => {
    try {
      const storedValue = localStorage.getItem(STORAGE_KEY);
      return storedValue ? sanitizeAppearance(JSON.parse(storedValue)) : DEFAULT_APPEARANCE;
    } catch {
      return DEFAULT_APPEARANCE;
    }
  });

  useEffect(() => {
    const nextAppearance = sanitizeAppearance(appearance);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextAppearance));
    } catch {
      // Ignore localStorage write failures and continue with in-memory state.
    }

    document.documentElement.dataset.theme = nextAppearance.theme;
    document.documentElement.dataset.mode = nextAppearance.mode;
    document.body.dataset.theme = nextAppearance.theme;
    document.body.dataset.mode = nextAppearance.mode;
  }, [appearance]);

  const value = useMemo(
    () => ({
      appearance,
      setTheme: (theme) => setAppearance((current) => sanitizeAppearance({ ...current, theme })),
      setMode: (mode) => setAppearance((current) => sanitizeAppearance({ ...current, mode })),
      updateAppearance: (nextAppearance) => setAppearance((current) => sanitizeAppearance({ ...current, ...nextAppearance })),
      themeOptions: THEME_OPTIONS,
      modeOptions: MODE_OPTIONS,
    }),
    [appearance]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

export { DEFAULT_APPEARANCE, MODE_OPTIONS, THEME_OPTIONS };
