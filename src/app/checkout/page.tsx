'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { useRouter } from 'next/navigation';
import {
  QrCode,
  CreditCard,
  Building2,
  ShieldCheck,
  ArrowRight, Lock,
  TicketPercent,
  Tag,
  User,
  LogIn,
  UserPlus,
  MapPin,
  AlertCircle,
  ChevronRight,
  Check,
  Wallet
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { useCartTotals } from '@/lib/use-cart-totals';
import { cycleLabel, cycleMonths } from '@/lib/billing-cycle';
import { PaymentFailed, newPaymentKey, usePayment } from '@/components/usePayment';

type Method = 'upi' | 'card' | 'netbanking' | 'wallet';

const METHODS: { id: Method; label: string; icon: React.ElementType; hint: string }[] = [
  { id: 'upi', label: 'UPI', icon: QrCode, hint: 'Scan a QR code or approve the request in any UPI app.' },
  { id: 'card', label: 'Cards', icon: CreditCard, hint: 'RuPay, Visa and Mastercard. Card details are entered only in the secure payment window.' },
  { id: 'netbanking', label: 'NetBanking', icon: Building2, hint: 'Choose your bank in the secure payment window.' },
  { id: 'wallet', label: 'Wallet', icon: Wallet, hint: 'Pay from your prepaid NeuraHost balance.' },
];

const INDIAN_STATES = [
  'Maharashtra',
  'Karnataka',
  'Delhi NCR',
  'Telangana',
  'Tamil Nadu',
  'Gujarat',
  'Uttar Pradesh',
  'West Bengal',
  'Rajasthan',
  'Haryana',
  'Punjab',
  'Madhya Pradesh',
  'Kerala',
  'Andhra Pradesh',
  'Goa',
  'Other',
];

/** Short content hash. Web Crypto exists only on HTTPS and localhost, hence the simple fallback. */
async function sha256(text: string): Promise<string> {
  if (!crypto.subtle) {
    let h = 5381;
    for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
    return `${h.toString(36)}-${text.length}`;
  }
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf).slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
}

