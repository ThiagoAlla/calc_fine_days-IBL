/**
 * Pure domain calculations for IBL Fibra contract fine and debt renegotiation.
 * Pure functions: deterministic, zero side-effects, fully testable.
 */
import {
  diffInDays,
  addDaysToDate,
  parseLocalDate,
  formatToISODate,
} from '../utils/dateUtils.ts';

export interface FidelityFineInput {
  mode: 'endDate' | 'consumedDays' | 'startDate';
  calcDate: string;
  endDate?: string;
  startDate?: string;
  consumedDays?: number;
  baseFine: number;
  totalFidelityDays: number;
}

export interface FidelityFineResult {
  remainingDays: number;
  completedDays: number;
  dailyRate: number;
  totalFine: number;
  percentageCompleted: number;
  isFidelityActive: boolean;
  effectiveStartDate: string;
  effectiveEndDate: string;
}

export function roundToTwo(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/**
 * Calculates contract fidelity termination fine.
 * Formula: (baseFine / totalFidelityDays) * remainingDays
 */
export function calculateFidelityFine(input: FidelityFineInput): FidelityFineResult {
  const baseFine = Math.max(0, input.baseFine);
  const totalDays = Math.max(1, input.totalFidelityDays);
  const dailyRate = baseFine / totalDays;

  let remDays = 0;
  let compDays = 0;
  let effectiveEnd = input.endDate || input.calcDate;
  let effectiveStart = input.startDate || input.calcDate;

  if (input.mode === 'endDate') {
    const diff = diffInDays(input.calcDate, input.endDate || input.calcDate);
    remDays = Math.max(0, diff);
    compDays = Math.max(0, totalDays - remDays);
    effectiveStart = addDaysToDate(input.endDate || input.calcDate, -totalDays);
  } else if (input.mode === 'consumedDays') {
    const consumed = Math.max(0, input.consumedDays || 0);
    compDays = Math.min(totalDays, consumed);
    remDays = Math.max(0, totalDays - compDays);
    effectiveStart = addDaysToDate(input.calcDate, -compDays);
    effectiveEnd = addDaysToDate(input.calcDate, remDays);
  } else {
    effectiveEnd = addDaysToDate(input.startDate || input.calcDate, totalDays);
    const diff = diffInDays(input.calcDate, effectiveEnd);
    remDays = Math.max(0, diff);
    compDays = Math.max(0, totalDays - remDays);
  }

  const rawTotalFine = remDays > 0 ? dailyRate * remDays : 0;
  const totalFine = roundToTwo(rawTotalFine);
  const percentageCompleted = Math.min(100, Math.max(0, (compDays / totalDays) * 100));

  return {
    remainingDays: remDays,
    completedDays: compDays,
    dailyRate,
    totalFine,
    percentageCompleted,
    isFidelityActive: remDays > 0,
    effectiveStartDate: effectiveStart,
    effectiveEndDate: effectiveEnd,
  };
}

export interface NegotiationDebtInput {
  monthlyFee: number;
  dueDate: string;
  blockDate: string;
  negotiationDate: string;
  nextDueDate: string;
}

export interface NegotiationDebtResult {
  proportionalDays: number;
  lateDays: number;
  proportionalValue: number;
  fineValue: number;
  interestValue: number;
  nextProportionalDays: number;
  nextProportionalValue: number;
  subtotalBlocked: number;
  total: number;
}

/**
 * Calculates debt renegotiation based on IBL spreadsheet formula:
 * - Proportional usage until signal block: (monthlyFee / 30) * proportionalDays
 * - Moratory fine: 2%
 * - Moratory interest: 0.033% / day * lateDays
 * - Proportional next cycle until nextDueDate
 */
export function calculateNegotiationDebt(input: NegotiationDebtInput): NegotiationDebtResult {
  const fee = Math.max(0, input.monthlyFee);
  const proportionalDays = Math.max(0, diffInDays(input.dueDate, input.blockDate));
  const lateDays = Math.max(0, diffInDays(input.dueDate, input.negotiationDate));

  const proportionalValue = roundToTwo((fee / 30) * proportionalDays);
  const fineValue = roundToTwo((fee / 100) * 2);
  const interestValue = roundToTwo((fee / 100) * 0.033 * lateDays);
  const subtotalBlocked = roundToTwo(proportionalValue + fineValue + interestValue);

  const nextProportionalDays = Math.max(0, diffInDays(input.negotiationDate, input.nextDueDate));
  const nextProportionalValue = roundToTwo((fee / 30) * nextProportionalDays);
  const total = roundToTwo(subtotalBlocked + nextProportionalValue);

  return {
    proportionalDays,
    lateDays,
    proportionalValue,
    fineValue,
    interestValue,
    nextProportionalDays,
    nextProportionalValue,
    subtotalBlocked,
    total,
  };
}

/**
 * Boundary Input Sanitization
 */
export function sanitizeMoney(raw: string): number {
  if (!raw) return 0;
  const normalized = raw.trim().replace(',', '.').replace(/[^0-9.-]/g, '');
  const parsed = parseFloat(normalized);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
}

export function sanitizePositiveInt(raw: string, minValue: number = 1): number {
  if (!raw) return minValue;
  const trimmed = raw.trim();
  if (trimmed.startsWith('-')) return minValue;
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return minValue;
  const parsed = parseInt(digits, 10);
  return Number.isFinite(parsed) ? Math.max(minValue, parsed) : minValue;
}

export type DaysDirection = 'forward' | 'same' | 'backward';
export type DateOffsetOperation = 'add' | 'subtract';
export type DayCountType = 'calendar' | 'business';

export interface CalendarBreakdown {
  years: number;
  months: number;
  days: number;
}

export interface DaysDifferenceInput {
  startDate: string;
  endDate: string;
  includeStartDay?: boolean;
}

export interface DaysDifferenceResult {
  startDate: string;
  endDate: string;
  signedDays: number;
  totalDays: number;
  direction: DaysDirection;
  weeks: number;
  remainingDaysAfterWeeks: number;
  businessDays: number;
  weekendDays: number;
  commercialMonths: number;
  calendarBreakdown: CalendarBreakdown;
}

export interface DateOffsetInput {
  baseDate: string;
  amount: number;
  operation: DateOffsetOperation;
  dayType: DayCountType;
}

export interface DateOffsetResult {
  baseDate: string;
  resultDate: string;
  amount: number;
  operation: DateOffsetOperation;
  dayType: DayCountType;
  calendarDays: number;
  businessDays: number;
  weekendDays: number;
  direction: DaysDirection;
  isResultWeekend: boolean;
}

function isWeekendDow(dow: number): boolean {
  return dow === 0 || dow === 6;
}

function countWeekdaysFromDow(startDow: number, count: number): {
  businessDays: number;
  weekendDays: number;
} {
  if (count <= 0) return { businessDays: 0, weekendDays: 0 };
  const fullWeeks = Math.floor(count / 7);
  let businessDays = fullWeeks * 5;
  const rem = count % 7;
  for (let i = 0; i < rem; i++) {
    if (!isWeekendDow((startDow + i) % 7)) {
      businessDays++;
    }
  }
  return { businessDays, weekendDays: count - businessDays };
}

function addMonthsClampedISO(iso: string, monthsToAdd: number): string {
  const base = parseLocalDate(iso);
  const totalMonths = base.getFullYear() * 12 + base.getMonth() + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(base.getDate(), lastDayOfTargetMonth);
  return formatToISODate(new Date(targetYear, targetMonth, clampedDay, 12, 0, 0, 0));
}

function computeCalendarBreakdown(earlierISO: string, laterISO: string): CalendarBreakdown {
  if (diffInDays(earlierISO, laterISO) <= 0) {
    return { years: 0, months: 0, days: 0 };
  }
  const earlier = parseLocalDate(earlierISO);
  const later = parseLocalDate(laterISO);
  let totalMonths =
    (later.getFullYear() - earlier.getFullYear()) * 12 + (later.getMonth() - earlier.getMonth());
  let anchorISO = addMonthsClampedISO(earlierISO, totalMonths);

  if (diffInDays(anchorISO, laterISO) < 0) {
    totalMonths -= 1;
    anchorISO = addMonthsClampedISO(earlierISO, totalMonths);
  }

  const days = Math.max(0, diffInDays(anchorISO, laterISO));
  return {
    years: Math.floor(totalMonths / 12),
    months: totalMonths % 12,
    days,
  };
}

function addBusinessDaysISO(baseISO: string, businessDays: number, operation: DateOffsetOperation): string {
  if (businessDays <= 0) return baseISO;
  let currentISO = baseISO;
  let remaining = businessDays;
  const dow = parseLocalDate(currentISO).getDay();

  if (operation === 'add') {
    if (dow === 6) {
      currentISO = addDaysToDate(currentISO, 2);
      remaining -= 1;
    } else if (dow === 0) {
      currentISO = addDaysToDate(currentISO, 1);
      remaining -= 1;
    }
    const fullWeeks = Math.floor(remaining / 5);
    if (fullWeeks > 0) {
      currentISO = addDaysToDate(currentISO, fullWeeks * 7);
      remaining %= 5;
    }
    while (remaining > 0) {
      currentISO = addDaysToDate(currentISO, 1);
      if (!isWeekendDow(parseLocalDate(currentISO).getDay())) {
        remaining -= 1;
      }
    }
    return currentISO;
  }

  if (dow === 0) {
    currentISO = addDaysToDate(currentISO, -2);
    remaining -= 1;
  } else if (dow === 6) {
    currentISO = addDaysToDate(currentISO, -1);
    remaining -= 1;
  }
  const fullWeeks = Math.floor(remaining / 5);
  if (fullWeeks > 0) {
    currentISO = addDaysToDate(currentISO, -fullWeeks * 7);
    remaining %= 5;
  }
  while (remaining > 0) {
    currentISO = addDaysToDate(currentISO, -1);
    if (!isWeekendDow(parseLocalDate(currentISO).getDay())) {
      remaining -= 1;
    }
  }
  return currentISO;
}

/**
 * Pure calculation for the exclusive Days Calculator ("Entre Datas" mode).
 */
export function calculateDaysDifference(input: DaysDifferenceInput): DaysDifferenceResult {
  const signedDays = diffInDays(input.startDate, input.endDate);
  const absDiff = Math.abs(signedDays);
  const includeStart = Boolean(input.includeStartDay);
  const totalDays = includeStart ? absDiff + 1 : absDiff;

  const direction: DaysDirection =
    signedDays > 0 ? 'forward' : signedDays < 0 ? 'backward' : 'same';

  const earlierISO = signedDays >= 0 ? input.startDate : input.endDate;
  const laterISO = signedDays >= 0 ? input.endDate : input.startDate;
  const breakdownEndISO = includeStart ? addDaysToDate(laterISO, 1) : laterISO;

  const earlierDow = parseLocalDate(earlierISO).getDay();
  const countStartDow = includeStart ? earlierDow : (earlierDow + 1) % 7;
  const { businessDays, weekendDays } = countWeekdaysFromDow(countStartDow, totalDays);

  return {
    startDate: input.startDate,
    endDate: input.endDate,
    signedDays,
    totalDays,
    direction,
    weeks: Math.floor(totalDays / 7),
    remainingDaysAfterWeeks: totalDays % 7,
    businessDays,
    weekendDays,
    commercialMonths: roundToTwo(totalDays / 30),
    calendarBreakdown: computeCalendarBreakdown(earlierISO, breakdownEndISO),
  };
}

/**
 * Pure calculation for the exclusive Days Calculator ("Somar / Subtrair Dias" mode).
 */
export function calculateDateOffset(input: DateOffsetInput): DateOffsetResult {
  const amount = Math.max(0, Math.floor(Number.isFinite(input.amount) ? input.amount : 0));
  const resultDate =
    amount === 0
      ? input.baseDate
      : input.dayType === 'business'
      ? addBusinessDaysISO(input.baseDate, amount, input.operation)
      : addDaysToDate(input.baseDate, input.operation === 'add' ? amount : -amount);

  const signedDelta = diffInDays(input.baseDate, resultDate);
  const calendarDays = Math.abs(signedDelta);
  const direction: DaysDirection =
    signedDelta > 0 ? 'forward' : signedDelta < 0 ? 'backward' : 'same';

  // Forward crosses (baseDate, resultDate]; backward crosses [resultDate, baseDate)
  const countStartDow =
    signedDelta >= 0
      ? (parseLocalDate(input.baseDate).getDay() + 1) % 7
      : parseLocalDate(resultDate).getDay();
  const { businessDays, weekendDays } = countWeekdaysFromDow(countStartDow, calendarDays);
  const isResultWeekend = isWeekendDow(parseLocalDate(resultDate).getDay());

  return {
    baseDate: input.baseDate,
    resultDate,
    amount,
    operation: input.operation,
    dayType: input.dayType,
    calendarDays,
    businessDays,
    weekendDays,
    direction,
    isResultWeekend,
  };
}
