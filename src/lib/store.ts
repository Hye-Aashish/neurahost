import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { CartItem } from '@/types';

interface AppStore {
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;

  cartItems: CartItem[];
  addToCart: (item: Omit<CartItem, 'id'>) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;

  /** Entered in the cart and carried through to checkout. */
  couponCode: string;
  setCouponCode: (code: string) => void;
  gstin: string;
  setGstin: (gstin: string) => void;

  billingCycle: 'monthly' | 'annual';
  setBillingCycle: (cycle: 'monthly' | 'annual') => void;

  easterEggActive: boolean;
  triggerEasterEgg: () => void;
  dismissEasterEgg: () => void;

  domainQuery: string;
  setDomainQuery: (q: string) => void;
}

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      isCartOpen: false,
      openCart: () => set({ isCartOpen: true }),
      closeCart: () => set({ isCartOpen: false }),
      toggleCart: () => set((s) => ({ isCartOpen: !s.isCartOpen })),

      cartItems: [],
      addToCart: (item) =>
        set((s) => ({
          cartItems: [...s.cartItems, { ...item, id: Math.random().toString(36).substring(7) }],
          isCartOpen: true,
        })),
      removeFromCart: (id) => set((s) => ({ cartItems: s.cartItems.filter((i) => i.id !== id) })),
      clearCart: () => set({ cartItems: [], couponCode: '' }),

      couponCode: '',
      setCouponCode: (couponCode) => set({ couponCode }),
      gstin: '',
      setGstin: (gstin) => set({ gstin }),

      billingCycle: 'annual',
      setBillingCycle: (billingCycle) => set({ billingCycle }),

      easterEggActive: false,
      triggerEasterEgg: () => set({ easterEggActive: true }),
      dismissEasterEgg: () => set({ easterEggActive: false }),

      domainQuery: '',
      setDomainQuery: (domainQuery) => set({ domainQuery }),
    }),
    {
      name: 'neurahost-cart',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        cartItems: s.cartItems,
        couponCode: s.couponCode,
        gstin: s.gstin,
        billingCycle: s.billingCycle,
      }),
      // The server renders an empty cart, so the saved one is loaded after hydration (StoreHydrator).
      skipHydration: true,
    }
  )
);
