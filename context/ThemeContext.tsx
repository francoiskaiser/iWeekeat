import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** « auto » suit le reglage du telephone. */
export type ThemeMode = 'auto' | 'light' | 'dark';

const STORAGE_KEY = 'iweekeat.themeMode';

interface ThemeValue {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  isDarkMode: boolean;
}

const ThemeContext = createContext<ThemeValue>({
  mode: 'auto',
  setMode: () => {},
  isDarkMode: false,
});

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('auto');

  // Le choix est garde sur l'appareil, d'une session a l'autre.
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (saved === 'auto' || saved === 'light' || saved === 'dark') setModeState(saved);
      })
      .catch(() => { /* stockage indisponible : on reste en automatique */ });
  }, []);

  const value = useMemo<ThemeValue>(() => ({
    mode,
    setMode: (next) => {
      setModeState(next);
      AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
    },
    isDarkMode: mode === 'dark' || (mode === 'auto' && system === 'dark'),
  }), [mode, system]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => useContext(ThemeContext);
