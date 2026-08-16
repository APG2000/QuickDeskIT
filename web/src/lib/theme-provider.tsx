import { createContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import useAuthStore from '@/Store/auth.store';
import { USER_ROLES } from '@/consts/userRolesConsts';
type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  isDarkMode: boolean;
}

export const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

interface ThemeProviderProps {
  children: ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
}

export function ThemeProvider({
  children,
  defaultTheme = 'light',
  storageKey = 'theme',
}: ThemeProviderProps) {
  const { user } = useAuthStore();
  
  const [theme, setThemeState] = useState<Theme>(() => {
    // Tenta pegar do localStorage
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(storageKey) as Theme | null;
      if (stored === 'dark' || stored === 'light') {
        return stored;
      }
      
      // Verifica preferência do sistema
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    }
    return defaultTheme;
  });

  useEffect(() => {
    const root = window.document.documentElement;
    
    // Dark mode só disponível para USER_ROLES.USER
    const themeToApply = user?.role !== USER_ROLES.USER ? 'light' : theme;
    
    // Remove ambas as classes primeiro
    root.classList.remove('light', 'dark');
    
    // Adiciona a classe do tema atual
    root.classList.add(themeToApply);
    
    // Salva no localStorage apenas se for USER_ROLES.USER
    if (user?.role === USER_ROLES.USER) {
      localStorage.setItem(storageKey, themeToApply);
    } else {
      localStorage.removeItem(storageKey);
    }
  }, [theme, user?.role, storageKey]);

  const setTheme = (newTheme: Theme) => {
    setThemeState(newTheme);
  };

  const toggleTheme = () => {
    setThemeState((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const value: ThemeContextType = {
    theme,
    setTheme,
    toggleTheme,
    isDarkMode: theme === 'dark',
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}
