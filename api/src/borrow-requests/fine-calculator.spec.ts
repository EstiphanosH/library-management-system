
import { describe, expect, it } from 'vitest';
import { calculateFine } from './fine-calculator.js';

describe('calculateFine', () => {
  const dueDate = new Date('2026-12-10T12:00:00Z');

  it('returns zero for an early return', () => {
    const returnDate = new Date('2026-12-09T12:00:00Z');

    expect(calculateFine(dueDate, returnDate, 5)).toBe(0);
  });

  it('returns zero for a return exactly on the due date', () => {
    expect(calculateFine(dueDate, dueDate, 5)).toBe(0);
  });

  it('charges one full day for a one-hour delay', () => {
    const returnDate = new Date('2026-12-10T13:00:00Z');

    expect(calculateFine(dueDate, returnDate, 5)).toBe(5);
  });

  it('charges one day for exactly 24 hours overdue', () => {
    const returnDate = new Date('2026-12-11T12:00:00Z');

    expect(calculateFine(dueDate, returnDate, 5)).toBe(5);
  });

  it('rounds partial overdue days upward', () => {
    const returnDate = new Date('2026-12-12T13:00:00Z');

    expect(calculateFine(dueDate, returnDate, 5)).toBe(15);
  });

  it('supports a zero daily rate', () => {
    const returnDate = new Date('2026-12-11T13:00:00Z');

    expect(calculateFine(dueDate, returnDate, 0)).toBe(0);
  });

  it('rejects invalid dates', () => {
    const invalidDate = new Date('invalid');

    expect(() =>
      calculateFine(invalidDate, dueDate, 5),
    ).toThrow(TypeError);
  });

  it('rejects negative rates', () => {
    const returnDate = new Date('2026-12-11T12:00:00Z');

    expect(() =>
      calculateFine(dueDate, returnDate, -5),
    ).toThrow(RangeError);
  });

  it('rejects non-finite rates', () => {
    expect(() =>
      calculateFine(dueDate, dueDate, Infinity),
    ).toThrow(RangeError);

    expect(() =>
      calculateFine(dueDate, dueDate, NaN),
    ).toThrow(RangeError);
  });
});
