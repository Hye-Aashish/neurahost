'use client';

import React from 'react';
import Loader from '@/components/Loader';
import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import ProductOverview from '@/components/ProductOverview';
import ServerSimply from '@/components/ServerSimply';
import ProductCharacters from '@/components/ProductCharacters';
import NoHiddenPricing from '@/components/NoHiddenPricing';
import CustomerTestimonials from '@/components/CustomerTestimonials';
import FaqAndCtaBand from '@/components/FaqAndCtaBand';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';

export default function HomePage() {
  return (
    <main className="relative min-h-screen bg-white text-ink overflow-x-hidden">
      {/* Fast, minimal, unobtrusive loader */}
      <Loader />

      {/* Redesigned Header: 36px utility bar + 72px sticky nav with 5 items and mega menus */}
      <Navbar />

      {/* Redesigned Hero: Sentence case, 56px domain search, HTML/SVG console visual, 4-stat hairline strip */}
      <Hero />

      {/* 1. Product Overview: 6-card clean grid */}
      <ProductOverview />

      {/* 2. How it Works: 4 numbered steps on a horizontal timeline */}
      <ServerSimply />

      {/* 3. Plans: Starter, Business, Pro, Enterprise + Full Sticky Comparison Table */}
      <ProductCharacters />

      {/* 4. No Hidden Pricing: Clean two-column inclusion tables */}
      <NoHiddenPricing />

      {/* 5. Verified Client Testimonials: Two-column clean quotes */}
      <CustomerTestimonials />

      {/* 6. FAQ Accordion & Final CTA Band (light tint, not crimson) */}
      <FaqAndCtaBand />

      {/* 8. Untouched Footer (Stays exactly as requested) */}
      <Footer />

      {/* Cart Drawer & Checkout State (Logic fully preserved) */}
      <CartDrawer />
    </main>
  );
}
