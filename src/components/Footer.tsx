import React from 'react';
import { Github, Shield, ExternalLink } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="w-full mt-12 pb-28 md:pb-8 pt-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto liquid-glass px-5 py-5 sm:px-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-center sm:text-left">
            <span className="w-2.5 h-2.5 rounded-full bg-ibl-600 shrink-0" />
            <div>
              <p className="font-semibold text-sm text-slate-900 dark:text-white">
                IBL Fibra Óptica
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Calculadora de Fidelidade, Renegociação & Histórico SQLite
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Cálculo proporcional ANATEL</span>
            </span>

            <a
              href="https://github.com/ThiagoAlla"
              target="_blank"
              rel="noopener noreferrer"
              className="liquid-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-medium text-slate-800 dark:text-slate-100"
            >
              <Github className="w-3.5 h-3.5" />
              <span>Thiago Allan</span>
              <ExternalLink className="w-3 h-3 opacity-60" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
