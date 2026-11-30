import React, { useState, useMemo, useId } from 'react';
import { RotateCcw, Minus, Plus } from 'lucide-react';
import { DatePickerCalendar } from './DatePickerCalendar';
import { WhatsAppActions } from './WhatsAppActions';
import { addDaysToDate, getTodayISO } from '../utils/dateUtils';
import {
  calculateFidelityFine,
  sanitizeMoney,
  sanitizePositiveInt,
} from '../domain/calculations';
import {
  formatBRL,
  formatPercent,
  generateFidelityWhatsAppMessage,
} from '../utils/formatters';
import { FidelityCalculation, NegotiationItem } from '../types';

interface FidelityCalculatorProps {
  onSaveToHistory: (item: Omit<NegotiationItem, 'id' | 'createdAt'>) => Promise<void> | void;
  onShowToast: (message: string, type?: 'success' | 'info' | 'warning') => void;
}

type InputMode = 'endDate' | 'consumedDays' | 'startDate';

export const FidelityCalculator: React.FC<FidelityCalculatorProps> = ({
  onSaveToHistory,
  onShowToast,
}) => {
  const formHeadingId = useId();
  const clientId = useId();
  const contractId = useId();
  const consumedDaysId = useId();
  const baseFineId = useId();
  const totalDaysId = useId();

  const [clientName, setClientName] = useState('');
  const [contractNumber, setContractNumber] = useState('');
  const [inputMode, setInputMode] = useState<InputMode>('endDate');

  const today = getTodayISO();
  const [calcDate, setCalcDate] = useState<string>(today);
  const defaultEndDate = useMemo(() => addDaysToDate(today, 180), [today]);
  const [endDate, setEndDate] = useState<string>(defaultEndDate);

  const [startDate, setStartDate] = useState<string>(addDaysToDate(today, -185));
  const [consumedDaysText, setConsumedDaysText] = useState<string>('100');

  const [baseFineText, setBaseFineText] = useState<string>('500');
  const [totalFidelityDaysText, setTotalFidelityDaysText] = useState<string>('365');

  const consumedDays = useMemo(() => sanitizePositiveInt(consumedDaysText, 0), [consumedDaysText]);
  const baseFine = useMemo(() => sanitizeMoney(baseFineText), [baseFineText]);
  const totalFidelityDays = useMemo(
    () => sanitizePositiveInt(totalFidelityDaysText, 1),
    [totalFidelityDaysText]
  );

  const calc = useMemo(() => {
    return calculateFidelityFine({
      mode: inputMode,
      calcDate,
      endDate,
      startDate,
      consumedDays,
      baseFine,
      totalFidelityDays,
    });
  }, [inputMode, calcDate, endDate, startDate, consumedDays, baseFine, totalFidelityDays]);

  const calculationObject = useMemo<FidelityCalculation>(
    () => ({
      startDate: calc.effectiveStartDate,
      endDate: calc.effectiveEndDate,
      calcDate,
      fidelityMonths: Math.round(totalFidelityDays / 30),
      totalDays: totalFidelityDays,
      completedDays: calc.completedDays,
      remainingDays: calc.remainingDays,
      baseFine,
      dailyFine: calc.dailyRate,
      totalFine: calc.totalFine,
      percentageCompleted: calc.percentageCompleted,
      isFidelityActive: calc.isFidelityActive,
    }),
    [calc, calcDate, totalFidelityDays, baseFine]
  );

  const whatsappMessage = useMemo(
    () => generateFidelityWhatsAppMessage(calculationObject, clientName, contractNumber),
    [calculationObject, clientName, contractNumber]
  );

  const handleSaveToHistory = async () => {
    await onSaveToHistory({
      clientName: clientName.trim() || 'Cliente Fidelidade',
      contractNumber: contractNumber.trim() || undefined,
      type: 'fidelity',
      date: calcDate,
      details: {
        fineAmount: calc.totalFine,
        daysCount: calc.remainingDays,
        totalAmount: calc.totalFine,
        summaryText: `Fidelidade ${totalFidelityDays}d: faltam ${calc.remainingDays} dias. Multa: ${calc.remainingDays}d × R$ ${calc.dailyRate.toFixed(4)} = ${formatBRL(calc.totalFine)}`,
      },
      status: calc.totalFine > 0 ? 'em_negociacao' : 'concluido',
    });
    onShowToast('Cálculo salvo no banco SQLite!', 'success');
  };

  const handleReset = () => {
    setInputMode('endDate');
    setEndDate(defaultEndDate);
    setCalcDate(today);
    setConsumedDaysText('100');
    setBaseFineText('500');
    setTotalFidelityDaysText('365');
    setClientName('');
    setContractNumber('');
    onShowToast('Valores restaurados para R$ 500 e 365 dias.', 'info');
  };

  const adjustBaseFine = (delta: number) => {
    const next = Math.max(0, Math.round((baseFine + delta) * 100) / 100);
    setBaseFineText(String(next));
  };

  const adjustTotalDays = (delta: number) => {
    const next = Math.max(1, totalFidelityDays + delta);
    setTotalFidelityDaysText(String(next));
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Left Inputs Card (7 cols) */}
        <form
          aria-labelledby={formHeadingId}
          onSubmit={(e) => e.preventDefault()}
          className="lg:col-span-7 liquid-glass p-4 sm:p-7 space-y-5 min-w-0"
        >
          {/* Card Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-900/10 dark:border-white/10">
            <div className="min-w-0 flex-1">
              <h1
                id={formHeadingId}
                className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white"
              >
                Cálculo de Quebra de Fidelidade
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums-strict mt-0.5">
                Taxa diária: {formatBRL(baseFine)} ÷ {totalFidelityDays}d = R$ {calc.dailyRate.toFixed(4)}/dia
              </p>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="liquid-btn min-h-[36px] px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar</span>
            </button>
          </div>

          {/* Client & Contract */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor={clientId}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1.5"
              >
                Cliente (Opcional)
              </label>
              <input
                id={clientId}
                name="clientName"
                type="text"
                autoComplete="name"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Nome do cliente"
                className="liquid-field w-full px-3.5 min-h-[44px] text-sm placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>

            <div>
              <label
                htmlFor={contractId}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1.5"
              >
                Contrato (Opcional)
              </label>
              <input
                id={contractId}
                name="contractNumber"
                type="text"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={contractNumber}
                onChange={(e) => setContractNumber(e.target.value)}
                placeholder="Nº ou código"
                className="liquid-field w-full px-3.5 min-h-[44px] text-sm font-mono placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
            </div>
          </div>

          {/* Mode Selector */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Como deseja calcular os dias que faltam?
            </legend>
            <div className="liquid-well grid grid-cols-3 gap-1.5 p-1.5">
              {(
                [
                  { id: 'endDate', label: 'Data Término' },
                  { id: 'consumedDays', label: 'Dias Consumidos' },
                  { id: 'startDate', label: 'Data Início' },
                ] as const
              ).map((mode) => {
                const active = inputMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setInputMode(mode.id)}
                    className={`min-h-[42px] px-1.5 sm:px-2.5 py-2 rounded-xl text-[11px] sm:text-xs font-semibold leading-tight transition-all duration-200 text-center ${
                      active
                        ? 'bg-ibl-600 text-white shadow-glow-ibl'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10'
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Dynamic Mode Inputs */}
          {inputMode === 'endDate' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <DatePickerCalendar
                label="Quando finaliza a fidelidade?"
                value={endDate}
                onChange={setEndDate}
              />
              <DatePickerCalendar
                label="Data do cancelamento"
                value={calcDate}
                onChange={setCalcDate}
              />
            </div>
          )}

          {inputMode === 'consumedDays' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor={consumedDaysId}
                    className="text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1.5"
                  >
                    Quantos dias já foram consumidos?
                  </label>
                  <div className="liquid-field flex items-center px-3.5 min-h-[44px] gap-2">
                    <input
                      id={consumedDaysId}
                      name="consumedDays"
                      type="text"
                      inputMode="numeric"
                      value={consumedDaysText}
                      onChange={(e) => setConsumedDaysText(e.target.value.replace(/\D/g, ''))}
                      onBlur={() => setConsumedDaysText(String(consumedDays))}
                      placeholder="Ex: 100"
                      className="w-full min-w-0 bg-transparent text-sm font-mono font-bold tabular-nums-strict focus:outline-none"
                    />
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0 select-none">
                      dias
                    </span>
                  </div>
                </div>

                <DatePickerCalendar
                  label="Data do cancelamento"
                  value={calcDate}
                  onChange={setCalcDate}
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                  Atalhos:
                </span>
                {[30, 60, 90, 100, 180, 270, 300].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setConsumedDaysText(String(d))}
                    className={`px-2.5 py-1 rounded-full text-xs font-mono font-semibold transition-all ${
                      consumedDays === d
                        ? 'bg-ibl-600 text-white shadow-sm'
                        : 'liquid-btn text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>
          )}

          {inputMode === 'startDate' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <DatePickerCalendar
                label="Data de início do contrato"
                value={startDate}
                onChange={setStartDate}
              />
              <DatePickerCalendar
                label="Data do cancelamento"
                value={calcDate}
                onChange={setCalcDate}
              />
            </div>
          )}

          {/* Base Fine & Total Fidelity Period (Clean Liquid Steppers — fixes fig-2!) */}
          <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor={baseFineId}
                  className="text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Valor Padrão da Multa
                </label>
                {baseFine !== 500 && (
                  <button
                    type="button"
                    onClick={() => setBaseFineText('500')}
                    className="text-[11px] font-semibold text-ibl-600 dark:text-ibl-400 hover:underline"
                  >
                    Padrão R$ 500
                  </button>
                )}
              </div>

              <div className="liquid-field flex items-center min-h-[44px] pl-3.5 pr-1.5 gap-2">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 select-none shrink-0">
                  R$
                </span>
                <input
                  id={baseFineId}
                  name="baseFine"
                  type="text"
                  inputMode="decimal"
                  value={baseFineText}
                  onChange={(e) => setBaseFineText(e.target.value.replace(/[^0-9.,]/g, ''))}
                  onBlur={() => setBaseFineText(String(baseFine))}
                  className="w-full min-w-0 bg-transparent text-sm font-mono font-bold tabular-nums-strict focus:outline-none"
                />
                <div className="flex items-center gap-1 shrink-0 pl-1 border-l border-slate-900/10 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => adjustBaseFine(-50)}
                    aria-label="Diminuir R$ 50 na multa padrão"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/8 dark:hover:bg-white/10 transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustBaseFine(50)}
                    aria-label="Aumentar R$ 50 na multa padrão"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/8 dark:hover:bg-white/10 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor={totalDaysId}
                  className="text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Período da Fidelidade
                </label>
                {totalFidelityDays !== 365 ? (
                  <button
                    type="button"
                    onClick={() => setTotalFidelityDaysText('365')}
                    className="text-[11px] font-semibold text-ibl-600 dark:text-ibl-400 hover:underline"
                  >
                    Padrão 365d
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    1 ano padrão
                  </span>
                )}
              </div>

              <div className="liquid-field flex items-center min-h-[44px] pl-3.5 pr-1.5 gap-2">
                <input
                  id={totalDaysId}
                  name="totalFidelityDays"
                  type="text"
                  inputMode="numeric"
                  value={totalFidelityDaysText}
                  onChange={(e) => setTotalFidelityDaysText(e.target.value.replace(/\D/g, ''))}
                  onBlur={() => setTotalFidelityDaysText(String(totalFidelityDays))}
                  className="w-full min-w-0 bg-transparent text-sm font-mono font-bold tabular-nums-strict focus:outline-none"
                />
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 select-none shrink-0">
                  dias
                </span>
                <div className="flex items-center gap-1 shrink-0 pl-1 border-l border-slate-900/10 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => adjustTotalDays(-30)}
                    aria-label="Diminuir 30 dias no período"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/8 dark:hover:bg-white/10 transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustTotalDays(30)}
                    aria-label="Aumentar 30 dias no período"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/8 dark:hover:bg-white/10 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* Right Results Glass Card (5 cols) */}
        <section
          aria-label="Resultado do cálculo de fidelidade"
          className="lg:col-span-5 liquid-glass p-4 sm:p-7 space-y-5 min-w-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-300">
              Multa de Quebra de Contrato
            </h2>
            <span
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                calc.remainingDays > 0
                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-800 dark:text-amber-300'
                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              }`}
            >
              {calc.remainingDays > 0 ? 'Em Fidelidade' : 'Fidelidade Concluída'}
            </span>
          </div>

          {/* Primary Value */}
          <div>
            <div className="text-[clamp(1.9rem,1.25rem+3vw,2.6rem)] leading-none font-extrabold font-mono tabular-nums-strict tracking-tight text-slate-950 dark:text-white">
              {formatBRL(calc.totalFine)}
            </div>
            <p className="mt-2.5 text-sm text-slate-700 dark:text-slate-200 font-medium">
              {calc.remainingDays > 0 ? (
                <>
                  Faltam{' '}
                  <strong className="text-ibl-600 dark:text-ibl-400 font-bold font-mono tabular-nums-strict">
                    {calc.remainingDays} dias
                  </strong>{' '}
                  para o fim da fidelidade
                </>
              ) : (
                <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                  Contrato livre de multa rescisória
                </span>
              )}
            </p>
          </div>

          {/* Calculation Memory Well (fig-3 inner frosted surface) */}
          <div className="liquid-well p-4 text-xs space-y-2 font-mono tabular-nums-strict">
            <div className="text-slate-500 dark:text-slate-400 text-[11px] font-sans font-semibold uppercase tracking-wider">
              Memória do Cálculo
            </div>
            <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-slate-700 dark:text-slate-300">
              <span>
                Divisão base ({baseFine} ÷ {totalFidelityDays}):
              </span>
              <span className="font-bold text-slate-950 dark:text-white shrink-0">
                {calc.dailyRate.toFixed(6)} R$/dia
              </span>
            </div>
            <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-slate-700 dark:text-slate-300">
              <span>
                Dias restantes ({totalFidelityDays} − {calc.completedDays}):
              </span>
              <span className="font-bold text-amber-700 dark:text-amber-300 shrink-0">
                {calc.remainingDays} dias
              </span>
            </div>
            <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5 pt-2 border-t border-slate-900/10 dark:border-white/10 text-slate-950 dark:text-white font-bold">
              <span>
                {calc.dailyRate.toFixed(4)} × {calc.remainingDays}d:
              </span>
              <span className="text-emerald-700 dark:text-emerald-400 shrink-0">
                {formatBRL(calc.totalFine)}
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="w-full h-2.5 rounded-full bg-slate-900/10 dark:bg-white/10 overflow-hidden p-[1px]">
              <div
                className="h-full bg-gradient-to-r from-ibl-600 to-ibl-500 rounded-full transition-all duration-300"
                style={{ width: `${calc.percentageCompleted}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 font-mono tabular-nums-strict">
              <span>{calc.completedDays} dias consumidos</span>
              <span>{formatPercent(calc.percentageCompleted)} cumprido</span>
            </div>
          </div>

          {/* Real WhatsApp Copy + Direct Send + Save to SQLite (Redundant Renegociação modal button removed!) */}
          <WhatsAppActions
            message={whatsappMessage}
            onSaveToHistory={handleSaveToHistory}
            onShowToast={onShowToast}
            saveLabel="Salvar"
          />
        </section>
      </div>
    </div>
  );
};
