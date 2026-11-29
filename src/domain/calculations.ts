/**
 * Pure domain calculations for IBL Fibra contract fine and debt renegotiation.
 * Pure functions: deterministic, zero side-effects, fully testable.
 */
import { diffInDays, addDaysToDate } from '../utils/dateUtils.ts';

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
