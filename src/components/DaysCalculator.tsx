import React, { useState, useMemo, useId } from 'react';
import { ArrowLeftRight, CalendarClock, Minus, Plus, RotateCcw } from 'lucide-react';
import { DatePickerCalendar, DatePreset } from './DatePickerCalendar';
import { WhatsAppActions } from './WhatsAppActions';
import {
  addDaysToDate,
  formatDateBR,
  formatDateFullBR,
  getTodayISO,
} from '../utils/dateUtils';
import {
  calculateDateOffset,
  calculateDaysDifference,
  DateOffsetOperation,
  DayCountType,
  sanitizePositiveInt,
} from '../domain/calculations';
import {
  formatCalendarBreakdownPT,
  generateDateOffsetWhatsAppMessage,
  generateDaysDiffWhatsAppMessage,
} from '../utils/formatters';

interface DaysCalculatorProps {
  onShowToast: (message: string, type?: 'success' | 'info' | 'warning') => void;
}

type CalcMode = 'diff' | 'offset';

const START_PRESETS: DatePreset[] = [
  { label: 'Hoje', isToday: true },
  { label: '-30d', offsetDays: -30 },
  { label: '-90d', offsetDays: -90 },
  { label: '-6m', offsetMonths: -6 },
  { label: '-1a', offsetMonths: -12 },
];

const END_PRESETS: DatePreset[] = [
  { label: 'Hoje', isToday: true },
  { label: '+15d', offsetDays: 15 },
  { label: '+30d', offsetDays: 30 },
  { label: '+6m', offsetMonths: 6 },
  { label: '+1a', offsetMonths: 12 },
];

const RANGE_SHORTCUTS = [15, 30, 60, 90, 180, 365];
const OFFSET_SHORTCUTS = [5, 7, 15, 30, 45, 60, 90, 180, 365];

function getFirstDayOfCurrentMonthISO(todayISO: string): string {
  return `${todayISO.slice(0, 8)}01`;
}

