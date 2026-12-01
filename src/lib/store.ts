import { create } from 'zustand';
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
  
  billingCycle: 'monthly' | 'annual';
  setBillingCycle: (cycle: 'monthly' | 'annual') => void;
  
  easterEggActive: boolean;
  triggerEasterEgg: () => void;
  dismissEasterEgg: () => void;
  
  domainQuery: string;
  setDomainQuery: (q: string) => void;
}

export const useAppStore = create<AppStore>((set) => ({
  isCartOpen: false,
  openCart: () => set({ isCartOpen: true }),
  closeCart: () => set({ isCartOpen: false }),
  toggleCart: () => set((s) => ({ isCartOpen: !s.isCartOpen })),
  
  cartItems: [
    {
      id: 'default-1',
      planId: 'karmachari',
      planName: 'Karmachari (WP Business)',
      billingCycle: 'annual',
      unitPrice: 399,
      domain: 'myawesomebrand.in',
      addOns: {
        dedicatedIP: false,
        prioritySupport: false,
      },
    },
  ],
  addToCart: (item) =>
    set((s) => ({
      cartItems: [...s.cartItems, { ...item, id: Math.random().toString(36).substring(7) }],
      isCartOpen: true,
    })),
  removeFromCart: (id) =>
    set((s) => ({
      cartItems: s.cartItems.filter((i) => i.id !== id),
    })),
  clearCart: () => set({ cartItems: [] }),
  
  billingCycle: 'annual',
  setBillingCycle: (billingCycle) => set({ billingCycle }),
  
  easterEggActive: false,
  triggerEasterEgg: () => set({ easterEggActive: true }),
  dismissEasterEgg: () => set({ easterEggActive: false }),
  
  domainQuery: '',
  setDomainQuery: (domainQuery) => set({ domainQuery }),
}));

