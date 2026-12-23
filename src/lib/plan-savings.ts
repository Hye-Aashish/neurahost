import type { PlanItem } from './db';

/** Largest yearly discount among the shown plans, or an empty string when there is none. */
export function annualSavingLabel(plans: PlanItem[]): string {
  const best = Math.max(
    0,
    ...plans
      .filter((p) => p.billingInterval !== 'one-time' && p.priceMonthly > 0)
      .map((p) => Math.floor((1 - (p.priceAnnualMonthly || p.priceMonthly * 0.8) / p.priceMonthly) * 100))
  );
  return best > 0 ? `Save up to ${best}%` : '';
}
