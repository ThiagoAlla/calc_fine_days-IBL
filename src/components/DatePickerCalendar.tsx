import React, {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  useId,
} from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  parseLocalDate,
  formatToISODate,
  formatDateBR,
  getTodayISO,
  addDaysToDate,
  addMonthsToDate,
} from '../utils/dateUtils';

export interface DatePreset {
  label: string;
  offsetDays?: number;
  offsetMonths?: number;
  isToday?: boolean;
}

interface DatePickerCalendarProps {
  label?: string;
  value: string; // ISO format 'YYYY-MM-DD'
  onChange: (value: string) => void;
  presets?: DatePreset[];
  className?: string;
  align?: 'left' | 'right';
}

const MONTH_NAMES = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];
const DAYS_OF_WEEK = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const DEFAULT_PRESETS: DatePreset[] = [
  { label: 'Hoje', isToday: true },
  { label: '-30d', offsetDays: -30 },
  { label: '-6m', offsetMonths: -6 },
  { label: '-1a', offsetMonths: -12 },
  { label: '+30d', offsetDays: 30 },
];

const MOBILE_MEDIA_QUERY = '(max-width: 767px), (max-height: 500px)';
const VIEWPORT_MARGIN = 12;
const POPOVER_GAP = 8;

interface DesktopPosition {
  top: number;
  left: number;
  ready: boolean;
}

function getIsMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

function isPointerOutsideElement(e: PointerEvent, el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}