export const DaysCalculator: React.FC<DaysCalculatorProps> = ({ onShowToast }) => {
  const headingId = useId();
  const includeStartId = useId();
  const offsetDaysId = useId();

  const today = useMemo(() => getTodayISO(), []);
  const defaultEnd = useMemo(() => addDaysToDate(today, 30), [today]);

  const [mode, setMode] = useState<CalcMode>('diff');

  // Mode 1: Difference between two dates
  const [startDate, setStartDate] = useState<string>(today);
  const [endDate, setEndDate] = useState<string>(defaultEnd);
  const [includeStartDay, setIncludeStartDay] = useState<boolean>(false);

  // Mode 2: Add / subtract days from base date
  const [baseDate, setBaseDate] = useState<string>(today);
  const [operation, setOperation] = useState<DateOffsetOperation>('add');
  const [dayType, setDayType] = useState<DayCountType>('calendar');
  const [offsetDaysText, setOffsetDaysText] = useState<string>('30');

  const offsetDays = useMemo(() => sanitizePositiveInt(offsetDaysText, 0), [offsetDaysText]);

  const diffResult = useMemo(
    () =>
      calculateDaysDifference({
        startDate,
        endDate,
        includeStartDay,
      }),
    [startDate, endDate, includeStartDay]
  );

  const offsetResult = useMemo(
    () =>
      calculateDateOffset({
        baseDate,
        amount: offsetDays,
        operation,
        dayType,
      }),
    [baseDate, offsetDays, operation, dayType]
  );

  const whatsappMessage = useMemo(() => {
    if (mode === 'diff') {
      return generateDaysDiffWhatsAppMessage(diffResult, includeStartDay);
    }
    return generateDateOffsetWhatsAppMessage(offsetResult);
  }, [mode, diffResult, includeStartDay, offsetResult]);

  const handleSwapDates = () => {
    setStartDate(endDate);
    setEndDate(startDate);
    onShowToast('Datas invertidas.', 'info');
  };

  const handleReset = () => {
    setStartDate(today);
    setEndDate(defaultEnd);
    setIncludeStartDay(false);
    setBaseDate(today);
    setOperation('add');
    setDayType('calendar');
    setOffsetDaysText('30');
    onShowToast('Calculadora de dias restaurada.', 'info');
  };

  const adjustOffsetDays = (delta: number) => {
    const next = Math.max(0, offsetDays + delta);
    setOffsetDaysText(String(next));
  };

  const directionBadge =
    diffResult.direction === 'forward'
      ? {
          label: 'Período futuro',
          className: 'bg-fiber-500/15 border-fiber-500/30 text-sky-800 dark:text-sky-300',
        }
      : diffResult.direction === 'backward'
      ? {
          label: 'Período retroativo',
          className: 'bg-amber-500/15 border-amber-500/30 text-amber-800 dark:text-amber-300',
        }
      : {
          label: 'Mesma data',
          className: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-300',
        };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Left Inputs Card (7 cols) */}
        <form
          aria-labelledby={headingId}
          onSubmit={(e) => e.preventDefault()}
          className="lg:col-span-7 liquid-glass p-4 sm:p-7 space-y-5 min-w-0"
        >
          {/* Card Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-900/10 dark:border-white/10">
            <div className="min-w-0 flex-1">
              <h1
                id={headingId}
                className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2"
              >
                <CalendarClock
                  aria-hidden="true"
                  className="w-5 h-5 text-ibl-600 dark:text-ibl-400 shrink-0"
                />
                <span>Calculadora de Dias</span>
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Conte dias corridos e úteis entre datas ou descubra uma data futura ou anterior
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

          {/* Mode Selector */}
          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-slate-600 dark:text-slate-300">
              O que você deseja calcular?
            </legend>
            <div className="liquid-well grid grid-cols-2 gap-1.5 p-1.5">
              {(
                [
                  { id: 'diff', label: 'Diferença entre Datas' },
                  { id: 'offset', label: 'Somar / Subtrair Dias' },
                ] as const
              ).map((item) => {
                const active = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setMode(item.id)}
                    className={`min-h-[42px] px-2.5 py-2 rounded-xl text-xs font-semibold leading-tight transition-all duration-200 text-center ${
                      active
                        ? 'bg-ibl-600 text-white shadow-glow-ibl'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {mode === 'diff' ? (
            <div className="space-y-4">
              {/* Start & End Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <DatePickerCalendar
                  label="Data inicial"
                  value={startDate}
                  onChange={setStartDate}
                  presets={START_PRESETS}
                />
                <DatePickerCalendar
                  label="Data final"
                  value={endDate}
                  onChange={setEndDate}
                  presets={END_PRESETS}
                />
              </div>

              {/* Swap & Inclusive Option */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <label
                  htmlFor={includeStartId}
                  className="inline-flex items-center gap-2.5 min-h-[44px] pr-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer select-none"
                >
                  <input
                    id={includeStartId}
                    type="checkbox"
                    checked={includeStartDay}
                    onChange={(e) => setIncludeStartDay(e.target.checked)}
                    className="w-4 h-4 rounded accent-ibl-600 cursor-pointer shrink-0"
                  />
                  <span>Incluir dia inicial na contagem (+1 dia)</span>
                </label>

                <button
                  type="button"
                  onClick={handleSwapDates}
                  className="liquid-btn min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Inverter datas</span>
                </button>
              </div>

              {/* Quick Range Shortcuts */}
              <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Atalhos rápidos (a partir da data inicial):
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {RANGE_SHORTCUTS.map((days) => {
                    const target = addDaysToDate(startDate, days);
                    const isSelected = endDate === target;
                    return (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setEndDate(target)}
                        className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-mono font-semibold transition-all ${
                          isSelected
                            ? 'bg-ibl-600 text-white shadow-sm'
                            : 'liquid-btn text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        +{days}d
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setStartDate(getFirstDayOfCurrentMonthISO(today));
                      setEndDate(today);
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold liquid-btn text-slate-700 dark:text-slate-300"
                  >
                    Início do mês → Hoje
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Base Date & Days Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <DatePickerCalendar
                  label="Data base"
                  value={baseDate}
                  onChange={setBaseDate}
                />

                <div>
                  <label
                    htmlFor={offsetDaysId}
                    className="text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1.5"
                  >
                    Quantidade de dias
                  </label>
                  <div className="liquid-field flex items-center min-h-[44px] pl-3.5 pr-1.5 gap-2">
                    <input
                      id={offsetDaysId}
                      name="offsetDays"
                      type="text"
                      inputMode="numeric"
                      value={offsetDaysText}
                      onChange={(e) => setOffsetDaysText(e.target.value.replace(/\D/g, ''))}
                      onBlur={() => setOffsetDaysText(String(offsetDays))}
                      placeholder="Ex: 30"
                      className="w-full min-w-0 bg-transparent text-sm font-mono font-bold tabular-nums-strict focus:outline-none"
                    />
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 select-none shrink-0">
                      dias
                    </span>
                    <div className="flex items-center gap-1 shrink-0 pl-1 border-l border-slate-900/10 dark:border-white/10">
                      <button
                        type="button"
                        onClick={() => adjustOffsetDays(-1)}
                        aria-label="Diminuir 1 dia"
                        className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/8 dark:hover:bg-white/10 transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustOffsetDays(1)}
                        aria-label="Aumentar 1 dia"
                        className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/8 dark:hover:bg-white/10 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Operation & Day Type */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <fieldset className="space-y-1.5">
                  <legend className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Operação
                  </legend>
                  <div className="liquid-well grid grid-cols-2 gap-1 p-1">
                    {(
                      [
                        { id: 'add', label: 'Somar (+)' },
                        { id: 'subtract', label: 'Subtrair (−)' },
                      ] as const
                    ).map((op) => (
                      <button
                        key={op.id}
                        type="button"
                        aria-pressed={operation === op.id}
                        onClick={() => setOperation(op.id)}
                        className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold transition-all ${
                          operation === op.id
                            ? 'bg-ibl-600 text-white shadow-glow-ibl'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        {op.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="space-y-1.5">
                  <legend className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Tipo de contagem
                  </legend>
                  <div className="liquid-well grid grid-cols-2 gap-1 p-1">
                    {(
                      [
                        { id: 'calendar', label: 'Dias corridos' },
                        { id: 'business', label: 'Dias úteis' },
                      ] as const
                    ).map((kind) => (
                      <button
                        key={kind.id}
                        type="button"
                        aria-pressed={dayType === kind.id}
                        onClick={() => setDayType(kind.id)}
                        className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold transition-all ${
                          dayType === kind.id
                            ? 'bg-ibl-600 text-white shadow-glow-ibl'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        {kind.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>

              {/* Quick Offset Presets */}
              <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Atalhos de dias:
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {OFFSET_SHORTCUTS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setOffsetDaysText(String(d))}
                      className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-mono font-semibold transition-all ${
                        offsetDays === d
                          ? 'bg-ibl-600 text-white shadow-sm'
                          : 'liquid-btn text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </form>

        {/* Right Results Card (5 cols) */}
        <section
          aria-label="Resultado da calculadora de dias"
          className="lg:col-span-5 liquid-glass p-4 sm:p-7 space-y-5 min-w-0"
        >
          {mode === 'diff' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-300">
                  Total do Período
                </h2>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${directionBadge.className}`}
                >
                  {directionBadge.label}
                </span>
              </div>

              <div>
                <div className="text-[clamp(2rem,1.35rem+3vw,2.7rem)] leading-none font-extrabold font-mono tabular-nums-strict tracking-tight text-slate-950 dark:text-white">
                  {diffResult.totalDays} {diffResult.totalDays === 1 ? 'dia' : 'dias'}
                </div>
                <p className="mt-2.5 text-sm text-slate-700 dark:text-slate-200 font-medium">
                  Equivalente a{' '}
                  <strong className="text-ibl-600 dark:text-ibl-400 font-bold">
                    {formatCalendarBreakdownPT(diffResult.calendarBreakdown)}
                  </strong>
                </p>
                <p className="mt-1 text-xs font-mono tabular-nums-strict text-slate-500 dark:text-slate-400">
                  {formatDateBR(diffResult.startDate)} → {formatDateBR(diffResult.endDate)}
                </p>
              </div>

              <div className="liquid-well p-4 text-xs space-y-2 font-mono tabular-nums-strict">
                <div className="text-slate-500 dark:text-slate-400 text-[11px] font-sans font-semibold uppercase tracking-wider">
                  Detalhamento do Intervalo
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-slate-700 dark:text-slate-300">
                  <span className="font-sans">Semanas:</span>
                  <span className="font-bold text-slate-950 dark:text-white">
                    {diffResult.weeks} sem. e {diffResult.remainingDaysAfterWeeks}d
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-slate-700 dark:text-slate-300">
                  <span className="font-sans">Dias úteis (Seg–Sex):</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {diffResult.businessDays} dias
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-slate-700 dark:text-slate-300">
                  <span className="font-sans">Fins de semana (Sáb/Dom):</span>
                  <span className="font-bold text-amber-700 dark:text-amber-300">
                    {diffResult.weekendDays} dias
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-900/10 dark:border-white/10 text-slate-700 dark:text-slate-300">
                  <span className="font-sans">Meses comerciais (30d):</span>
                  <span className="font-bold text-slate-950 dark:text-white">
                    {diffResult.commercialMonths.toFixed(2).replace('.', ',')} meses
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-300">
                  Data Resultante
                </h2>
                <span
                  className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                    offsetResult.isResultWeekend
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-800 dark:text-amber-300'
                      : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  {offsetResult.isResultWeekend ? 'Fim de semana' : 'Dia útil'}
                </span>
              </div>

              <div>
                <div className="text-[clamp(1.9rem,1.25rem+3vw,2.55rem)] leading-none font-extrabold font-mono tabular-nums-strict tracking-tight text-slate-950 dark:text-white">
                  {formatDateBR(offsetResult.resultDate)}
                </div>
                <p className="mt-2.5 text-sm text-slate-700 dark:text-slate-200 font-medium capitalize">
                  {formatDateFullBR(offsetResult.resultDate)}
                </p>
              </div>

              <div className="liquid-well p-4 text-xs space-y-2 font-mono tabular-nums-strict">
                <div className="text-slate-500 dark:text-slate-400 text-[11px] font-sans font-semibold uppercase tracking-wider">
                  Resumo do Cálculo
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-slate-700 dark:text-slate-300">
                  <span className="font-sans">Data base:</span>
                  <span className="font-bold text-slate-950 dark:text-white">
                    {formatDateBR(offsetResult.baseDate)}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-slate-700 dark:text-slate-300">
                  <span className="font-sans">Operação:</span>
                  <span className="font-bold text-ibl-600 dark:text-ibl-400">
                    {offsetResult.operation === 'add' ? '+' : '−'} {offsetResult.amount}{' '}
                    {offsetResult.dayType === 'business' ? 'úteis' : 'corridos'}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-slate-700 dark:text-slate-300">
                  <span className="font-sans">Total em dias corridos:</span>
                  <span className="font-bold text-slate-950 dark:text-white">
                    {offsetResult.calendarDays} dias
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-900/10 dark:border-white/10 text-slate-700 dark:text-slate-300">
                  <span className="font-sans">Úteis / Fins de semana:</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {offsetResult.businessDays}d / {offsetResult.weekendDays}d
                  </span>
                </div>
              </div>
            </>
          )}

          <WhatsAppActions message={whatsappMessage} onShowToast={onShowToast} />
        </section>
      </div>
    </div>
  );
};
