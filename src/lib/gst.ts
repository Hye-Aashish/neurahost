/** GST state codes for the state names offered in the billing forms. */
const STATE_CODES: Record<string, string> = {
  punjab: '03',
  haryana: '06',
  'delhi ncr': '07',
  delhi: '07',
  rajasthan: '08',
  'uttar pradesh': '09',
  'west bengal': '19',
  'madhya pradesh': '23',
  gujarat: '24',
  maharashtra: '27',
  karnataka: '29',
  goa: '30',
  kerala: '32',
  'tamil nadu': '33',
  telangana: '36',
  'andhra pradesh': '37',
};

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/;
export const isValidGstin = (gstin: string) => GSTIN_RE.test(gstin.trim().toUpperCase());

function stateCode(gstin?: string, state?: string): string | undefined {
  if (gstin && isValidGstin(gstin)) return gstin.slice(0, 2);
  return state ? STATE_CODES[state.trim().toLowerCase()] : undefined;
}

export interface TaxLine {
  label: string;
  amount: number;
}

/**
 * Sales inside the supplier's state carry CGST + SGST and other sales carry IGST. An unknown buyer
 * state counts as the supplier's own state, as the law does for a buyer without an address.
 */
export function gstLines(
  gst18: number,
  supplier: { gstin?: string },
  buyer: { gstin?: string; state?: string }
): TaxLine[] {
  const from = stateCode(supplier.gstin);
  const to = buyer.state?.trim().toLowerCase() === 'other' ? 'other' : stateCode(buyer.gstin, buyer.state);
  if (from && to && from !== to) return [{ label: 'IGST (18%)', amount: gst18 }];
  const half = Math.round(gst18 * 50) / 100;
  return [
    { label: 'CGST (9%)', amount: half },
    { label: 'SGST (9%)', amount: Math.round((gst18 - half) * 100) / 100 },
  ];
}
