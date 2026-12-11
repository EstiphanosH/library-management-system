interface BorrowRequestEnvironment {
  FINE_RATE_PER_DAY?: string;
  LOAN_PERIOD_DAYS?: string;
}

export function getBorrowRequestConfig(
  env: BorrowRequestEnvironment = process.env,
) {
  return {
    dailyFineRate: Number(env.FINE_RATE_PER_DAY ?? 5),
    loanPeriodDays: Number(env.LOAN_PERIOD_DAYS ?? 14),
  };
}