import React, { useState, useMemo, useId } from 'react';
import { RotateCcw } from 'lucide-react';
import { DatePickerCalendar } from './DatePickerCalendar';
import { WhatsAppActions } from './WhatsAppActions';
import { diffInDays, addDaysToDate, getTodayISO } from '../utils/dateUtils';
import { formatBRL, generateNegotiationWhatsAppMessage } from '../utils/formatters';
import { NegotiationItem } from '../types';
import { IBL_PLANS } from '../data/plans';

interface NegotiationCalculatorProps {
  onSaveToHistory: (item: Omit<NegotiationItem, 'id' | 'createdAt'>) => Promise<void> | void;
  onShowToast: (message: string, type?: 'success' | 'info' | 'warning') => void;
}

function parseMoneyInput(raw: string): number {
  const normalized = raw.replace(',', '.').replace(/[^0-9.]/g, '');
  const parsed = parseFloat(normalized);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

export const NegotiationCalculator: React.FC<NegotiationCalculatorProps> = ({
  onSaveToHistory,
  onShowToast,
}) => {
  const headingId = useId();
  const clientId = useId();
  const contractId = useId();
  const feeId = useId();

  const [clientName, setClientName] = useState('');
  const [contractNumber, setContractNumber] = useState('');

  const today = getTodayISO();
  const defaultDueDate = useMemo(() => addDaysToDate(today, -33), [today]);
  const defaultBlockDate = useMemo(() => addDaysToDate(defaultDueDate, 15), [defaultDueDate]);
  const defaultNextDueDate = useMemo(() => addDaysToDate(today, 22), [today]);

  const [dueDate, setDueDate] = useState<string>(defaultDueDate);
  const [blockDate, setBlockDate] = useState<string>(defaultBlockDate);
  const [negotiationDate, setNegotiationDate] = useState<string>(today);
  const [monthlyFeeText, setMonthlyFeeText] = useState<string>(
    IBL_PLANS[0].price.toFixed(2).replace('.', ',')
  );
  const [nextDueDate, setNextDueDate] = useState<string>(defaultNextDueDate);

  const monthlyFee = useMemo(() => parseMoneyInput(monthlyFeeText), [monthlyFeeText]);

  const calc = useMemo(() => {
    const proportionalDays = Math.max(0, diffInDays(dueDate, blockDate));
    const lateDays = Math.max(0, diffInDays(dueDate, negotiationDate));
    const proportionalValue = (monthlyFee / 30) * proportionalDays;
    const fineValue = (monthlyFee / 100) * 2;
    const interestValue = (monthlyFee / 100) * 0.033 * lateDays;
    const subtotalBlocked = proportionalValue + fineValue + interestValue;
    const nextProportionalDays = Math.max(0, diffInDays(negotiationDate, nextDueDate));
    const nextProportionalValue = (monthlyFee / 30) * nextProportionalDays;
    const total = subtotalBlocked + nextProportionalValue;

    return {
      proportionalDays,
      lateDays,
      proportionalValue,
      fineValue,
      interestValue,
      nextProportionalDays,
      nextProportionalValue,
      total,
    };
  }, [dueDate, blockDate, negotiationDate, monthlyFee, nextDueDate]);

  const whatsappMessage = useMemo(
    () =>
      generateNegotiationWhatsAppMessage({
        monthlyFee,
        proportionalDays: calc.proportionalDays,
        proportionalValue: calc.proportionalValue,
        fineValue: calc.fineValue,
        interestValue: calc.interestValue,
        lateDays: calc.lateDays,
        nextProportionalDays: calc.nextProportionalDays,
        nextPeriodValue: calc.nextProportionalValue,
        total: calc.total,
        clientName,
        contractNumber,
      }),
    [monthlyFee, calc, clientName, contractNumber]
  );

  const handleSaveToHistory = async () => {
    await onSaveToHistory({
      clientName: clientName.trim() || 'Cliente Renegociação',
      contractNumber: contractNumber.trim() || undefined,
      type: 'negotiation',
      date: negotiationDate,
      details: {
        monthlyFee,
        daysCount: calc.lateDays,
        fineAmount: calc.fineValue,
        interestAmount: calc.interestValue,
        proportionalAmount: calc.proportionalValue + calc.nextProportionalValue,
        totalAmount: calc.total,
        summaryText: `Proporcional: ${calc.proportionalDays}d bloqueio + ${calc.nextProportionalDays}d próx. ciclo (Mensalidade ${formatBRL(monthlyFee)})`,
      },
      status: 'em_negociacao',
    });
    onShowToast('Renegociação salva no banco SQLite!', 'success');
  };

  const handleReset = () => {
    setDueDate(defaultDueDate);
    setBlockDate(defaultBlockDate);
    setNegotiationDate(today);
    setMonthlyFeeText(IBL_PLANS[0].price.toFixed(2).replace('.', ','));
    setNextDueDate(defaultNextDueDate);
    setClientName('');
    setContractNumber('');
    onShowToast('Renegociação restaurada para os padrões.', 'info');
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Inputs Card (7 cols) */}
        <form
          aria-labelledby={headingId}
          onSubmit={(e) => e.preventDefault()}
          className="lg:col-span-7 liquid-glass p-5 sm:p-7 space-y-5"
        >
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-900/10 dark:border-white/10">
            <div>
              <h1
                id={headingId}
                className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white"
              >
                Renegociação de Débito
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Proporcional de uso, multa moratória (2%), juros (0,033%/dia) e próximo ciclo
              </p>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="liquid-btn px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar</span>
            </button>
          </div>

          {/* Client, Contract & Fee */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label
                htmlFor={clientId}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1.5"
              >
                Cliente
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
                Contrato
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

            <div>
              <label
                htmlFor={feeId}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1.5"
              >
                Mensalidade
              </label>
              <div className="liquid-field flex items-center px-3.5 min-h-[44px] gap-2">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 select-none shrink-0">
                  R$
                </span>
                <input
                  id={feeId}
                  name="monthlyFee"
                  type="text"
                  inputMode="decimal"
                  value={monthlyFeeText}
                  onChange={(e) => setMonthlyFeeText(e.target.value.replace(/[^0-9.,]/g, ''))}
                  onBlur={() => setMonthlyFeeText(monthlyFee.toFixed(2).replace('.', ','))}
                  className="w-full min-w-0 bg-transparent text-sm font-mono font-bold tabular-nums-strict focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Official IBL Plans Quick Picker */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 block">
              Planos IBL Fibra
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {IBL_PLANS.map((plan) => {
                const isSelected = Math.abs(monthlyFee - plan.price) < 0.005;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setMonthlyFeeText(plan.price.toFixed(2).replace('.', ','))}
                    className={`py-2.5 px-3 rounded-2xl text-left transition-all duration-200 ${
                      isSelected
                        ? 'bg-ibl-600 text-white shadow-glow-ibl border border-ibl-400/50'
                        : 'liquid-well text-slate-700 dark:text-slate-200 hover:border-ibl-500/40'
                    }`}
                  >
                    <div className="text-[11px] font-bold truncate">{plan.name}</div>
                    <div
                      className={`text-[10px] ${
                        isSelected ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {plan.speed}
                    </div>
                    <div className="text-xs font-mono font-bold tabular-nums-strict mt-1">
                      {formatBRL(plan.price)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            <DatePickerCalendar label="Vencimento" value={dueDate} onChange={setDueDate} />
            <DatePickerCalendar label="Data de bloqueio" value={blockDate} onChange={setBlockDate} />
            <DatePickerCalendar
              label="Data da negociação"
              value={negotiationDate}
              onChange={setNegotiationDate}
            />
            <DatePickerCalendar
              label="Próximo vencimento"
              value={nextDueDate}
              onChange={setNextDueDate}
            />
          </div>
        </form>

        {/* Right Results Card (5 cols) */}
        <section
          aria-label="Resultado da renegociação"
          className="lg:col-span-5 liquid-glass p-5 sm:p-7 space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-300">
              Total da Renegociação
            </h2>
            <span className="text-[11px] font-mono tabular-nums-strict font-semibold px-2.5 py-1 rounded-full bg-fiber-500/15 border border-fiber-500/30 text-sky-800 dark:text-sky-300">
              {calc.lateDays}d atraso
            </span>
          </div>

          <div>
            <div className="text-4xl sm:text-[2.6rem] leading-none font-extrabold font-mono tabular-nums-strict tracking-tight text-slate-950 dark:text-white">
              {formatBRL(calc.total)}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-2">
              Mensalidade base: <strong className="font-mono">{formatBRL(monthlyFee)}</strong>
            </p>
          </div>

          {/* Breakdown Well */}
          <div className="liquid-well p-4 space-y-2 text-xs">
            <div className="text-slate-500 dark:text-slate-400 text-[11px] font-semibold uppercase tracking-wider mb-1">
              Detalhamento dos Valores
            </div>
            <div className="flex justify-between gap-2 text-slate-700 dark:text-slate-300">
              <span>Proporcional até bloqueio ({calc.proportionalDays}d)</span>
              <span className="font-mono font-semibold tabular-nums-strict text-slate-950 dark:text-white">
                {formatBRL(calc.proportionalValue)}
              </span>
            </div>
            <div className="flex justify-between gap-2 text-slate-700 dark:text-slate-300">
              <span>Multa moratória (2%)</span>
              <span className="font-mono font-semibold tabular-nums-strict text-slate-950 dark:text-white">
                {formatBRL(calc.fineValue)}
              </span>
            </div>
            <div className="flex justify-between gap-2 text-slate-700 dark:text-slate-300">
              <span>Juros de mora (0,033%/d)</span>
              <span className="font-mono font-semibold tabular-nums-strict text-slate-950 dark:text-white">
                {formatBRL(calc.interestValue)}
              </span>
            </div>
            <div className="flex justify-between gap-2 pt-2 border-t border-slate-900/10 dark:border-white/10 text-slate-700 dark:text-slate-300">
              <span>Próximo ciclo ({calc.nextProportionalDays}d)</span>
              <span className="font-mono font-bold tabular-nums-strict text-emerald-700 dark:text-emerald-400">
                {formatBRL(calc.nextProportionalValue)}
              </span>
            </div>
          </div>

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
