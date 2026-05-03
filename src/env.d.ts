/// <reference types="vite/client" />

interface Window {
  api: {
    window: {
      minimize: () => void
      maximize: () => void
      close: () => void
      isMaximized: () => Promise<boolean>
    }
    businesses: {
      getAll: () => Promise<import('./types').Business[]>
      create: (data: { name: string; description: string; color: string }) => Promise<import('./types').Business>
      update: (id: number, data: object) => Promise<import('./types').Business>
      delete: (id: number) => Promise<{ success: boolean }>
    }
    inventory: {
      getAll: (businessId: number) => Promise<import('./types').InventoryItem[]>
      getByType: (businessId: number, type: string) => Promise<import('./types').InventoryItem[]>
      upsert: (data: object) => Promise<import('./types').InventoryItem>
      updateStock: (id: number, delta: number) => Promise<import('./types').InventoryItem>
      delete: (id: number) => Promise<{ success: boolean }>
      getLowStock: (businessId: number) => Promise<import('./types').InventoryItem[]>
      getSummary: (businessId: number) => Promise<import('./types').InventorySummary>
    }
    orders: {
      getAll: (businessId: number) => Promise<import('./types').Order[]>
      getAllBusinesses: () => Promise<import('./types').Order[]>
      create: (data: object) => Promise<import('./types').Order>
      updateStatus: (orderId: number, status: string) => Promise<import('./types').Order>
      delete: (orderId: number) => Promise<{ success: boolean }>
    }
    reports: {
      getTransactions: (businessId: number, from?: string, to?: string) => Promise<import('./types').Transaction[]>
      addTransaction: (data: object) => Promise<import('./types').Transaction>
      deleteTransaction: (id: number) => Promise<{ success: boolean }>
      getSummary: (businessId: number, from?: string, to?: string) => Promise<import('./types').ReportSummary>
    }
    settings: {
      getProductTypes: () => Promise<import('./types').ProductTypeConfig[]>
      createProductType: (data: { value: string; label: string; emoji: string }) => Promise<import('./types').ProductTypeConfig>
      updateProductType: (id: number, data: object) => Promise<import('./types').ProductTypeConfig>
      deleteProductType: (id: number) => Promise<{ success: boolean }>
      reorderProductTypes: (ids: number[]) => Promise<{ success: boolean }>
      getSizes: () => Promise<import('./types').SizeConfig[]>
      getAllSizesByType: () => Promise<Record<string, import('./types').SizeConfig[]>>
      getSizesForType: (productType: string) => Promise<import('./types').SizeConfig[]>
      createSizeForType: (productType: string, value: string) => Promise<import('./types').SizeConfig>
      deleteSizeForType: (id: number) => Promise<{ success: boolean }>
      reorderSizesForType: (ids: number[]) => Promise<{ success: boolean }>
    }
    app: {
      getDataPath: () => Promise<string>
      openDataFolder: () => Promise<void>
      backupDb: () => Promise<{ success: boolean; path?: string }>
      restoreDb: () => Promise<{ success: boolean }>
    }
    customers: {
      getAll: (businessId: number) => Promise<import('./types').Customer[]>
      search: (businessId: number, query: string) => Promise<import('./types').Customer[]>
      create: (data: { businessId: number; name: string; phone: string; notes: string }) => Promise<import('./types').Customer>
      update: (id: number, data: object) => Promise<import('./types').Customer>
      delete: (id: number) => Promise<{ success: boolean }>
    }
    updater: {
      checkForUpdates: () => Promise<void>
      installUpdate: () => Promise<void>
      onChecking: (cb: () => void) => void
      onAvailable: (cb: (info: { version?: string }) => void) => void
      onNotAvailable: (cb: () => void) => void
      onProgress: (cb: (p: unknown) => void) => void
      onDownloaded: (cb: (info: { version?: string }) => void) => void
      onError: (cb: (msg: string) => void) => void
    }
  }
}