export const DatePickerCalendar: React.FC<DatePickerCalendarProps> = ({
  label,
  value,
  onChange,
  presets = DEFAULT_PRESETS,
  className = '',
  align = 'left',
}) => {
  const controlId = useId();
  const dialogTitleId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const [isMobile, setIsMobile] = useState<boolean>(() => getIsMobileViewport());
  const [desktopPos, setDesktopPos] = useState<DesktopPosition>({
    top: 0,
    left: 0,
    ready: false,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const currentDate = parseLocalDate(value || getTodayISO());
  const [viewYear, setViewYear] = useState(currentDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(currentDate.getMonth());

  // Sync displayed calendar month/year whenever value changes externally
  useEffect(() => {
    if (value) {
      const d = parseLocalDate(value);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
  }, [value]);

  // Track mobile vs desktop viewport changes
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY);
    const handleChange = (e: MediaQueryListEvent) => {
      setIsMobile(e.matches);
      setIsOpen(false);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Open/close native <dialog> via showModal() on mobile viewports (Top Layer)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && isMobile) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen, isMobile]);

  // Listen for native <dialog> close (Esc, mobile back gesture, closedby="any")
  // + Safari fallback for light-dismiss when HTMLDialogElement.prototype.closedBy is missing
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isMobile) return;

    const handleClose = () => {
      setIsOpen(false);
    };
    dialog.addEventListener('close', handleClose);

    const supportsClosedBy =
      typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;

    let pressedOutside = false;
    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isPointerOutsideElement(e, dialog);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isPointerOutsideElement(e, dialog)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    if (!supportsClosedBy) {
      dialog.addEventListener('pointerdown', handlePointerDown);
      dialog.addEventListener('pointerup', handlePointerUp);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('pointerdown', handlePointerDown);
        dialog.removeEventListener('pointerup', handlePointerUp);
      }
    };
  }, [isMobile]);

  // Compute viewport-aware fixed position for desktop portal (auto-flip above/below + clamp)
  const updateDesktopPosition = useCallback(() => {
    const trigger = triggerRef.current;
    const popover = popoverRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const popWidth = popover?.offsetWidth || 304;
    const popHeight = popover?.offsetHeight || 348;
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    const spaceBelow = viewportH - rect.bottom - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - VIEWPORT_MARGIN;

    let top =
      spaceBelow >= popHeight + POPOVER_GAP || spaceBelow >= spaceAbove
        ? rect.bottom + POPOVER_GAP
        : rect.top - popHeight - POPOVER_GAP;

    top = Math.max(VIEWPORT_MARGIN, Math.min(top, viewportH - popHeight - VIEWPORT_MARGIN));

    let left = align === 'right' ? rect.right - popWidth : rect.left;
    if (left + popWidth > viewportW - VIEWPORT_MARGIN) {
      left = rect.right - popWidth;
    }
    left = Math.max(VIEWPORT_MARGIN, Math.min(left, viewportW - popWidth - VIEWPORT_MARGIN));

    setDesktopPos({ top, left, ready: true });
  }, [align]);

  useLayoutEffect(() => {
    if (!isOpen || isMobile) return;
    updateDesktopPosition();
  }, [isOpen, isMobile, viewMonth, viewYear, updateDesktopPosition]);

  // Desktop outside-click, Escape, scroll & resize repositioning
  useEffect(() => {
    if (!isOpen || isMobile) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    window.addEventListener('resize', updateDesktopPosition);
    window.addEventListener('scroll', updateDesktopPosition, true);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('resize', updateDesktopPosition);
      window.removeEventListener('scroll', updateDesktopPosition, true);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isMobile, updateDesktopPosition]);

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

  const handleApplyPreset = (preset: DatePreset) => {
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
  const baseYear = new Date().getFullYear();
  const minYear = Math.min(baseYear - 15, viewYear - 2);
  const maxYear = Math.max(baseYear + 10, viewYear + 2);
  const yearOptions: number[] = [];
  for (let y = minYear; y <= maxYear; y++) {
    yearOptions.push(y);
  }

  const calendarBody = (
    <>
      {/* Month / Year Controls */}
      <div className="flex items-center justify-between gap-1 mb-3">
        <button
          type="button"
          onClick={handlePrevMonth}
          aria-label="Mês anterior"
          className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="Mês"
            value={viewMonth}
            onChange={(e) => setViewMonth(Number(e.target.value))}
            className="bg-slate-900/5 dark:bg-white/8 text-slate-900 dark:text-slate-100 text-xs font-semibold px-2.5 min-h-[38px] sm:min-h-[32px] rounded-xl hover:bg-slate-900/10 dark:hover:bg-white/14 cursor-pointer"
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx} className="bg-white dark:bg-slate-900">
                {name}
              </option>
            ))}
          </select>

          <select
            aria-label="Ano"
            value={viewYear}
            onChange={(e) => setViewYear(Number(e.target.value))}
            className="bg-slate-900/5 dark:bg-white/8 text-slate-900 dark:text-slate-100 text-xs font-semibold font-mono px-2.5 min-h-[38px] sm:min-h-[32px] rounded-xl hover:bg-slate-900/10 dark:hover:bg-white/14 cursor-pointer"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y} className="bg-white dark:bg-slate-900">
                {y}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          aria-label="Próximo mês"
          className="min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Days of Week */}
      <div className="grid grid-cols-7 gap-1 text-center mb-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
        {DAYS_OF_WEEK.map((d, i) => (
          <span key={i} className="py-1">
            {d}
          </span>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {Array.from({ length: firstDay }).map((_, idx) => (
          <div
            key={`prev-${idx}`}
            className="min-h-[40px] sm:min-h-[34px] text-xs text-slate-400/50 dark:text-slate-600 flex items-center justify-center select-none"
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
              aria-pressed={isSelected}
              aria-label={`${dayNum} de ${MONTH_NAMES[viewMonth]} de ${viewYear}`}
              className={`min-h-[40px] sm:min-h-[34px] w-full rounded-xl text-xs font-mono tabular-nums-strict transition-colors flex items-center justify-center ${
                isSelected
                  ? 'bg-ibl-600 text-white font-bold shadow-glow-ibl'
                  : isToday
                  ? 'text-ibl-600 dark:text-ibl-400 font-bold border border-ibl-500/40 bg-ibl-500/10'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-900/8 dark:hover:bg-white/10 active:bg-slate-900/12 dark:active:bg-white/15'
              }`}
            >
              {dayNum}
            </button>
          );
        })}
      </div>

      {/* Presets */}
      {presets.length > 0 && (
        <div className="mt-3 pt-2.5 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-1.5">
          {presets.map((preset) => (
            <button
              type="button"
              key={preset.label}
              onClick={() => handleApplyPreset(preset)}
              className="flex-1 min-w-[46px] min-h-[36px] sm:min-h-[30px] text-[11px] font-semibold px-2 py-1 rounded-xl bg-slate-900/5 dark:bg-white/8 text-slate-700 dark:text-slate-200 hover:bg-ibl-600 hover:text-white transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}
    </>
  );

  return (
    <div className={`relative flex flex-col min-w-0 ${className}`}>
      {label && (
        <label
          htmlFor={controlId}
          className="text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1.5"
        >
          {label}
        </label>
      )}

      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`liquid-field w-full flex items-center justify-between gap-2 px-3.5 min-h-[44px] text-sm font-mono tabular-nums-strict ${
          isOpen ? 'ring-2 ring-ibl-500/30 border-ibl-500' : ''
        }`}
      >
        <span className="truncate">{value ? formatDateBR(value) : 'Selecionar'}</span>
        <CalendarIcon
          aria-hidden="true"
          className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0"
        />
      </button>

      {/* Mobile Top-Layer Native <dialog> Modal (never clipped by cards or bottom dock) */}
      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        {...({ closedby: 'any' } as Record<string, string>)}
        className="liquid-popover liquid-calendar-dialog rounded-3xl p-4 text-slate-900 dark:text-slate-100"
      >
        <div className="flex items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-900/10 dark:border-white/10">
          <div className="min-w-0">
            <h1
              id={dialogTitleId}
              className="text-sm font-bold tracking-tight text-slate-900 dark:text-white leading-snug"
            >
              {label || 'Selecionar data'}
            </h1>
            <p className="text-[11px] font-mono tabular-nums-strict text-slate-500 dark:text-slate-400">
              Atual: {value ? formatDateBR(value) : '—'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label="Fechar calendário"
            className="min-w-[44px] min-h-[44px] rounded-2xl liquid-btn inline-flex items-center justify-center shrink-0 text-slate-700 dark:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {calendarBody}
      </dialog>

      {/* Desktop Top-Level Portal Popover (auto-flips above/below & escapes backdrop-filter stacking contexts) */}
      {isOpen &&
        !isMobile &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={label ? `Calendário: ${label}` : 'Selecionar data'}
            style={{
              position: 'fixed',
              top: `${desktopPos.top}px`,
              left: `${desktopPos.left}px`,
              visibility: desktopPos.ready ? 'visible' : 'hidden',
              maxHeight: 'calc(100dvh - 24px)',
            }}
            className="liquid-popover z-[60] w-[304px] max-w-[calc(100dvw-24px)] p-3.5 rounded-2xl overflow-y-auto overscroll-contain"
          >
            {calendarBody}
          </div>,
          document.body
        )}
    </div>
  );
};
