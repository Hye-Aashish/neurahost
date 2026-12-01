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
  ArrowRight,
  CheckCircle2,
  Lock,
  TicketPercent,
  Tag,
  User,
  LogIn,
  UserPlus,
  MapPin,
  Server,
  AlertCircle,
  ChevronRight,
  Check,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';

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

export default function CheckoutPage() {
  const router = useRouter();
  const cartItems = useAppStore((s) => s.cartItems);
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
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Maharashtra');
  const [pinCode, setPinCode] = useState('');

  // Server configuration
  const [domainBinding, setDomainBinding] = useState('');
  const [datacenterNode, setDatacenterNode] = useState('Mumbai BOM-1 (Tier-4)');

  // Step 3: Payment State
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [upiId, setUpiId] = useState('');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Coupon State
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    discountType: string;
    discountValue: number;
  } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponSuccess, setCouponSuccess] = useState<string | null>(null);

  // Check login on load
  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((data) => {
        if (data.authenticated && data.user) {
          setCurrentUser(data.user);
          // Pre-fill Step 2 fields
          setFullName(data.user.name || '');
          setEmail(data.user.email || '');
          setPhone(data.user.phone || '+91 98201 55420');
          setCompany(data.user.company || '');
          setGstin(data.user.gstin || '');
          // If already authenticated, advance directly to Step 2
          setCurrentStep(2);
        } else {
          setCurrentStep(1);
        }
      })
      .catch(() => {
        setCurrentStep(1);
      });
  }, []);

  // Pricing calculations
  const rawSubtotal = cartItems.reduce((acc, item) => {
    const factor = item.billingCycle === 'annual' ? 12 : 1;
    return acc + item.unitPrice * factor;
  }, 0);

  const discountAmount = appliedCoupon ? appliedCoupon.discountAmount : 0;
  const subtotal = Math.max(0, rawSubtotal - discountAmount);
  const gst18 = Math.round(subtotal * 0.18);
  const grandTotal = subtotal + gst18;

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
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCurrentUser(data.user);
        setFullName(data.user.name || '');
        setEmail(data.user.email || '');
        setPhone(data.user.phone || '');
        setCompany(data.user.company || '');
        setGstin(data.user.gstin || '');
        setCurrentStep(2);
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
    if (!regName.trim() || !regEmail.trim() || !regPassword || regPassword.length < 6) {
      setAuthError('Name, valid email, and a password of at least 6 characters are required.');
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
        setCurrentUser(data.user);
        setFullName(data.user.name);
        setEmail(data.user.email);
        setPhone(data.user.phone || '');
        setCompany(data.user.company || '');
        setCurrentStep(2);
      } else {
        setAuthError(data.error || 'Failed to register account.');
      }
    } catch {
      setAuthError('Connection error. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Coupon validation
  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;

    setCouponLoading(true);
    setCouponError(null);
    setCouponSuccess(null);

    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput.trim(), subtotal: rawSubtotal }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setAppliedCoupon({
          code: data.code,
          discountAmount: data.discountAmount,
          discountType: data.discountType,
          discountValue: data.discountValue,
        });
        setCouponSuccess(data.message);
        setCouponInput('');
      } else {
        setCouponError(data.error || 'Invalid or expired promo code.');
      }
    } catch {
      setCouponError('Network error checking coupon.');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponSuccess(null);
    setCouponError(null);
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

    try {
      const idempotencyKey = `chk_${currentUser.id}_${Date.now()}`;
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company: company.trim() || `${fullName}'s Organization`,
          gstin: gstin.trim(),
          billingAddress: `${address}, ${city}, ${state} ${pinCode}`,
          items: cartItems.map((item) => ({
            ...item,
            domain: domainBinding.trim() || item.domain || 'myserver-node.cloud',
          })),
          paymentMethod,
          couponCode: appliedCoupon?.code,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || 'Payment failed or could not be verified. Your cart has been preserved.');
        setIsProcessing(false);
        return;
      }

      clearCart();
      router.push('/order-confirmation');
    } catch {
      alert('Network error processing order. Please retry.');
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-ink flex flex-col justify-between">
      <div>
        <Navbar />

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
                                value={regPassword}
                                onChange={(e) => setRegPassword(e.target.value)}
                                placeholder="Create secure password"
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
                      <span className="text-[10px] text-ink-muted">HSN/SAC: 998313</span>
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
                          Primary Domain to Bind *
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
                          <option value="Mumbai BOM-1 (Tier-4)">Mumbai BOM-1 (Sub-5ms NIXI)</option>
                          <option value="Bengaluru BLR-1 (Tier-4)">Bengaluru BLR-1 (Tech Hub)</option>
                          <option value="Delhi NCR DEL-1 (Tier-3+)">Delhi NCR DEL-1 (Transit Hub)</option>
                          <option value="Hyderabad HYD-1 (Disaster Recovery)">Hyderabad HYD-1 (DR Standby)</option>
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

              {/* STEP 3: PAYMENT METHOD SELECTION (USKE BAAD PAYMENT KA) */}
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
                      Billing to <strong>{fullName}</strong> ({email}) • All payments processed with 256-bit bank encryption.
                    </p>
                  </div>

                  {/* Payment Method Switcher Tabs */}
                  <div className="grid grid-cols-3 gap-2 p-1 rounded-lg bg-neutral-surface border border-hairline">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('upi')}
                      className={`h-11 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                        paymentMethod === 'upi'
                          ? 'bg-crimson text-white shadow-xs font-semibold'
                          : 'text-ink hover:text-crimson'
                      }`}
                    >
                      <QrCode className="w-4 h-4" />
                      <span>Instant UPI / QR</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`h-11 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                        paymentMethod === 'card'
                          ? 'bg-crimson text-white shadow-xs font-semibold'
                          : 'text-ink hover:text-crimson'
                      }`}
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>Cards / RuPay</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('netbanking')}
                      className={`h-11 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                        paymentMethod === 'netbanking'
                          ? 'bg-crimson text-white shadow-xs font-semibold'
                          : 'text-ink hover:text-crimson'
                      }`}
                    >
                      <Building2 className="w-4 h-4" />
                      <span>NetBanking</span>
                    </button>
                  </div>

                  {/* TAB 1: UPI */}
                  {paymentMethod === 'upi' && (
                    <form onSubmit={handleFinalPayment} className="space-y-6">
                      <div className="p-6 rounded-lg bg-neutral-surface border border-hairline text-center flex flex-col items-center">
                        <div className="w-44 h-44 bg-white p-3 rounded-lg border border-hairline shadow-xs mb-3 flex flex-col items-center justify-center">
                          <svg viewBox="0 0 100 100" className="w-full h-full text-ink">
                            <rect x="0" y="0" width="30" height="30" fill="currentColor" />
                            <rect x="4" y="4" width="22" height="22" fill="#FFFFFF" />
                            <rect x="8" y="8" width="14" height="14" fill="currentColor" />
                            <rect x="70" y="0" width="30" height="30" fill="currentColor" />
                            <rect x="74" y="4" width="22" height="22" fill="#FFFFFF" />
                            <rect x="78" y="8" width="14" height="14" fill="currentColor" />
                            <rect x="0" y="70" width="30" height="30" fill="currentColor" />
                            <rect x="4" y="74" width="22" height="22" fill="#FFFFFF" />
                            <rect x="8" y="78" width="14" height="14" fill="currentColor" />
                            <rect x="36" y="10" width="8" height="8" fill="currentColor" />
                            <rect x="50" y="14" width="12" height="6" fill="currentColor" />
                            <rect x="10" y="40" width="14" height="8" fill="currentColor" />
                            <rect x="38" y="38" width="24" height="24" fill="currentColor" />
                            <rect x="44" y="44" width="12" height="12" fill="#FFFFFF" />
                            <rect x="70" y="40" width="10" height="20" fill="currentColor" />
                            <rect x="40" y="70" width="12" height="14" fill="currentColor" />
                            <rect x="60" y="70" width="16" height="8" fill="currentColor" />
                            <rect x="80" y="80" width="10" height="10" fill="currentColor" />
                          </svg>
                        </div>
                        <span className="text-xs font-mono font-bold text-ink mb-1">
                          Scan with PhonePe, Google Pay, Paytm, or BHIM
                        </span>
                        <span className="text-[11px] font-mono text-ink-muted">
                          Auto-verifies in 3 seconds upon transaction approval
                        </span>
                      </div>

                      <div>
                        <label className="block text-xs font-mono font-medium text-ink mb-1.5">
                          Or enter Virtual Payment Address (VPA)
                        </label>
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="e.g. rahul@oksbi or 9820155420@paytm"
                          className="w-full px-3 py-2.5 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:outline-none focus:border-crimson"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <button
                          type="button"
                          onClick={() => setCurrentStep(2)}
                          className="text-xs font-mono text-ink-muted hover:text-ink"
                        >
                          &larr; Back to Form
                        </button>

                        <button
                          type="submit"
                          disabled={isProcessing}
                          className="btn-primary py-3 px-6 text-xs flex items-center justify-center gap-2"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>
                            {isProcessing
                              ? 'Provisioning Cloud Node...'
                              : `Pay ₹${grandTotal.toLocaleString('en-IN')} & Deploy Node`}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* TAB 2: CARDS */}
                  {paymentMethod === 'card' && (
                    <form onSubmit={handleFinalPayment} className="space-y-4 font-mono text-xs">
                      <div>
                        <label className="block text-ink font-semibold mb-1">Card Number</label>
                        <input
                          type="text"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          placeholder="4532 •••• •••• 8841 (RuPay / Visa / Master)"
                          className="w-full px-3 py-2.5 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-ink font-semibold mb-1">Expiry Date</label>
                          <input
                            type="text"
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(e.target.value)}
                            placeholder="MM/YY"
                            className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-ink font-semibold mb-1">CVV / CVC</label>
                          <input
                            type="password"
                            maxLength={4}
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value)}
                            placeholder="•••"
                            className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-ink font-semibold mb-1">Name on Card</label>
                        <input
                          type="text"
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          placeholder="RAHUL VERMA"
                          className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink uppercase focus:border-crimson focus:outline-none"
                        />
                      </div>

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
                          disabled={isProcessing}
                          className="btn-primary py-3 px-6 text-xs flex items-center gap-2"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>
                            {isProcessing
                              ? 'Authorizing Card...'
                              : `Pay ₹${grandTotal.toLocaleString('en-IN')} via Card`}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* TAB 3: NETBANKING */}
                  {paymentMethod === 'netbanking' && (
                    <form onSubmit={handleFinalPayment} className="space-y-4 font-mono text-xs">
                      <label className="block text-ink font-semibold mb-1">
                        Select Indian Banking Portal
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank', 'Kotak Mahindra', 'Punjab National Bank'].map((b) => (
                          <button
                            key={b}
                            type="button"
                            onClick={() => setSelectedBank(b)}
                            className={`p-2.5 rounded-lg border text-left flex items-center justify-between transition-colors ${
                              selectedBank === b
                                ? 'bg-crimson text-white border-crimson font-bold'
                                : 'bg-neutral-surface text-ink border-hairline hover:bg-white'
                            }`}
                          >
                            <span>{b}</span>
                            {selectedBank === b && <Check className="w-3.5 h-3.5" />}
                          </button>
                        ))}
                      </div>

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
                          disabled={isProcessing}
                          className="btn-primary py-3 px-6 text-xs flex items-center gap-2"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>
                            {isProcessing
                              ? 'Connecting Bank...'
                              : `Authorize ₹${grandTotal.toLocaleString('en-IN')} with ${selectedBank}`}
                          </span>
                        </button>
                      </div>
                    </form>
                  )}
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
                              Cycle: {item.billingCycle}
                            </span>
                          </div>
                          <span className="font-bold text-ink">
                            ₹{(item.unitPrice * (item.billingCycle === 'annual' ? 12 : 1)).toLocaleString('en-IN')}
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

                  {!appliedCoupon ? (
                    <form onSubmit={handleApplyCoupon} className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => {
                          setCouponInput(e.target.value.toUpperCase());
                          setCouponError(null);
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
                        <span className="font-bold text-emerald-800">{appliedCoupon.code}</span>
                        <span className="text-emerald-700">(-₹{appliedCoupon.discountAmount})</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="text-ink-muted hover:text-crimson font-bold text-[11px]"
                      >
                        Remove
                      </button>
                    </div>
                  )}

                  {couponError && (
                    <p className="text-[11px] font-mono text-crimson">{couponError}</p>
                  )}
                  {couponSuccess && (
                    <p className="text-[11px] font-mono text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      {couponSuccess}
                    </p>
                  )}
                </div>

                {/* PRICING TOTALS */}
                <div className="space-y-2 text-xs font-mono text-ink pt-3 border-t border-hairline">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Taxable Subtotal:</span>
                    <span className="font-semibold">₹{rawSubtotal.toLocaleString('en-IN')}</span>
                  </div>

                  {appliedCoupon && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Promo Discount ({appliedCoupon.code}):</span>
                      <span>-₹{discountAmount.toLocaleString('en-IN')}</span>
                    </div>
                  )}

                  <div className="flex justify-between">
                    <span className="text-ink-muted">GST @ 18% (9% CGST + 9% SGST):</span>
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
                  <span>Sub-45s Automated Provisioning • 30-Day Guarantee</span>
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
