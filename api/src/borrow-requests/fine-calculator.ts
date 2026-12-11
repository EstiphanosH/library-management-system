/** Calculates a late-return fine. Same-day returns are on time; partial overdue days are rounded up. */
export function calculateFine(dueDate: Date, returnDate: Date, ratePerDay: number): number {
  if (!(dueDate instanceof Date) || Number.isNaN(dueDate.getTime()) || !(returnDate instanceof Date) || Number.isNaN(returnDate.getTime())) throw new TypeError('dueDate and returnDate must be valid dates');
  if (!Number.isFinite(ratePerDay) || ratePerDay < 0) throw new RangeError('ratePerDay must be a non-negative number');
  const overdueMs = returnDate.getTime() - dueDate.getTime();
  if (overdueMs <= 0) return 0;
  const overdueDays = Math.ceil(overdueMs / 86_400_000);
  return Number((overdueDays * ratePerDay).toFixed(2));
}
