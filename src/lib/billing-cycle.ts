export type BillingCycle = 'monthly' | 'annual' | 'triennial';

/** Safe to import from browser code. */
export function cycleMonths(cycle: BillingCycle): number {
  return cycle === 'triennial' ? 36 : cycle === 'annual' ? 12 : 1;
}

export function cycleLabel(cycle: BillingCycle): string {
  return cycle === 'triennial' ? 'Triennial (36 months)' : cycle === 'annual' ? 'Annual (12 months)' : 'Monthly billing';
}

/** Adds calendar months and clamps to month end, so 31 Jan + 1 month is 28/29 Feb and not 3 Mar. */
export function addMonths(from: Date, months: number): Date {
  const d = new Date(from.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}

export const toDateOnly = (d: Date) => d.toISOString().split('T')[0];

/** The same for YYYY-MM-DD text, as date inputs use it. */
export const addMonthsToDate = (date: string, months: number) => toDateOnly(addMonths(new Date(date), months));
