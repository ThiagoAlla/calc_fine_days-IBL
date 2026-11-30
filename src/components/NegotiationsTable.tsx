import React, { useState, useMemo, useRef, useId } from 'react';
import {
  Search,
  Download,
  Upload,
  Trash2,
  Copy,
  Check,
  Database,
  FileSpreadsheet,
  MessageCircle,
  Sparkles,
  Plus,
} from 'lucide-react';
import { NegotiationItem, NegotiationStatus, SqliteMeta } from '../types';
import {
  formatBRL,
  formatFileSize,
  exportToCSV,
  copyTextToClipboard,
  buildWhatsAppShareUrl,
} from '../utils/formatters';
import { formatDateBR } from '../utils/dateUtils';

interface NegotiationsTableProps {
  items: NegotiationItem[];
  isLoading: boolean;
  dbMeta: SqliteMeta | null;
  onDeleteItem: (id: string) => Promise<void> | void;
  onUpdateStatus: (id: string, status: NegotiationStatus) => Promise<void> | void;
  onClearAll: () => Promise<void> | void;
  onLoadSampleData: () => Promise<void> | void;
  onExportSqlite: () => Promise<void> | void;
  onImportSqlite: (file: File) => Promise<void> | void;
  onShowToast: (message: string, type?: 'success' | 'info' | 'warning') => void;
  onAddNewManual: () => void;
}

