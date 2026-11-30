import React from 'react';
import { ShieldCheck, ArrowUpDown, CalendarDays, History } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { LiquidNavCapsule, NavItemConfig } from './LiquidNavCapsule';
import { AppTab } from '../types';

interface HeaderProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  isDarkMode: boolean;
  toggleTheme: () => void;
  historyCount: number;
}

const NAV_ITEMS: NavItemConfig[] = [
  { id: 'fidelity', label: 'Multa Fidelidade', shortLabel: 'Fidelidade', Icon: ShieldCheck },
  { id: 'negotiation', label: 'Renegociação', shortLabel: 'Renegociação', Icon: ArrowUpDown },
  { id: 'days', label: 'Calculadora de Dias', shortLabel: 'Dias', Icon: CalendarDays },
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
      <header
        className="liquid-header sticky top-0 z-40 w-full transition-colors"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between min-h-[4rem] gap-3">
            {/* Official IBL Brand Logo */}
            <button
              type="button"
              onClick={() => setActiveTab('fidelity')}
              className="flex items-center gap-2.5 rounded-xl py-1 pr-2 text-left transition-opacity hover:opacity-90 shrink-0"
              aria-label="Ir para Multa Fidelidade — IBL Fibra"
            >
              <img
                src="/logo-ibl-white.png"
                alt="IBL Fibra Óptica"
                className="hidden dark:block h-7 sm:h-8 w-auto object-contain"
              />
              <img
                src="/logo-ibl-red.png"
                alt="IBL Fibra Óptica"
                className="block dark:hidden h-7 sm:h-8 w-auto object-contain"
              />
            </button>

            {/* Desktop Liquid Glass Capsule Navigation with Water-Flow Indicator */}
            <nav aria-label="Navegação principal" className="hidden md:flex items-center">
              <LiquidNavCapsule
                items={NAV_ITEMS}
                activeTab={activeTab}
                onSelectTab={setActiveTab}
                historyCount={historyCount}
                variant="desktop"
              />
            </nav>

            {/* Dark / Light Liquid Mode Toggle */}
            <ThemeToggle isDarkMode={isDarkMode} toggleTheme={toggleTheme} />
          </div>
        </div>
      </header>

      {/* Mobile Minimalist Floating Capsule Dock (fig-5 style) with Water-Flow Indicator */}
      <nav
        aria-label="Navegação móvel"
        className="md:hidden fixed inset-x-0 z-40 flex justify-center px-3 pointer-events-none"
        style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <LiquidNavCapsule
          items={NAV_ITEMS}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          historyCount={historyCount}
          variant="mobile"
          className="pointer-events-auto"
        />
      </nav>
    </>
  );
};
