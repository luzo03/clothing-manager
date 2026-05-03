import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  // Window controls
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close'),
    isMaximized: () => ipcRenderer.invoke('window:isMaximized')
  },

  // Businesses
  businesses: {
    getAll: () => ipcRenderer.invoke('businesses:getAll'),
    create: (data: { name: string; description: string; color: string }) =>
      ipcRenderer.invoke('businesses:create', data),
    update: (id: number, data: object) => ipcRenderer.invoke('businesses:update', id, data),
    delete: (id: number) => ipcRenderer.invoke('businesses:delete', id)
  },

  // Inventory
  inventory: {
    getAll: (businessId: number) => ipcRenderer.invoke('inventory:getAll', businessId),
    getByType: (businessId: number, type: string) =>
      ipcRenderer.invoke('inventory:getByType', businessId, type),
    upsert: (data: object) => ipcRenderer.invoke('inventory:upsert', data),
    updateStock: (id: number, delta: number) =>
      ipcRenderer.invoke('inventory:updateStock', id, delta),
    delete: (id: number) => ipcRenderer.invoke('inventory:delete', id),
    getLowStock: (businessId: number) => ipcRenderer.invoke('inventory:getLowStock', businessId),
    getSummary: (businessId: number) => ipcRenderer.invoke('inventory:getSummary', businessId)
  },

  // Orders
  orders: {
    getAll: (businessId: number) => ipcRenderer.invoke('orders:getAll', businessId),
    getAllBusinesses: () => ipcRenderer.invoke('orders:getAllBusinesses'),
    create: (data: object) => ipcRenderer.invoke('orders:create', data),
    updateStatus: (orderId: number, status: string) =>
      ipcRenderer.invoke('orders:updateStatus', orderId, status),
    delete: (orderId: number) => ipcRenderer.invoke('orders:delete', orderId),
    update: (orderId: number, data: object) => ipcRenderer.invoke('orders:update', orderId, data),
    selectImages: () => ipcRenderer.invoke('orders:selectImages'),
    exportPDF: (data: object) => ipcRenderer.invoke('orders:exportPDF', data)
  },

  // Reports
  reports: {
    getTransactions: (businessId: number, from?: string, to?: string) =>
      ipcRenderer.invoke('reports:getTransactions', businessId, from, to),
    addTransaction: (data: object) => ipcRenderer.invoke('reports:addTransaction', data),
    deleteTransaction: (id: number) => ipcRenderer.invoke('reports:deleteTransaction', id),
    getSummary: (businessId: number, from?: string, to?: string) =>
      ipcRenderer.invoke('reports:getSummary', businessId, from, to)
  },

  // Settings
  settings: {
    getProductTypes: () => ipcRenderer.invoke('settings:getProductTypes'),
    createProductType: (data: { value: string; label: string; emoji: string }) =>
      ipcRenderer.invoke('settings:createProductType', data),
    updateProductType: (id: number, data: object) =>
      ipcRenderer.invoke('settings:updateProductType', id, data),
    deleteProductType: (id: number) => ipcRenderer.invoke('settings:deleteProductType', id),
    reorderProductTypes: (ids: number[]) => ipcRenderer.invoke('settings:reorderProductTypes', ids),
    getSizes: () => ipcRenderer.invoke('settings:getSizes'),
    getAllSizesByType: () => ipcRenderer.invoke('settings:getAllSizesByType'),
    getSizesForType: (productType: string) => ipcRenderer.invoke('settings:getSizesForType', productType),
    createSizeForType: (productType: string, value: string) => ipcRenderer.invoke('settings:createSizeForType', productType, value),
    deleteSizeForType: (id: number) => ipcRenderer.invoke('settings:deleteSizeForType', id),
    reorderSizesForType: (ids: number[]) => ipcRenderer.invoke('settings:reorderSizesForType', ids)
  },

  // App utils
  app: {
    getDataPath: () => ipcRenderer.invoke('app:getDataPath'),
    openDataFolder: () => ipcRenderer.invoke('app:openDataFolder'),
    backupDb: (businessName?: string) => ipcRenderer.invoke('app:backupDb', businessName),
    restoreDb: () => ipcRenderer.invoke('app:restoreDb')
  },

  // Customers
  customers: {
    getAll: (businessId: number) => ipcRenderer.invoke('customers:getAll', businessId),
    search: (businessId: number, query: string) => ipcRenderer.invoke('customers:search', businessId, query),
    create: (data: { businessId: number; name: string; phone: string; notes: string }) =>
      ipcRenderer.invoke('customers:create', data),
    update: (id: number, data: object) => ipcRenderer.invoke('customers:update', id, data),
    delete: (id: number) => ipcRenderer.invoke('customers:delete', id)
  },

  // Updater
  updater: {
    checkForUpdates: () => ipcRenderer.invoke('updater:checkForUpdates'),
    installUpdate: () => ipcRenderer.invoke('updater:installUpdate'),
    onChecking: (cb: () => void) => ipcRenderer.on('updater:checking', cb),
    onAvailable: (cb: (info: unknown) => void) =>
      ipcRenderer.on('updater:available', (_e, info) => cb(info)),
    onNotAvailable: (cb: () => void) => ipcRenderer.on('updater:not-available', cb),
    onProgress: (cb: (p: unknown) => void) =>
      ipcRenderer.on('updater:progress', (_e, p) => cb(p)),
    onDownloaded: (cb: (info: unknown) => void) =>
      ipcRenderer.on('updater:downloaded', (_e, info) => cb(info)),
    onError: (cb: (msg: string) => void) =>
      ipcRenderer.on('updater:error', (_e, msg) => cb(msg))
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (e) {
    console.error(e)
  }
} else {
  // @ts-ignore
  window.electron = electronAPI
  // @ts-ignore
  window.api = api
}
