import { describe, expect, it } from 'vitest';
import {
  formatFourLineSummary,
  formatKoreanCurrency,
  formatWithCommas,
  numberToKorean,
  sanitizeNumericInput,
} from '../koreanCurrency';

describe('koreanCurrency', () => {
  it('converts sample official document amounts identically to user image', () => {
    expect(formatKoreanCurrency(6600000, false)).toBe('금6,600,000원(금육백육십만원)');
    expect(formatKoreanCurrency(1976340, false)).toBe(
      '금1,976,340원(금일백구십칠만육천삼백사십원)',
    );
    expect(formatKoreanCurrency(2735000, false)).toBe('금2,735,000원(금이백칠십삼만오천원)');
    expect(formatKoreanCurrency(1888660, false)).toBe(
      '금1,888,660원(금일백팔십팔만팔천육백육십원)',
    );
  });

  it('supports appendJeong option', () => {
    expect(formatKoreanCurrency(10000, true)).toBe('금10,000원(금일만원정)');
    expect(formatKoreanCurrency(0, true)).toBe('금0원(금영원정)');
  });

  it('handles negative balances and 16-digit BigInt precision', () => {
    expect(formatKoreanCurrency(-50000, false)).toBe('금-50,000원(금마이너스 오만원)');
    const huge = 9007199254740995n; // exceeds Number.MAX_SAFE_INTEGER
    expect(formatWithCommas(huge)).toBe('9,007,199,254,740,995');
    expect(numberToKorean(huge)).toContain('구천칠조');
    expect(numberToKorean(huge)).toContain('구백구십오');
  });

  it('sanitizes non-digits and leading zeros', () => {
    expect(sanitizeNumericInput('0012,340원')).toBe('12340');
    expect(sanitizeNumericInput('0')).toBe('0');
    expect(sanitizeNumericInput('abc')).toBe('');
  });

  it('formats 4-line summary with aligned labels', () => {
    const out = formatFourLineSummary({
      budget: 6600000,
      spent: 1976340,
      required: 2735000,
      appendJeong: false,
      budgetLabel: '예 산 액',
    });
    expect(out).toBe(
      [
        '1. 예 산 액: 금6,600,000원(금육백육십만원)',
        '2. 기지출액: 금1,976,340원(금일백구십칠만육천삼백사십원)',
        '3. 소 요 액: 금2,735,000원(금이백칠십삼만오천원)',
        '4. 지출잔액: 금1,888,660원(금일백팔십팔만팔천육백육십원)',
      ].join('\n'),
    );
  });
});
