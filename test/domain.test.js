import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateFidelityFine,
  calculateNegotiationDebt,
  calculateDaysDifference,
  calculateDateOffset,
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

test('calculateDaysDifference - calculates calendar days, weeks, business days, weekends and breakdown', () => {
  // 2026-01-05 (Monday) to 2026-01-19 (Monday): 14 days = 2 weeks, 10 business days, 4 weekend days
  const res = calculateDaysDifference({
    startDate: '2026-01-05',
    endDate: '2026-01-19',
    includeStartDay: false,
  });

  assert.equal(res.signedDays, 14);
  assert.equal(res.totalDays, 14);
  assert.equal(res.direction, 'forward');
  assert.equal(res.weeks, 2);
  assert.equal(res.remainingDaysAfterWeeks, 0);
  assert.equal(res.businessDays, 10);
  assert.equal(res.weekendDays, 4);
  assert.equal(res.businessDays + res.weekendDays, res.totalDays);
  assert.deepEqual(res.calendarBreakdown, { years: 0, months: 0, days: 14 });
  assert.equal(res.commercialMonths, 0.47);
});

test('calculateDaysDifference - handles inclusive start day, same day, and backward ranges', () => {
  // Same day (Monday 2026-01-05)
  const sameExclusive = calculateDaysDifference({
    startDate: '2026-01-05',
    endDate: '2026-01-05',
    includeStartDay: false,
  });
  assert.equal(sameExclusive.totalDays, 0);
  assert.equal(sameExclusive.direction, 'same');
  assert.equal(sameExclusive.businessDays, 0);
  assert.equal(sameExclusive.weekendDays, 0);

  const sameInclusive = calculateDaysDifference({
    startDate: '2026-01-05',
    endDate: '2026-01-05',
    includeStartDay: true,
  });
  assert.equal(sameInclusive.totalDays, 1);
  assert.equal(sameInclusive.businessDays, 1);
  assert.equal(sameInclusive.weekendDays, 0);

  // Full month inclusive: 2026-03-01 (Sun) to 2026-03-31 (Tue) = 31 days
  const marchInclusive = calculateDaysDifference({
    startDate: '2026-03-01',
    endDate: '2026-03-31',
    includeStartDay: true,
  });
  assert.equal(marchInclusive.totalDays, 31);
  assert.equal(marchInclusive.businessDays + marchInclusive.weekendDays, 31);
  // March 2026 has 5 Sundays (1,8,15,22,29) and 4 Saturdays (7,14,21,28) = 9 weekend days -> 22 business days
  assert.equal(marchInclusive.weekendDays, 9);
  assert.equal(marchInclusive.businessDays, 22);

  // Backward range: 2027-01-01 to 2026-01-01 = -365 signed, 365 total, 1 year
  const backward = calculateDaysDifference({
    startDate: '2027-01-01',
    endDate: '2026-01-01',
    includeStartDay: false,
  });
  assert.equal(backward.signedDays, -365);
  assert.equal(backward.totalDays, 365);
  assert.equal(backward.direction, 'backward');
  assert.deepEqual(backward.calendarBreakdown, { years: 1, months: 0, days: 0 });
  assert.equal(backward.businessDays + backward.weekendDays, 365);
});

test('calculateDateOffset - adds and subtracts calendar days and business days accurately', () => {
  // Calendar add: 2026-11-29 + 30 days = 2026-12-29
  const addCal = calculateDateOffset({
    baseDate: '2026-11-29',
    amount: 30,
    operation: 'add',
    dayType: 'calendar',
  });
  assert.equal(addCal.resultDate, '2026-12-29');
  assert.equal(addCal.calendarDays, 30);
  assert.equal(addCal.direction, 'forward');
  assert.equal(addCal.businessDays + addCal.weekendDays, 30);

  // Calendar subtract: 2026-03-01 - 1 day = 2026-02-28 (non-leap year)
  const subCal = calculateDateOffset({
    baseDate: '2026-03-01',
    amount: 1,
    operation: 'subtract',
    dayType: 'calendar',
  });
  assert.equal(subCal.resultDate, '2026-02-28');
  assert.equal(subCal.calendarDays, 1);
  assert.equal(subCal.direction, 'backward');
  assert.equal(subCal.isResultWeekend, true); // Saturday

  // Business days add crossing weekend: Friday 2026-01-09 + 1 business day = Monday 2026-01-12
  const addBus = calculateDateOffset({
    baseDate: '2026-01-09',
    amount: 1,
    operation: 'add',
    dayType: 'business',
  });
  assert.equal(addBus.resultDate, '2026-01-12');
  assert.equal(addBus.calendarDays, 3);
  assert.equal(addBus.businessDays, 1);
  assert.equal(addBus.weekendDays, 2);
  assert.equal(addBus.isResultWeekend, false);

  // Business days add starting on Saturday: Saturday 2026-01-10 + 5 business days = Friday 2026-01-16
  const addBusFromSat = calculateDateOffset({
    baseDate: '2026-01-10',
    amount: 5,
    operation: 'add',
    dayType: 'business',
  });
  assert.equal(addBusFromSat.resultDate, '2026-01-16');
  assert.equal(addBusFromSat.calendarDays, 6);
  assert.equal(addBusFromSat.businessDays, 5);
  assert.equal(addBusFromSat.weekendDays, 1);

  // Business days subtract crossing weekend: Monday 2026-01-12 - 1 business day = Friday 2026-01-09
  const subBus = calculateDateOffset({
    baseDate: '2026-01-12',
    amount: 1,
    operation: 'subtract',
    dayType: 'business',
  });
  assert.equal(subBus.resultDate, '2026-01-09');
  assert.equal(subBus.calendarDays, 3);
  assert.equal(subBus.businessDays, 1);
  assert.equal(subBus.weekendDays, 2);

  // Zero amount
  const zero = calculateDateOffset({
    baseDate: '2026-01-10',
    amount: 0,
    operation: 'add',
    dayType: 'business',
  });
  assert.equal(zero.resultDate, '2026-01-10');
  assert.equal(zero.calendarDays, 0);
  assert.equal(zero.direction, 'same');
  assert.equal(zero.isResultWeekend, true);

  // Business days subtract starting on Saturday: Sat 2026-01-10 - 1 business day = Fri 2026-01-09
  const subBusFromSat = calculateDateOffset({
    baseDate: '2026-01-10',
    amount: 1,
    operation: 'subtract',
    dayType: 'business',
  });
  assert.equal(subBusFromSat.resultDate, '2026-01-09');
  assert.equal(subBusFromSat.calendarDays, 1);
  assert.equal(subBusFromSat.businessDays, 1);
  assert.equal(subBusFromSat.weekendDays, 0);

  // Month-end clamping in calendar breakdown: 2026-01-31 to 2026-03-01 -> 0y 1m 1d
  const monthEndDiff = calculateDaysDifference({
    startDate: '2026-01-31',
    endDate: '2026-03-01',
    includeStartDay: false,
  });
  assert.equal(monthEndDiff.totalDays, 29);
  assert.deepEqual(monthEndDiff.calendarBreakdown, { years: 0, months: 1, days: 1 });
});
