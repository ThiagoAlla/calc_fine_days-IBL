import React from 'react';
import { ShieldCheck, ArrowUpDown, History, type LucideIcon } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { AppTab } from '../types';

interface HeaderProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  isDarkMode: boolean;
  toggleTheme: () => void;
  historyCount: number;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  shortLabel: string;
  Icon: LucideIcon;
}> = [
  { id: 'fidelity', label: 'Multa Fidelidade', shortLabel: 'Fidelidade', Icon: ShieldCheck },
  { id: 'negotiation', label: 'Renegociação', shortLabel: 'Renegociação', Icon: ArrowUpDown },
  { id: 'history', label: 'Histórico', shortLabel: 'Histórico', Icon: History },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  isDarkMode,
  toggleTheme,
  historyCount,
}) => {
  return (
    <>
      {/* Top Bar */}
      <header className="liquid-header sticky top-0 z-40 w-full transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            {/* Official IBL Brand Logo */}
            <button
              type="button"
              onClick={() => setActiveTab('fidelity')}
              className="flex items-center gap-2.5 rounded-xl py-1 pr-2 text-left transition-opacity hover:opacity-90"
              aria-label="Ir para Multa Fidelidade — IBL Fibra"
            >
              <img
                src="/logo-ibl-white.png"
                alt="IBL Fibra Óptica"
                className="hidden dark:block h-8 w-auto object-contain"
              />
              <img
                src="/logo-ibl-red.png"
                alt="IBL Fibra Óptica"
                className="block dark:hidden h-8 w-auto object-contain"
              />
            </button>

            {/* Desktop Liquid Glass Capsule Navigation */}
            <nav
              aria-label="Navegação principal"
              className="hidden md:flex items-center gap-1 p-1.5 rounded-full liquid-dock"
            >
              {NAV_ITEMS.map(({ id, label, Icon }) => {
                const isActive = activeTab === id;
                const badgeCount = id === 'history' && historyCount > 0 ? historyCount : null;

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative px-4 py-2 rounded-full text-xs font-semibold transition-all duration-200 whitespace-nowrap flex items-center gap-2 ${
                      isActive
                        ? 'liquid-dock-pill-active'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.85} />
                    <span>{label}</span>
                    {badgeCount !== null && (
                      <span
                        className={`text-[11px] px-1.5 py-0.2 rounded-full font-mono tabular-nums-strict ${
                          isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-900/10 dark:bg-white/12 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Dark / Light Liquid Mode Toggle */}
            <ThemeToggle isDarkMode={isDarkMode} toggleTheme={toggleTheme} />
          </div>
        </div>
      </header>

      {/* Mobile Minimalist Floating Capsule Dock (fig-5 style) */}
      <nav
        aria-label="Navegação móvel"
        className="md:hidden fixed bottom-4 inset-x-0 z-40 flex justify-center px-4 pointer-events-none"
        style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      >
        <div className="liquid-dock pointer-events-auto inline-flex items-center gap-1.5 p-1.5 rounded-full max-w-full">
          {NAV_ITEMS.map(({ id, shortLabel, label, Icon }) => {
            const isActive = activeTab === id;
            const badgeCount = id === 'history' && historyCount > 0 ? historyCount : null;

            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-label={label}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex items-center justify-center rounded-full min-h-[48px] transition-all duration-200 select-none ${
                  isActive
                    ? 'liquid-dock-pill-active px-5 gap-2.5'
                    : 'w-12 text-slate-600 dark:text-white/55 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10'
                }`}
              >
                <span className="relative flex items-center justify-center">
                  <Icon className="w-5 h-5 shrink-0" strokeWidth={1.8} />
                  {!isActive && badgeCount !== null && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-ibl-600 text-white text-[10px] font-bold font-mono flex items-center justify-center leading-none"
                    >
                      {badgeCount > 99 ? '99+' : badgeCount}
                    </span>
                  )}
                </span>
                {isActive && (
                  <span className="text-sm font-semibold tracking-tight whitespace-nowrap flex items-center gap-1.5">
                    <span>{shortLabel}</span>
                    {badgeCount !== null && (
                      <span className="text-[11px] font-mono tabular-nums-strict px-1.5 py-0.2 rounded-full bg-white/20 text-white">
                        {badgeCount}
                      </span>
                    )}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