export default function CheckoutPage() {
  const router = useRouter();
  const clearCart = useAppStore((s) => s.clearCart);

  // Stepper state: 1 = Account, 2 = Billing & Server Form, 3 = Payment
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // Authentication State
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Auth Form Fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regCompany, setRegCompany] = useState('');

  // Step 2: Checkout Form Fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const gstin = useAppStore((s) => s.gstin);
  const setGstin = useAppStore((s) => s.setGstin);
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Maharashtra');
  const [pinCode, setPinCode] = useState('');

  // Server configuration
  const [domainBinding, setDomainBinding] = useState('');
  const [datacenterNode, setDatacenterNode] = useState('Mumbai BOM-1');

  // Step 3: Payment State
  const [paymentMethod, setPaymentMethod] = useState<Method>('upi');
  const [gatewayMode, setGatewayMode] = useState<'razorpay' | 'simulated' | 'unavailable' | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  // Set when the server reports a different total than the cart shows.
  const [serverTotal, setServerTotal] = useState<number | null>(null);
  const [paymentKey] = useState(newPaymentKey);
  const { pay, paymentDialog } = usePayment();

  const [loginNeedsCode, setLoginNeedsCode] = useState(false);
  const [loginCode, setLoginCode] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const {
    cartItems,
    subtotal: rawSubtotal,
    discount: discountAmount,
    gst18,
    grandTotal: cartTotal,
    couponCode,
    couponError,
    couponLoading,
    applyCoupon,
    removeCoupon,
  } = useCartTotals();
  const grandTotal = serverTotal ?? cartTotal;

  useEffect(() => setServerTotal(null), [cartTotal]);

  useEffect(() => {
    fetch('/api/payments/config')
      .then((r) => r.json())
      .then((d) => {
        setGatewayMode(d.mode);
        if (d.mode === 'unavailable') setPaymentMethod('wallet');
      })
      .catch(() => {});
  }, []);

  const applyAccount = (user: any) => {
    setCurrentUser(user);
    setFullName(user.name || '');
    setEmail(user.email || '');
    setPhone(user.phone || '');
    setCompany(user.company || '');
    if (user.gstin && !useAppStore.getState().gstin) setGstin(user.gstin);
    setAddress(user.address || '');
    setCity(user.city || '');
    if (INDIAN_STATES.includes(user.state)) setState(user.state);
    setPinCode(user.pinCode || '');
    setCurrentStep(2);
  };

  // Check login on load
  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((data) => {
        if (data.authenticated && data.user) {
          applyAccount(data.user);
        } else {
          setCurrentStep(1);
        }
      })
      .catch(() => {
        setCurrentStep(1);
      });
    // Runs once: later sign-ins on this page call applyAccount themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Login handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword) {
      setAuthError('Email and password are required.');
      return;
    }

    setAuthLoading(true);
    setAuthError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
          portalType: 'client',
          totpCode: loginCode || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        applyAccount((await (await fetch('/api/auth/me')).json()).user || data.user);
      } else if (data.requiresTwoFactor && !loginNeedsCode) {
        setLoginNeedsCode(true);
      } else {
        setAuthError(data.error || 'Invalid credentials');
      }
    } catch {
      setAuthError('Connection error. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Register handler
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regEmail.trim() || !regPassword || regPassword.length < 8) {
      setAuthError('Name, valid email, and a password of at least 8 characters are required.');
      return;
    }

    setAuthLoading(true);
    setAuthError(null);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          email: regEmail.trim(),
          password: regPassword,
          phone: regPhone.trim(),
          company: regCompany.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        applyAccount(data.user);
      } else {
        setAuthError(data.error || 'Failed to register account.');
      }
    } catch {
      setAuthError('Connection error. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    applyCoupon(couponInput);
    setCouponInput('');
  };

  // Validate Step 2 and proceed to Step 3 (Payment)
  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) {
      alert('Your cart is empty. Please select a plan before proceeding.');
      return;
    }
    if (!fullName.trim() || !email.trim() || !phone.trim()) {
      alert('Please fill in your Full Name, Email, and Phone number.');
      return;
    }
    setCurrentStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Step 3: Final Payment & Server Provisioning Submission
  const handleFinalPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) {
      alert('Your cart is empty.');
      return;
    }
    if (!currentUser) {
      setCurrentStep(1);
      setAuthError('Please log in or create an account before completing payment.');
      return;
    }
    if (isProcessing) return;
    setIsProcessing(true);
    setPaymentError(null);

    const order = {
      company: company.trim(),
      gstin: gstin.trim(),
      billingAddress: [address, city, state, pinCode].map((v) => v.trim()).filter(Boolean).join(', '),
      billingState: state,
      items: cartItems.map((item) => ({ ...item, domain: item.domain || domainBinding.trim() || undefined })),
      paymentMethod,
      couponCode: couponCode || undefined,
      node: datacenterNode,
      expectedTotal: grandTotal,
    };
    try {
      // The key changes only when the order does, so retrying the same order cannot pay twice.
      const digest = await sha256(JSON.stringify(order));
      const data = await pay('/api/orders', { ...order, idempotencyKey: `${paymentKey}:${digest}` }, {
        name: fullName,
        email,
        contact: phone,
      });
      clearCart();
      router.push(`/order-confirmation?order=${encodeURIComponent(data.order.id)}`);
    } catch (err) {
      if (err instanceof PaymentFailed && err.data?.currentTotal) setServerTotal(err.data.currentTotal);
      setPaymentError(err instanceof Error ? err.message : 'The payment failed. Your cart is saved.');
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-ink flex flex-col justify-between">
      <div>
        <Navbar />
        {paymentDialog}

        {/* STEPPER PROGRESS BAR */}
        <section className="py-6 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center justify-between text-xs font-mono">
              {/* Step 1 */}
              <div
                className={`flex items-center gap-2 cursor-pointer ${
                  currentStep >= 1 ? 'text-crimson font-bold' : 'text-ink-muted'
                }`}
                onClick={() => setCurrentStep(1)}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                    currentUser
                      ? 'bg-emerald-600 text-white'
                      : currentStep === 1
                      ? 'bg-crimson text-white'
                      : 'bg-neutral-surface border border-hairline text-ink-muted'
                  }`}
                >
                  {currentUser ? <Check className="w-3.5 h-3.5" /> : '1'}
                </span>
                <span>1. Account Login</span>
              </div>

              <ChevronRight className="w-4 h-4 text-ink-muted/50" />

              {/* Step 2 */}
              <div
                className={`flex items-center gap-2 cursor-pointer ${
                  currentStep === 2
                    ? 'text-crimson font-bold'
                    : currentStep > 2
                    ? 'text-emerald-700 font-bold'
                    : 'text-ink-muted'
                }`}
                onClick={() => {
                  if (currentUser) setCurrentStep(2);
                }}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                    currentStep > 2
                      ? 'bg-emerald-600 text-white'
                      : currentStep === 2
                      ? 'bg-crimson text-white'
                      : 'bg-neutral-surface border border-hairline text-ink-muted'
                  }`}
                >
                  {currentStep > 2 ? <Check className="w-3.5 h-3.5" /> : '2'}
                </span>
                <span>2. Billing &amp; Server Form</span>
              </div>

              <ChevronRight className="w-4 h-4 text-ink-muted/50" />

              {/* Step 3 */}
              <div
                className={`flex items-center gap-2 ${
                  currentStep === 3 ? 'text-crimson font-bold' : 'text-ink-muted'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${
                    currentStep === 3
                      ? 'bg-crimson text-white'
                      : 'bg-neutral-surface border border-hairline text-ink-muted'
                  }`}
                >
                  3
                </span>
                <span>3. Payment &amp; Deploy</span>
              </div>
            </div>
          </div>
        </section>

        {/* CHECKOUT BODY CONTAINER */}
        <section className="py-10 px-4 sm:px-6 lg:px-8 bg-neutral-surface border-b border-hairline">
          <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT COLUMN: ACTIVE STEP */}
            <div className="lg:col-span-7 space-y-6">
              {/* STEP 1: ACCOUNT LOGIN / SIGNUP */}
              {currentStep === 1 && (
                <div className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-xl space-y-6 shadow-xs">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-crimson-tint text-crimson font-mono text-[11px] font-bold mb-2">
                      <User className="w-3.5 h-3.5" />
                      STEP 1 OF 3 • CLIENT AUTHENTICATION
                    </div>
                    <h2 className="font-display font-black text-2xl text-ink">
                      Sign in or create account to proceed
                    </h2>
                    <p className="text-xs text-ink-muted font-body mt-1">
                      Your server instances and compliant 18% GST tax invoices will be linked to this account in the Customer Portal.
                    </p>
                  </div>

                  {currentUser ? (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center font-display font-bold text-sm">
                          {currentUser.name?.slice(0, 2).toUpperCase() || 'RV'}
                        </div>
                        <div>
                          <div className="font-display font-bold text-sm text-ink">
                            Logged in as {currentUser.name}
                          </div>
                          <div className="font-mono text-xs text-emerald-800">
                            {currentUser.email} • {currentUser.company || 'Client Account'}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => setCurrentStep(2)}
                        className="btn-primary text-xs py-2 px-4"
                      >
                        Continue to Form &rarr;
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Auth Tabs */}
                      <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-neutral-surface border border-hairline font-mono text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setAuthTab('login');
                            setAuthError(null);
                          }}
                          className={`py-2 rounded-md font-bold transition-all flex items-center justify-center gap-1.5 ${
                            authTab === 'login'
                              ? 'bg-crimson text-white shadow-xs'
                              : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>Existing Customer</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAuthTab('register');
                            setAuthError(null);
                          }}
                          className={`py-2 rounded-md font-bold transition-all flex items-center justify-center gap-1.5 ${
                            authTab === 'register'
                              ? 'bg-crimson text-white shadow-xs'
                              : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>New Customer (Register)</span>
                        </button>
                      </div>

                      {authError && (
                        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-mono text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{authError}</span>
                        </div>
                      )}

                      {/* Tab A: Login Form */}
                      {authTab === 'login' && (
                        <form onSubmit={handleLogin} className="space-y-4 font-mono text-xs">
                          <div>
                            <label className="block text-ink font-semibold mb-1">
                              Email Address *
                            </label>
                            <input
                              type="email"
                              required
                              value={loginEmail}
                              onChange={(e) => setLoginEmail(e.target.value)}
                              placeholder="name@company.in"
                              className="w-full px-3 py-2.5 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-ink font-semibold mb-1">Password *</label>
                            <input
                              type="password"
                              required
                              value={loginPassword}
                              onChange={(e) => setLoginPassword(e.target.value)}
                              placeholder="Enter your account password"
                              className="w-full px-3 py-2.5 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                            />
                          </div>

                          {loginNeedsCode && (
                            <div>
                              <label htmlFor="checkout-totp" className="block text-ink font-semibold mb-1">
                                Authenticator code *
                              </label>
                              <input
                                id="checkout-totp"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                required
                                maxLength={6}
                                value={loginCode}
                                onChange={(e) => setLoginCode(e.target.value.replace(/\D/g, ''))}
                                className="w-full px-3 py-2.5 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                              />
                            </div>
                          )}

                          <div className="flex items-center justify-end pt-2">
                            <button
                              type="submit"
                              disabled={authLoading}
                              className="btn-primary text-xs py-2 px-5 flex items-center gap-1.5"
                            >
                              <span>{authLoading ? 'Signing in...' : 'Sign In & Proceed'}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Tab B: Register Form */}
                      {authTab === 'register' && (
                        <form onSubmit={handleRegister} className="space-y-3.5 font-mono text-xs">
                          <div>
                            <label className="block text-ink font-semibold mb-1">Full Name *</label>
                            <input
                              type="text"
                              required
                              value={regName}
                              onChange={(e) => setRegName(e.target.value)}
                              placeholder="e.g. Rahul Verma"
                              className="w-full px-3 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-ink font-semibold mb-1">Email *</label>
                              <input
                                type="email"
                                required
                                value={regEmail}
                                onChange={(e) => setRegEmail(e.target.value)}
                                placeholder="rahul@vermatech.in"
                                className="w-full px-3 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-ink font-semibold mb-1">Phone (+91)</label>
                              <input
                                type="text"
                                value={regPhone}
                                onChange={(e) => setRegPhone(e.target.value)}
                                placeholder="+91 98201 55420"
                                className="w-full px-3 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-ink font-semibold mb-1">Company Name</label>
                              <input
                                type="text"
                                value={regCompany}
                                onChange={(e) => setRegCompany(e.target.value)}
                                placeholder="VermaTech Pvt Ltd"
                                className="w-full px-3 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-ink font-semibold mb-1">Create Password</label>
                              <input
                                type="password"
                                required
                                minLength={8}
                                value={regPassword}
                                onChange={(e) => setRegPassword(e.target.value)}
                                placeholder="At least 8 characters"
                                className="w-full px-3 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                              />
                            </div>
                          </div>

                          <div className="pt-2 flex justify-end">
                            <button
                              type="submit"
                              disabled={authLoading}
                              className="btn-primary text-xs py-2 px-6 flex items-center gap-1.5"
                            >
                              <span>{authLoading ? 'Creating...' : 'Create Account & Continue'}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </form>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* STEP 2: CHECKOUT FORM (CUSTOMER & SERVER DETAILS) */}
              {currentStep === 2 && (
                <form
                  onSubmit={handleProceedToPayment}
                  className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-xl space-y-6 shadow-xs"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-hairline">
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-crimson-tint text-crimson font-mono text-[11px] font-bold mb-1">
                        <MapPin className="w-3.5 h-3.5" />
                        STEP 2 OF 3 • CHECKOUT DETAILS FORM
                      </div>
                      <h2 className="font-display font-black text-2xl text-ink">
                        Billing &amp; Server Configuration Form
                      </h2>
                    </div>
                    {currentUser && (
                      <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2 py-1 rounded border border-emerald-200">
                        {currentUser.email}
                      </span>
                    )}
                  </div>

                  {/* Section A: Contact Details */}
                  <div className="space-y-3 font-mono text-xs">
                    <span className="text-ink font-bold block uppercase tracking-wider text-[11px]">
                      A. Customer Contact Details
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="checkout-fullName" className="block text-ink font-semibold mb-1">Full Name *</label>
                        <input
                          id="checkout-fullName"
                          name="fullName"
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Rahul Verma"
                          className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="checkout-email" className="block text-ink font-semibold mb-1">Email Address *</label>
                        <input
                          id="checkout-email"
                          name="email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="rahul@vermatech.in"
                          className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="checkout-phone" className="block text-ink font-semibold mb-1">Mobile (+91) *</label>
                        <input
                          id="checkout-phone"
                          name="phone"
                          type="text"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98201 55420"
                          className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="checkout-company" className="block text-ink font-semibold mb-1">Company / Organization</label>
                        <input
                          id="checkout-company"
                          name="company"
                          type="text"
                          value={company}
                          onChange={(e) => setCompany(e.target.value)}
                          placeholder="e.g. VermaTech Digital Solutions LLP"
                          className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section B: GSTIN & Billing Address */}
                  <div className="space-y-3 font-mono text-xs pt-2 border-t border-hairline">
                    <div className="flex items-center justify-between">
                      <span className="text-ink font-bold block uppercase tracking-wider text-[11px]">
                        B. Tax &amp; Billing Address (18% GST Compliance)
                      </span>
                      <span className="text-[10px] text-ink-muted">SAC: 998315</span>
                    </div>

                    <div>
                      <label htmlFor="checkout-gstin" className="block text-ink font-semibold mb-1">
                        Company GSTIN (For 18% Input Tax Credit)
                      </label>
                      <input
                        id="checkout-gstin"
                        name="gstin"
                        type="text"
                        value={gstin}
                        onChange={(e) => setGstin(e.target.value.toUpperCase())}
                        placeholder="e.g. 27AABCV1029K1ZX (Optional)"
                        className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink uppercase tracking-wider focus:border-crimson focus:outline-none"
                      />
                      <p className="text-[10px] text-ink-muted mt-1">
                        Leave blank if purchasing as an individual without a GST number.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="checkout-address" className="block text-ink font-semibold mb-1">Street Address</label>
                      <input
                        id="checkout-address"
                        name="address"
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Unit 402, Trade Center, BKC"
                        className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="checkout-city" className="block text-ink font-semibold mb-1">City</label>
                        <input
                          id="checkout-city"
                          name="city"
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Mumbai"
                          className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="checkout-state" className="block text-ink font-semibold mb-1">State</label>
                        <select
                          id="checkout-state"
                          name="state"
                          value={state}
                          onChange={(e) => setState(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                        >
                          {INDIAN_STATES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="checkout-pin" className="block text-ink font-semibold mb-1">PIN Code</label>
                        <input
                          id="checkout-pin"
                          name="pinCode"
                          type="text"
                          value={pinCode}
                          onChange={(e) => setPinCode(e.target.value)}
                          placeholder="400051"
                          className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section C: Server Deployment Configuration */}
                  <div className="space-y-3 font-mono text-xs pt-2 border-t border-hairline">
                    <span className="text-ink font-bold block uppercase tracking-wider text-[11px]">
                      C. Server Routing &amp; Host Configuration
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="checkout-domain" className="block text-ink font-semibold mb-1">
                          Primary Domain (optional, can be added later)
                        </label>
                        <input
                          id="checkout-domain"
                          name="domain"
                          type="text"
                          value={domainBinding}
                          onChange={(e) => setDomainBinding(e.target.value)}
                          placeholder="e.g. vermatech.in or app.mybrand.com"
                          className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="checkout-node" className="block text-ink font-semibold mb-1">Datacenter Node *</label>
                        <select
                          id="checkout-node"
                          name="node"
                          value={datacenterNode}
                          onChange={(e) => setDatacenterNode(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                        >
                          <option value="Mumbai BOM-1">Mumbai BOM-1</option>
                          <option value="Bengaluru BLR-1">Bengaluru BLR-1</option>
                          <option value="Delhi DEL-1">Delhi NCR DEL-1</option>
                          <option value="Hyderabad HYD-1">Hyderabad HYD-1</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Form Actions */}
                  <div className="flex items-center justify-between pt-4 border-t border-hairline">
                    <button
                      type="button"
                      onClick={() => setCurrentStep(1)}
                      className="text-xs font-mono text-ink-muted hover:text-ink"
                    >
                      &larr; Switch Account
                    </button>

                    <button
                      type="submit"
                      className="btn-primary text-xs py-2.5 px-6 flex items-center gap-2"
                    >
                      <span>Proceed to Payment Step</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              )}

              {/* STEP 3: PAYMENT METHOD SELECTION */}
              {currentStep === 3 && (
                <div className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-xl space-y-6 shadow-xs">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-crimson-tint text-crimson font-mono text-[11px] font-bold mb-2">
                      <CreditCard className="w-3.5 h-3.5" />
                      STEP 3 OF 3 • PAYMENT &amp; DEPLOYMENT
                    </div>
                    <h2 className="font-display font-black text-2xl text-ink">
                      Select Payment Method
                    </h2>
                    <p className="text-xs text-ink-muted font-body mt-1">
                      Billing to <strong>{fullName}</strong> ({email})
                    </p>
                  </div>

                  <form onSubmit={handleFinalPayment} className="space-y-5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1 rounded-lg bg-neutral-surface border border-hairline">
                      {METHODS.map(({ id, label, icon: Icon }) => (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={paymentMethod === id}
                          disabled={isProcessing || (id !== 'wallet' && gatewayMode === 'unavailable')}
                          onClick={() => setPaymentMethod(id)}
                          className={`h-11 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-all disabled:opacity-40 ${
                            paymentMethod === id ? 'bg-crimson text-white shadow-xs font-semibold' : 'text-ink hover:text-crimson'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>

                    <p className="text-xs text-ink-muted font-body">
                      {METHODS.find((m) => m.id === paymentMethod)?.hint}
                      {paymentMethod === 'wallet' && currentUser && (
                        <strong className="text-ink"> Balance: ₹{(currentUser.walletBalance ?? 0).toLocaleString('en-IN')}</strong>
                      )}
                    </p>

                    {gatewayMode === 'simulated' && paymentMethod !== 'wallet' && (
                      <p className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                        Test mode: no payment gateway is connected, so no real money will be charged.
                      </p>
                    )}
                    {gatewayMode === 'unavailable' && (
                      <p className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                        Online payment is not available right now. You can pay from your wallet or contact support.
                      </p>
                    )}
                    {paymentError && (
                      <p role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                        {paymentError}
                      </p>
                    )}

                    <div className="flex items-center justify-between pt-4 border-t border-hairline">
                      <button
                        type="button"
                        onClick={() => setCurrentStep(2)}
                        className="text-xs font-mono text-ink-muted hover:text-ink"
                      >
                        &larr; Back to Form
                      </button>
                      <button
                        type="submit"
                        disabled={isProcessing || cartItems.length === 0}
                        className="btn-primary py-3 px-6 text-xs flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{isProcessing ? 'Processing payment...' : `Pay ₹${grandTotal.toLocaleString('en-IN')}`}</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: ORDER RECAP & PROMO CODE */}
            <div className="lg:col-span-5 space-y-6">
              <div className="card-clean p-6 bg-white border border-hairline rounded-xl space-y-5 shadow-xs">
                <div className="flex items-center justify-between pb-3 border-b border-hairline">
                  <h3 className="font-display font-bold text-base text-ink">Order Summary</h3>
                  <span className="font-mono text-xs text-crimson font-semibold">
                    {cartItems.length} {cartItems.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {/* ITEMS LIST */}
                {cartItems.length === 0 ? (
                  <div className="py-6 text-center space-y-2 font-mono text-xs">
                    <p className="text-ink-muted">Your cart is currently empty.</p>
                    <a
                      href="/pricing"
                      className="inline-flex items-center gap-1.5 text-crimson font-bold hover:underline"
                    >
                      <span>Select a Cloud Server Plan &rarr;</span>
                    </a>
                  </div>
                ) : (
                  <div className="space-y-3 divide-y divide-hairline">
                    {cartItems.map((item, i) => (
                      <div key={i} className="pt-3 first:pt-0">
                        <div className="flex justify-between items-start text-xs font-mono">
                          <div>
                            <strong className="text-ink font-semibold">{item.planName}</strong>
                            <span className="block text-[11px] text-ink-muted capitalize">
                              {cycleLabel(item.billingCycle)}
                            </span>
                          </div>
                          <span className="font-bold text-ink">
                            ₹{(item.unitPrice * cycleMonths(item.billingCycle)).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* PROMO / COUPON CODE ENGINE */}
                <div className="pt-3 border-t border-hairline space-y-2">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
                    <TicketPercent className="w-3.5 h-3.5 text-crimson" />
                    <span>Have a Promo Code?</span>
                  </span>

                  {!couponCode ? (
                    <form onSubmit={handleApplyCoupon} className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => {
                          setCouponInput(e.target.value.toUpperCase());
                        }}
                        placeholder="e.g. NEURA20, DIWALI50"
                        className="flex-1 px-3 py-1.5 rounded-md bg-neutral-surface border border-hairline font-mono text-xs uppercase text-ink focus:outline-none focus:border-crimson"
                      />
                      <button
                        type="submit"
                        disabled={couponLoading}
                        className="btn-outline-hairline text-xs py-1.5 px-3 shrink-0"
                      >
                        {couponLoading ? '...' : 'Apply'}
                      </button>
                    </form>
                  ) : (
                    <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs font-mono">
                      <div className="flex items-center gap-2">
                        <Tag className="w-3.5 h-3.5 text-emerald-700" />
                        <span className="font-bold text-emerald-800">{couponCode}</span>
                        <span className="text-emerald-700">(-₹{discountAmount.toLocaleString('en-IN')})</span>
                      </div>
                      <button
                        type="button"
                        onClick={removeCoupon}
                        className="text-ink-muted hover:text-crimson font-bold text-[11px]"
                      >
                        Remove
                      </button>
                    </div>
                  )}

                  {couponError && (
                    <p className="text-[11px] font-mono text-crimson">{couponError}</p>
                  )}
                </div>

                {/* PRICING TOTALS */}
                <div className="space-y-2 text-xs font-mono text-ink pt-3 border-t border-hairline">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Taxable Subtotal:</span>
                    <span className="font-semibold">₹{rawSubtotal.toLocaleString('en-IN')}</span>
                  </div>

                  {couponCode && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Promo Discount ({couponCode}):</span>
                      <span>-₹{discountAmount.toLocaleString('en-IN')}</span>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span className="text-ink-muted">GST @ 18%:</span>
                    <span className="font-semibold">₹{gst18.toLocaleString('en-IN')}</span>
                  </div>

                  <div className="border-t border-hairline pt-3 flex justify-between items-baseline">
                    <span className="font-display font-bold text-sm text-ink">Total Payable:</span>
                    <span className="font-mono font-black text-2xl text-crimson">
                      ₹{grandTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {/* TRUST BADGE */}
                <div className="p-3 rounded-lg bg-neutral-surface border border-hairline text-center text-[11px] font-mono text-ink-muted flex items-center justify-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>GST tax invoice with every order</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
