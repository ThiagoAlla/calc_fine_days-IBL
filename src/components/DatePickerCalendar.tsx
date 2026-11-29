import React, { useState, useRef, useEffect, useId } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  parseLocalDate,
  formatToISODate,
  formatDateBR,
  getTodayISO,
  addDaysToDate,
  addMonthsToDate,
} from '../utils/dateUtils';

interface DatePickerCalendarProps {
  label?: string;
  value: string; // ISO format 'YYYY-MM-DD'
  onChange: (value: string) => void;
  presets?: Array<{ label: string; offsetDays?: number; offsetMonths?: number; isToday?: boolean }>;
  className?: string;
  align?: 'left' | 'right';
}

export const DatePickerCalendar: React.FC<DatePickerCalendarProps> = ({
  label,
  value,
  onChange,
  presets = [
    { label: 'Hoje', isToday: true },
    { label: '-30d', offsetDays: -30 },
    { label: '-6m', offsetMonths: -6 },
    { label: '-1a', offsetMonths: -12 },
    { label: '+30d', offsetDays: 30 },
  ],
  className = '',
  align = 'left',
}) => {
  const controlId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(align === 'right');
  const containerRef = useRef<HTMLDivElement>(null);

  const currentDate = parseLocalDate(value || getTodayISO());
  const [viewYear, setViewYear] = useState(currentDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(currentDate.getMonth());

  useEffect(() => {
    if (value) {
      const d = parseLocalDate(value);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
  }, [value]);

  useEffect(() => {
    if (!isOpen) return;

    // Viewport collision check so popover never clips on the right edge
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const willOverflowRight = rect.left + 292 > window.innerWidth - 12;
      setAlignRight(align === 'right' || willOverflowRight);
    }

    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, align]);

  const monthNames = [
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
  ];
  const daysOfWeek = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const prevMonthDays = getDaysInMonth(viewYear, viewMonth - 1);
  const currentMonthDays = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfMonth(viewYear, viewMonth);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = (day: number) => {
    const selected = new Date(viewYear, viewMonth, day, 12, 0, 0);
    onChange(formatToISODate(selected));
    setIsOpen(false);
  };

  const handleApplyPreset = (preset: {
    label: string;
    offsetDays?: number;
    offsetMonths?: number;
    isToday?: boolean;
  }) => {
    let targetISO = getTodayISO();
    if (preset.isToday) {
      targetISO = getTodayISO();
    } else if (preset.offsetDays !== undefined) {
      targetISO = addDaysToDate(getTodayISO(), preset.offsetDays);
    } else if (preset.offsetMonths !== undefined) {
      targetISO = addMonthsToDate(getTodayISO(), preset.offsetMonths);
    }
    onChange(targetISO);
    setIsOpen(false);
  };

  const todayISO = getTodayISO();
  const yearOptions: number[] = [];
  const startYear = new Date().getFullYear() - 8;
  const endYear = new Date().getFullYear() + 4;
  for (let y = startYear; y <= endYear; y++) {
    yearOptions.push(y);
  }

  return (
    <div className={`relative flex flex-col ${className}`} ref={containerRef}>
      {label && (
        <label
          htmlFor={controlId}
          className="text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1.5"
        >
          {label}
        </label>
      )}

      <button
        id={controlId}
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => setIsOpen(!isOpen)}
        className={`liquid-field w-full flex items-center justify-between px-3.5 min-h-[44px] text-sm font-mono tabular-nums-strict ${
          isOpen ? 'ring-2 ring-ibl-500/30 border-ibl-500' : ''
        }`}
      >
        <span>{value ? formatDateBR(value) : 'Selecionar'}</span>
        <CalendarIcon className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label={label ? `Calendário: ${label}` : 'Selecionar data'}
          className={`liquid-popover absolute z-50 top-full mt-2 w-[288px] max-w-[calc(100vw-2rem)] p-3.5 rounded-2xl ${
            alignRight ? 'right-0' : 'left-0'
          }`}
        >
          {/* Month / Year Controls */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Mês anterior"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5">
              <select
                aria-label="Mês"
                value={viewMonth}
                onChange={(e) => setViewMonth(Number(e.target.value))}
                className="bg-transparent text-slate-900 dark:text-slate-100 text-xs font-semibold px-1.5 py-1 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/10 cursor-pointer"
              >
                {monthNames.map((name, idx) => (
                  <option key={name} value={idx}>
                    {name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Ano"
                value={viewYear}
                onChange={(e) => setViewYear(Number(e.target.value))}
                className="bg-transparent text-slate-900 dark:text-slate-100 text-xs font-semibold font-mono px-1.5 py-1 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/10 cursor-pointer"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Próximo mês"
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Days of Week */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
            {daysOfWeek.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: firstDay }).map((_, idx) => (
              <div
                key={`prev-${idx}`}
                className="h-8 text-xs text-slate-400/50 dark:text-slate-600 flex items-center justify-center"
              >
                {prevMonthDays - firstDay + idx + 1}
              </div>
            ))}

            {Array.from({ length: currentMonthDays }).map((_, idx) => {
              const dayNum = idx + 1;
              const dateObj = new Date(viewYear, viewMonth, dayNum, 12, 0, 0);
              const iso = formatToISODate(dateObj);
              const isSelected = iso === value;
              const isToday = iso === todayISO;

              return (
                <button
                  type="button"
                  key={`curr-${dayNum}`}
                  onClick={() => handleSelectDay(dayNum)}
                  className={`h-8 w-8 mx-auto rounded-xl text-xs font-mono tabular-nums-strict transition-colors flex items-center justify-center ${
                    isSelected
                      ? 'bg-ibl-600 text-white font-bold shadow-glow-ibl'
                      : isToday
                      ? 'text-ibl-600 dark:text-ibl-400 font-bold border border-ibl-500/40 bg-ibl-500/10'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-900/8 dark:hover:bg-white/10'
                  }`}
                >
                  {dayNum}
                </button>
              );
            })}
          </div>

          {/* Presets */}
          {presets.length > 0 && (
            <div className="mt-3 pt-2.5 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-1">
              {presets.map((preset) => (
                <button
                  type="button"
                  key={preset.label}
                  onClick={() => handleApplyPreset(preset)}
                  className="text-[11px] font-medium px-2 py-1 rounded-lg bg-slate-900/5 dark:bg-white/8 text-slate-600 dark:text-slate-300 hover:bg-ibl-600 hover:text-white transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
