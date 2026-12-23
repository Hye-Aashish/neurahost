'use client';

import { useCallback, useState } from 'react';
import { FlaskConical } from 'lucide-react';

interface Checkout {
  intentId: string;
  provider: 'razorpay' | 'simulated';
  method: 'upi' | 'card' | 'netbanking';
  amountINR: number;
  keyId?: string;
  providerOrderId?: string;
}

export class PaymentFailed extends Error {
  constructor(message: string, public data: any = {}) {
    super(message);
  }
}

const RAZORPAY_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

function loadRazorpay(): Promise<any> {
  const w = window as any;
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT;
    script.onload = () => resolve(w.Razorpay);
    script.onerror = () => {
      script.remove();
      reject(new PaymentFailed('The payment window could not load. Check your connection or ad blocker.'));
    };
    document.head.appendChild(script);
  });
}

async function payWithRazorpay(checkout: Checkout, prefill: { name?: string; email?: string; contact?: string }) {
  const Razorpay = await loadRazorpay();
  return new Promise<Record<string, string>>((resolve, reject) => {
    const rzp = new Razorpay({
      key: checkout.keyId,
      order_id: checkout.providerOrderId,
      amount: checkout.amountINR * 100,
      currency: 'INR',
      name: 'NeuraHost',
      prefill: { ...prefill, method: checkout.method },
      theme: { color: '#B21236' },
      handler: (r: any) =>
        resolve({ razorpayPaymentId: r.razorpay_payment_id, razorpaySignature: r.razorpay_signature }),
      modal: { ondismiss: () => reject(new PaymentFailed('Payment was cancelled. Nothing was charged.')) },
    });
    rzp.open();
  });
}

/**
 * Runs a purchase end to end: starts it on the server, collects the payment, confirms it.
 * Render `paymentDialog` somewhere in the page; it is only shown for simulated payments.
 */
export function usePayment() {
  const [simulated, setSimulated] = useState<{ checkout: Checkout; answer: (ok: boolean) => void } | null>(null);

  const pay = useCallback(
    async (url: string, body: Record<string, any>, prefill: { name?: string; email?: string; contact?: string } = {}) => {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new PaymentFailed(data.error || 'The payment could not be started.', data);
      if (!data.requiresPayment) return data;

      const checkout = data.checkout as Checkout;
      let proof: Record<string, string>;
      if (checkout.provider === 'razorpay') {
        proof = await payWithRazorpay(checkout, prefill);
      } else {
        const ok = await new Promise<boolean>((answer) => setSimulated({ checkout, answer }));
        setSimulated(null);
        proof = { simulate: ok ? 'success' : 'failure' };
      }

      // The customer may already have paid, so a dropped connection here is worth retrying.
      for (let attempt = 0; ; attempt++) {
        const confirm = await fetch('/api/payments/confirm', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ intentId: checkout.intentId, ...proof }),
        }).catch(() => null);
        const result = await confirm?.json().catch(() => null);
        if (confirm?.ok && result?.success) return result;
        if (confirm && confirm.status < 500) {
          throw new PaymentFailed(result?.error || 'Payment could not be confirmed.', result);
        }
        if (attempt === 2) {
          throw new PaymentFailed(
            result?.error || 'We could not confirm the payment. If you were charged, it will appear in your orders shortly.'
          );
        }
        await new Promise((r) => setTimeout(r, 1500));
      }
    },
    []
  );

  const paymentDialog = simulated && (
    <div className="fixed inset-0 z-[60] bg-ink/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="card-clean p-6 bg-white border border-hairline rounded-2xl max-w-sm w-full space-y-4 shadow-2xl">
        <div className="flex items-center gap-2 text-amber-800">
          <FlaskConical className="w-4 h-4" />
          <h3 className="font-display font-bold text-base">Test payment</h3>
        </div>
        <p className="font-body text-xs text-ink-muted leading-relaxed">
          No payment gateway is connected, so no real money will move. Choose how this{' '}
          {simulated.checkout.method.toUpperCase()} payment of{' '}
          <strong className="text-ink">₹{simulated.checkout.amountINR.toLocaleString('en-IN')}</strong> should end.
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => simulated.answer(false)} className="btn-secondary text-xs py-2 px-4">
            Fail payment
          </button>
          <button type="button" onClick={() => simulated.answer(true)} className="btn-primary text-xs py-2 px-4">
            Approve payment
          </button>
        </div>
      </div>
    </div>
  );

  return { pay, paymentDialog };
}

export const newPaymentKey = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
