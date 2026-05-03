import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Business, InventoryItem, Order, Transaction, ProductTypeConfig, SizeConfig } from '@/types'

interface AppState {
  // Business
  businesses: Business[]
  activeBusiness: Business | null
  setBusinesses: (businesses: Business[]) => void
  setActiveBusiness: (business: Business | null) => void

  // Config (product types & sizes — loaded from DB)
  productTypes: ProductTypeConfig[]
  sizes: SizeConfig[]                              // legacy global sizes (kept for compat)
  sizesByType: Record<string, SizeConfig[]>        // sizes per product type
  setProductTypes: (pt: ProductTypeConfig[]) => void
  setSizes: (sz: SizeConfig[]) => void
  setSizesByType: (s: Record<string, SizeConfig[]>) => void

  // Inventory
  inventory: InventoryItem[]
  setInventory: (items: InventoryItem[]) => void

  // Orders
  orders: Order[]
  setOrders: (orders: Order[]) => void
  allOrders: Order[]
  setAllOrders: (orders: Order[]) => void

  // Transactions
  transactions: Transaction[]
  setTransactions: (transactions: Transaction[]) => void

  // UI state
  sidebarCollapsed: boolean
  toggleSidebar: () => void

  // Update state
  updateAvailable: boolean
  updateDownloaded: boolean
  updateVersion: string
  setUpdateAvailable: (v: boolean, version?: string) => void
  setUpdateDownloaded: (v: boolean) => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      businesses: [],
      activeBusiness: null,
      setBusinesses: (businesses) => set({ businesses }),
      setActiveBusiness: (activeBusiness) => set({ activeBusiness }),

      productTypes: [],
      sizes: [],
      sizesByType: {},
      setProductTypes: (productTypes) => set({ productTypes }),
      setSizes: (sizes) => set({ sizes }),
      setSizesByType: (sizesByType) => set({ sizesByType }),

      inventory: [],
      setInventory: (inventory) => set({ inventory }),

      orders: [],
      setOrders: (orders) => set({ orders }),
      allOrders: [],
      setAllOrders: (allOrders) => set({ allOrders }),

      transactions: [],
      setTransactions: (transactions) => set({ transactions }),

      sidebarCollapsed: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),

      updateAvailable: false,
      updateDownloaded: false,
      updateVersion: '',
      setUpdateAvailable: (v, version = '') =>
        set({ updateAvailable: v, updateVersion: version }),
      setUpdateDownloaded: (v) => set({ updateDownloaded: v })
    }),
    {
      name: 'clothing-manager-store',
      partialize: (state) => ({
        activeBusiness: state.activeBusiness,
        sidebarCollapsed: state.sidebarCollapsed
      })
    }
  )
)
