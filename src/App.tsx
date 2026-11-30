import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { FidelityCalculator } from './components/FidelityCalculator';
import { NegotiationCalculator } from './components/NegotiationCalculator';
import { DaysCalculator } from './components/DaysCalculator';
import { NegotiationsTable } from './components/NegotiationsTable';
import { AppTab, NegotiationItem, NegotiationStatus, SqliteMeta } from './types';
import {
  getAllNegotiations,
  insertNegotiation,
  updateNegotiationStatus,
  deleteNegotiation,
  clearAllNegotiations,
  seedSampleNegotiations,
  exportSqliteDatabaseFile,
  importSqliteDatabaseFile,
  getDatabaseMeta,
} from './db/sqliteHistory';
import { downloadSqliteFile } from './utils/formatters';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

interface Toast {
  id: string;
  message: string;
  type: 'success' | 'info' | 'warning';
}

const COLOR_SCHEME_STORAGE_KEY = 'color-scheme';

function readStoredSchemeOverride(): 'light' | 'dark' | null {
  try {
    const stored = localStorage.getItem(COLOR_SCHEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyThemeToDocument(override: 'light' | 'dark' | null, resolvedDark: boolean): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = override ?? 'light dark';
  }
  document.documentElement.classList.toggle('dark', resolvedDark);
  document.documentElement.classList.toggle('light', !resolvedDark);
}

export function App() {
  const [schemeOverride, setSchemeOverride] = useState<'light' | 'dark' | null>(() =>
    typeof window === 'undefined' ? null : readStoredSchemeOverride()
  );
  const [systemDark, setSystemDark] = useState<boolean>(() => getSystemPrefersDark());

  const isDarkMode = schemeOverride ? schemeOverride === 'dark' : systemDark;

  const [activeTab, setActiveTab] = useState<AppTab>('fidelity');
  const [historyItems, setHistoryItems] = useState<NegotiationItem[]>([]);
  const [isDbLoading, setIsDbLoading] = useState<boolean>(true);
  const [dbMeta, setDbMeta] = useState<SqliteMeta | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Apply color-scheme & Tailwind .dark/.light classes whenever theme resolves
  useEffect(() => {
    applyThemeToDocument(schemeOverride, isDarkMode);
  }, [schemeOverride, isDarkMode]);

  // Listen to OS color scheme changes (never delete a user's stored override retroactively)
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = (e: MediaQueryListEvent) => {
      setSystemDark(e.matches);
    };
    mediaQuery.addEventListener('change', handleMediaChange);
    return () => mediaQuery.removeEventListener('change', handleMediaChange);
  }, []);

  // Sync theme override across browser tabs
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === COLOR_SCHEME_STORAGE_KEY) {
        setSchemeOverride(readStoredSchemeOverride());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  // Two-state toggle following modern-web-guidance (reverts to system when matching current OS)
  const toggleTheme = useCallback(() => {
    const target: 'light' | 'dark' = isDarkMode ? 'light' : 'dark';
    const currentOs: 'light' | 'dark' = getSystemPrefersDark() ? 'dark' : 'light';

    if (target === currentOs) {
      try {
        localStorage.removeItem(COLOR_SCHEME_STORAGE_KEY);
        localStorage.removeItem('dark-mode');
        localStorage.removeItem('ibl_theme');
      } catch {
        // Still update in-memory state even if storage is blocked
      }
      setSchemeOverride(null);
    } else {
      try {
        localStorage.setItem(COLOR_SCHEME_STORAGE_KEY, target);
      } catch {
        // Still update in-memory state even if storage is blocked
      }
      setSchemeOverride(target);
    }
  }, [isDarkMode]);

  const showToast = useCallback(
    (message: string, type: 'success' | 'info' | 'warning' = 'success') => {
      const id = Date.now().toString() + Math.random().toString().slice(2, 6);
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const refreshMeta = useCallback(async () => {
    try {
      const meta = await getDatabaseMeta();
      setDbMeta(meta);
    } catch {
      // Non-fatal metadata fetch error
    }
  }, []);

  // Initialize SQLite WASM database on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const rows = await getAllNegotiations();
        const meta = await getDatabaseMeta();
        if (active) {
          setHistoryItems(rows);
          setDbMeta(meta);
        }
      } catch (err) {
        console.error('Erro ao iniciar SQLite:', err);
        if (active) {
          showToast('Erro ao inicializar o banco SQLite.', 'warning');
        }
      } finally {
        if (active) setIsDbLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [showToast]);

  const handleSaveToHistory = async (itemData: Omit<NegotiationItem, 'id' | 'createdAt'>) => {
    const inserted = await insertNegotiation(itemData);
    setHistoryItems((prev) => [inserted, ...prev]);
    await refreshMeta();
  };

  const handleDeleteHistoryItem = async (id: string) => {
    await deleteNegotiation(id);
    setHistoryItems((prev) => prev.filter((i) => i.id !== id));
    await refreshMeta();
    showToast('Registro excluído do SQLite.', 'info');
  };

  const handleUpdateStatus = async (id: string, status: NegotiationStatus) => {
    await updateNegotiationStatus(id, status);
    setHistoryItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item))
    );
    showToast('Status atualizado no SQLite!', 'success');
  };

  const handleClearAllHistory = async () => {
    if (window.confirm('Tem certeza que deseja limpar todo o histórico do SQLite?')) {
      await clearAllNegotiations();
      setHistoryItems([]);
      await refreshMeta();
      showToast('Histórico SQLite limpo.', 'info');
    }
  };

  const handleLoadSampleData = async () => {
    const rows = await seedSampleNegotiations();
    setHistoryItems(rows);
    await refreshMeta();
    showToast('Exemplos inseridos no SQLite!', 'success');
  };

  const handleExportSqlite = async () => {
    try {
      const bytes = await exportSqliteDatabaseFile();
      downloadSqliteFile(bytes);
      showToast('Arquivo .sqlite baixado com sucesso!', 'success');
    } catch {
      showToast('Erro ao exportar arquivo .sqlite.', 'warning');
    }
  };

  const handleImportSqlite = async (file: File) => {
    try {
      const buffer = await file.arrayBuffer();
      const rows = await importSqliteDatabaseFile(new Uint8Array(buffer));
      setHistoryItems(rows);
      await refreshMeta();
      showToast(`Banco importado (${rows.length} registro(s))!`, 'success');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Arquivo .sqlite inválido ou corrompido.';
      showToast(msg, 'warning');
    }
  };

  return (
    <div className="relative min-h-dvh-safe flex flex-col">
      {/* IBL Fiber Atmospheric Backdrop (Dark & Light Wallpapers) */}
      <div className="ibl-backdrop-layer" aria-hidden="true">
        <img
          src="/bg-ibl-light.jpg"
          alt=""
          className="ibl-backdrop-img ibl-backdrop-light"
          decoding="async"
        />
        <img
          src="/bg-ibl-dark.jpg"
          alt=""
          className="ibl-backdrop-img ibl-backdrop-dark"
          decoding="async"
        />
        <div className="ibl-backdrop-scrim" />
      </div>

      <div className="relative z-10 flex flex-col min-h-dvh-safe">
        <Header
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          isDarkMode={isDarkMode}
          toggleTheme={toggleTheme}
          historyCount={historyItems.length}
        />

        <main className="flex-1 w-full px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-8 pb-4">
          {activeTab === 'fidelity' && (
            <FidelityCalculator
              onSaveToHistory={handleSaveToHistory}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'negotiation' && (
            <NegotiationCalculator
              onSaveToHistory={handleSaveToHistory}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'days' && <DaysCalculator onShowToast={showToast} />}

          {activeTab === 'history' && (
            <NegotiationsTable
              items={historyItems}
              isLoading={isDbLoading}
              dbMeta={dbMeta}
              onDeleteItem={handleDeleteHistoryItem}
              onUpdateStatus={handleUpdateStatus}
              onClearAll={handleClearAllHistory}
              onLoadSampleData={handleLoadSampleData}
              onExportSqlite={handleExportSqlite}
              onImportSqlite={handleImportSqlite}
              onShowToast={showToast}
              onAddNewManual={() => setActiveTab('fidelity')}
            />
          )}
        </main>

        <Footer />
      </div>

      {/* Liquid Glass Toast Notifications */}
      <div
        role="status"
        aria-live="polite"
        className="toast-safe-stack fixed inset-x-3 sm:inset-x-auto sm:right-6 z-50 flex flex-col gap-2 sm:max-w-sm pointer-events-none"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="liquid-popover pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-2xl text-xs font-semibold text-slate-900 dark:text-slate-100"
          >
            <div className="flex items-center gap-2.5">
              {toast.type === 'success' && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              {toast.type === 'warning' && (
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              {toast.type === 'info' && (
                <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              aria-label="Fechar notificação"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
