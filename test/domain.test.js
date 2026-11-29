import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFidelityFine,
  calculateNegotiationDebt,
  sanitizeMoney,
  sanitizePositiveInt,
} from '../src/domain/calculations.ts';

test('calculateFidelityFine - calculates exact fine, daily rate, and remaining days for endDate mode', () => {
  const result = calculateFidelityFine({
    mode: 'endDate',
    calcDate: '2026-11-28',
    endDate: '2027-05-27',
    baseFine: 500,
    totalFidelityDays: 365,
  });

  assert.equal(result.remainingDays, 180);
  assert.equal(result.completedDays, 185);
  assert.equal(result.isFidelityActive, true);
  assert.ok(Math.abs(result.dailyRate - 500 / 365) < 0.000001);
  // 180 * (500 / 365) = 246.575342... -> rounds to 246.58
  assert.equal(result.totalFine, 246.58);
  assert.ok(Math.abs(result.percentageCompleted - (185 / 365) * 100) < 0.1);
});

test('calculateFidelityFine - returns zero fine and inactive when remaining days is zero or negative', () => {
  const result = calculateFidelityFine({
    mode: 'endDate',
    calcDate: '2027-06-01',
    endDate: '2027-05-27',
    baseFine: 500,
    totalFidelityDays: 365,
  });

  assert.equal(result.remainingDays, 0);
  assert.equal(result.completedDays, 365);
  assert.equal(result.totalFine, 0);
  assert.equal(result.isFidelityActive, false);
  assert.equal(result.percentageCompleted, 100);
});

test('calculateFidelityFine - handles consumedDays mode correctly', () => {
  const result = calculateFidelityFine({
    mode: 'consumedDays',
    calcDate: '2026-11-28',
    consumedDays: 100,
    baseFine: 500,
    totalFidelityDays: 365,
  });

  assert.equal(result.completedDays, 100);
  assert.equal(result.remainingDays, 265);
  assert.equal(result.isFidelityActive, true);
  // 265 * (500 / 365) = 363.01369... -> 363.01
  assert.equal(result.totalFine, 363.01);
});

test('calculateNegotiationDebt - calculates proportional days, fine (2%), daily interest (0.033%) and next cycle', () => {
  const result = calculateNegotiationDebt({
    monthlyFee: 99.90,
    dueDate: '2026-10-08',
    blockDate: '2026-10-23', // 15 days
    negotiationDate: '2026-11-10', // 33 days late from due date
    nextDueDate: '2026-12-02', // 22 days next cycle
  });

  assert.equal(result.proportionalDays, 15);
  assert.equal(result.lateDays, 33);
  assert.equal(result.nextProportionalDays, 22);

  // Proportional: (99.90 / 30) * 15 = 49.95
  assert.equal(result.proportionalValue, 49.95);
  // Fine 2%: (99.90 * 0.02) = 1.998 -> 2.00
  assert.equal(result.fineValue, 2.00);
  // Interest 0.033%/day for 33 days: 99.90 * 0.00033 * 33 = 1.0879 -> 1.09
  assert.equal(result.interestValue, 1.09);
  // Next cycle proportional: (99.90 / 30) * 22 = 73.26
  assert.equal(result.nextProportionalValue, 73.26);

  // Subtotal = 49.95 + 2.00 + 1.09 = 53.04
  // Total = 53.04 + 73.26 = 126.30
  assert.equal(result.total, 126.30);
});

test('sanitizeMoney & sanitizePositiveInt - boundary parsing input discipline', () => {
  assert.equal(sanitizeMoney('R$ 500,50'), 500.50);
  assert.equal(sanitizeMoney('invalid'), 0);
  assert.equal(sanitizeMoney('-50'), 0);
  assert.equal(sanitizeMoney(''), 0);

  assert.equal(sanitizePositiveInt('365', 1), 365);
  assert.equal(sanitizePositiveInt('0', 1), 1);
  assert.equal(sanitizePositiveInt('-10', 1), 1);
  assert.equal(sanitizePositiveInt('abc', 1), 1);
});
