
import { describe, expect, it } from 'vitest';
import { getBorrowRequestConfig } from './borrow-request-config.js';

describe('Borrow request configuration', () => {
  it('uses the default fine rate of 5 when not configured', () => {
    const config = getBorrowRequestConfig({});

    expect(config.dailyFineRate).toBe(5);
  });

  it('uses the default 14-day loan period when not configured', () => {
    const config = getBorrowRequestConfig({});

    expect(config.loanPeriodDays).toBe(14);
  });

  it('uses configured environment values when provided', () => {
    const config = getBorrowRequestConfig({
      FINE_RATE_PER_DAY: '8',
      LOAN_PERIOD_DAYS: '21',
    });

    expect(config.dailyFineRate).toBe(8);
    expect(config.loanPeriodDays).toBe(21);
  });
});
