import React from 'react';
import { Moon, Sun } from 'lucide-react';

interface ThemeToggleProps {
  isDarkMode: boolean;
  toggleTheme: () => void;
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  isDarkMode,
  toggleTheme,
  className = '',
}) => {
  const actionLabel = isDarkMode ? 'Mudar para modo claro' : 'Mudar para modo escuro';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={actionLabel}
      aria-label={actionLabel}
      aria-pressed={isDarkMode}
      className={`liquid-btn relative inline-flex items-center gap-2 h-10 px-3 sm:px-3.5 rounded-full text-xs font-semibold select-none ${className}`}
    >
      <span className="relative flex items-center justify-center w-4 h-4">
        <Sun
          aria-hidden="true"
          className={`w-4 h-4 text-amber-500 transition-all duration-200 ${
            isDarkMode ? 'opacity-0 scale-50 rotate-45 absolute' : 'opacity-100 scale-100 rotate-0'
          }`}
        />
        <Moon
          aria-hidden="true"
          className={`w-4 h-4 text-sky-300 transition-all duration-200 ${
            isDarkMode ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-50 -rotate-45 absolute'
          }`}
        />
      </span>
      <span className="hidden sm:inline text-slate-700 dark:text-slate-100">
        {isDarkMode ? 'Escuro' : 'Claro'}
      </span>
    </button>
  );
};