export const NegotiationsTable: React.FC<NegotiationsTableProps> = ({
  items,
  isLoading,
  dbMeta,
  onDeleteItem,
  onUpdateStatus,
  onClearAll,
  onLoadSampleData,
  onExportSqlite,
  onImportSqlite,
  onShowToast,
  onAddNewManual,
}) => {
  const captionId = useId();
  const searchInputId = useId();
  const typeSelectId = useId();
  const statusSelectId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const client = (item.clientName || '').toLowerCase();
        const contract = (item.contractNumber || '').toLowerCase();
        const summary = (item.details.summaryText || '').toLowerCase();
        return client.includes(query) || contract.includes(query) || summary.includes(query);
      }
      return true;
    });
  }, [items, searchTerm, typeFilter, statusFilter]);

  const totalSum = useMemo(() => {
    return filteredItems.reduce((acc, curr) => acc + curr.details.totalAmount, 0);
  }, [filteredItems]);

  const buildRowMessage = (item: NegotiationItem) => {
    const tipo = item.type === 'fidelity' ? 'Multa Fidelidade' : 'Renegociação';
    const contractLine = item.contractNumber ? `\nContrato: ${item.contractNumber}` : '';
    return `*IBL FIBRA — ${tipo.toUpperCase()}*\nCliente: ${item.clientName || 'Assinante'}${contractLine}\nData: ${formatDateBR(item.date)}\nValor Total: *${formatBRL(item.details.totalAmount)}*\nResumo: ${item.details.summaryText}`;
  };

  const handleCopySummary = async (item: NegotiationItem) => {
    const ok = await copyTextToClipboard(buildRowMessage(item));
    if (ok) {
      setCopiedId(item.id);
      onShowToast('Resumo copiado para o WhatsApp!', 'success');
      setTimeout(() => setCopiedId(null), 1800);
    } else {
      onShowToast('Não foi possível copiar o resumo.', 'warning');
    }
  };

  const handleSendRowWhatsApp = (item: NegotiationItem) => {
    const url = buildWhatsAppShareUrl(buildRowMessage(item));
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleExportCSV = () => {
    if (items.length === 0) return;
    exportToCSV(filteredItems.length > 0 ? filteredItems : items);
    onShowToast('Planilha CSV exportada!', 'success');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onImportSqlite(file);
    e.target.value = '';
  };

  const getTypeBadge = (type: NegotiationItem['type']) => {
    if (type === 'fidelity') {
      return {
        label: 'Multa Fidelidade',
        className:
          'bg-ibl-600/15 border-ibl-500/30 text-ibl-700 dark:text-ibl-300',
      };
    }
    return {
      label: 'Renegociação',
      className:
        'bg-fiber-500/15 border-fiber-500/30 text-sky-800 dark:text-sky-300',
    };
  };

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* SQLite Status & Database Controls */}
      <div className="liquid-glass p-4 sm:p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-2xl liquid-well flex items-center justify-center shrink-0 text-emerald-600 dark:text-emerald-400">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Histórico de Atendimentos
              </h1>
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300">
                SQLite {dbMeta ? dbMeta.sqliteVersion : 'WASM'}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              {dbMeta
                ? `${dbMeta.rowCount} registro(s) • ${formatFileSize(dbMeta.sizeBytes)} • ${
                    dbMeta.persistedInIndexedDB
                      ? 'Persistido localmente no navegador (IndexedDB)'
                      : 'Modo em memória'
                  }`
                : 'Inicializando banco de dados SQLite local...'}
            </p>
          </div>
        </div>

        {/* Backup / Export / Import SQLite & CSV */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <input
            ref={fileInputRef}
            type="file"
            accept=".sqlite,.db,.sqlite3,application/x-sqlite3"
            onChange={handleFileChange}
            className="sr-only"
            aria-label="Importar arquivo SQLite"
          />

          <button
            type="button"
            onClick={onExportSqlite}
            className="liquid-btn min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
            title="Baixar banco de dados .sqlite"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Baixar .sqlite</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="liquid-btn min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
            title="Restaurar banco de dados .sqlite"
          >
            <Upload className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Importar .sqlite</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={items.length === 0}
            className="liquid-btn min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45"
            title="Exportar planilha CSV"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Bar & Table Glass Container */}
      <div className="liquid-glass overflow-hidden">
        {/* Search & Filters */}
        <div className="p-4 sm:p-5 border-b border-slate-900/10 dark:border-white/10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <search className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 flex-1">
            <div className="relative flex-1 sm:max-w-xs">
              <label htmlFor={searchInputId} className="sr-only">
                Buscar no histórico
              </label>
              <Search
                aria-hidden="true"
                className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                id={searchInputId}
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar cliente, contrato ou resumo..."
                className="liquid-field w-full pl-10 pr-3.5 min-h-[42px] text-xs placeholder:text-slate-500 dark:placeholder:text-slate-400"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 min-w-0">
              <label htmlFor={typeSelectId} className="sr-only">
                Filtrar por tipo
              </label>
              <select
                id={typeSelectId}
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="liquid-field w-full sm:w-auto min-w-0 px-3 min-h-[42px] text-xs font-medium cursor-pointer"
              >
                <option value="all">Todos os Tipos</option>
                <option value="fidelity">Multa Fidelidade</option>
                <option value="negotiation">Renegociação</option>
              </select>

              <label htmlFor={statusSelectId} className="sr-only">
                Filtrar por status
              </label>
              <select
                id={statusSelectId}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="liquid-field w-full sm:w-auto min-w-0 px-3 min-h-[42px] text-xs font-medium cursor-pointer"
              >
                <option value="all">Todos Status</option>
                <option value="em_negociacao">Em Negociação</option>
                <option value="aprovado">Acordo Fechado</option>
                <option value="concluido">Concluído</option>
                <option value="recusado">Recusado</option>
              </select>
            </div>
          </search>

          <div className="flex items-center justify-between lg:justify-end gap-3 text-xs pt-1 lg:pt-0">
            <span className="text-slate-600 dark:text-slate-300 font-mono tabular-nums-strict">
              Total filtrado:{' '}
              <strong className="text-emerald-700 dark:text-emerald-400 font-bold">
                {formatBRL(totalSum)}
              </strong>
            </span>

            {items.length === 0 ? (
              <button
                type="button"
                onClick={onLoadSampleData}
                className="px-3 py-2 rounded-xl text-xs font-semibold bg-ibl-600 hover:bg-ibl-500 text-white transition-colors inline-flex items-center gap-1.5 shadow-glow-ibl"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Carregar Exemplos</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClearAll}
                className="liquid-btn px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
                title="Limpar todo o histórico"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Limpar</span>
              </button>
            )}
          </div>
        </div>

        {/* Loading Skeleton */}
        {isLoading ? (
          <div className="p-6 space-y-3" aria-busy="true" aria-label="Carregando histórico SQLite">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-12 rounded-2xl bg-slate-900/10 dark:bg-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : (
          /* Container-Query Responsive Table */
          <div
            tabIndex={0}
            role="region"
            aria-labelledby={captionId}
            className="history-table-wrapper"
          >
            <table className="history-table text-left text-xs">
              <caption id={captionId} className="sr-only">
                Histórico de cálculos de multa fidelidade e renegociações salvos em SQLite
              </caption>

              <thead className="bg-slate-900/5 dark:bg-black/30 border-b border-slate-900/10 dark:border-white/10 text-slate-600 dark:text-slate-300 font-semibold">
                <tr>
                  <th scope="col" className="py-3 px-4">Cliente</th>
                  <th scope="col" className="py-3 px-4">Tipo</th>
                  <th scope="col" className="py-3 px-4">Data</th>
                  <th scope="col" className="py-3 px-4">Valor Total</th>
                  <th scope="col" className="py-3 px-4">Status</th>
                  <th scope="col" className="py-3 px-4">Resumo</th>
                  <th scope="col" className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-900/8 dark:divide-white/8">
                {filteredItems.length === 0 ? (
                  <tr className="empty-row">
                    <td colSpan={7} className="py-10 px-4 text-center">
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        Nenhum registro encontrado
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Faça um cálculo em Multa Fidelidade ou Renegociação e clique em Salvar.
                      </p>
                      <button
                        type="button"
                        onClick={onAddNewManual}
                        className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-ibl-600 hover:bg-ibl-500 text-white text-xs font-semibold shadow-glow-ibl transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Novo cálculo</span>
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const badge = getTypeBadge(item.type);
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <th
                          scope="row"
                          className="py-3.5 px-4 whitespace-nowrap font-semibold text-slate-900 dark:text-white text-left"
                        >
                          <div>{item.clientName || 'Assinante'}</div>
                          {item.contractNumber && (
                            <div className="text-[11px] font-mono font-normal text-slate-500 dark:text-slate-400">
                              {item.contractNumber}
                            </div>
                          )}
                        </th>

                        <td data-label="Tipo" className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center text-[11px] px-2.5 py-0.5 rounded-full border font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>

                        <td
                          data-label="Data"
                          className="py-3.5 px-4 whitespace-nowrap font-mono tabular-nums-strict text-slate-600 dark:text-slate-300"
                        >
                          {formatDateBR(item.date)}
                        </td>

                        <td
                          data-label="Valor"
                          className="py-3.5 px-4 whitespace-nowrap font-mono tabular-nums-strict font-bold text-emerald-700 dark:text-emerald-400"
                        >
                          {formatBRL(item.details.totalAmount)}
                        </td>

                        <td data-label="Status" className="py-3.5 px-4 whitespace-nowrap">
                          <select
                            aria-label={`Status de ${item.clientName || 'Assinante'}`}
                            value={item.status}
                            onChange={(e) =>
                              onUpdateStatus(item.id, e.target.value as NegotiationStatus)
                            }
                            className="liquid-field px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                          >
                            <option value="em_negociacao">Em Negociação</option>
                            <option value="aprovado">Acordo Fechado</option>
                            <option value="concluido">Concluído</option>
                            <option value="recusado">Recusado</option>
                          </select>
                        </td>

                        <td
                          data-label="Resumo"
                          className="py-3.5 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate text-[11px]"
                          title={item.details.summaryText}
                        >
                          {item.details.summaryText}
                        </td>

                        <td className="actions-cell py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopySummary(item)}
                              aria-label="Copiar resumo para WhatsApp"
                              title="Copiar para WhatsApp"
                              className="w-8 h-8 rounded-xl liquid-btn inline-flex items-center justify-center"
                            >
                              {copiedId === item.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSendRowWhatsApp(item)}
                              aria-label="Abrir no WhatsApp"
                              title="Enviar no WhatsApp"
                              className="w-8 h-8 rounded-xl liquid-btn inline-flex items-center justify-center text-emerald-700 dark:text-emerald-400"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onDeleteItem(item.id)}
                              aria-label="Excluir registro"
                              title="Excluir"
                              className="w-8 h-8 rounded-xl liquid-btn inline-flex items-center justify-center text-rose-600 dark:text-rose-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
