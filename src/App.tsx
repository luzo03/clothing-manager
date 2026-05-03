import { HashRouter, Routes, Route } from 'react-router-dom'
import { useEffect } from 'react'
import { Layout } from '@/components/layout/Layout'
import { Dashboard } from '@/pages/Dashboard'
import { Inventory } from '@/pages/Inventory'
import { AddInventory } from '@/pages/AddInventory'
import { Orders } from '@/pages/Orders'
import { Businesses } from '@/pages/Businesses'
import { Reports } from '@/pages/Reports'
import { Settings } from '@/pages/Settings'
import { Customers } from '@/pages/Customers'
import { useAppStore } from '@/stores/appStore'

export default function App() {
  const {
    setBusinesses, activeBusiness, setActiveBusiness,
    setProductTypes, setSizes, setSizesByType,
    setUpdateAvailable, setUpdateDownloaded
  } = useAppStore()

  useEffect(() => {
    loadBootstrap()
    setupUpdaterListeners()
  }, [])

  async function loadBootstrap() {
    try {
      const [businesses, productTypes, sizes, sizesByType] = await Promise.all([
        window.api.businesses.getAll(),
        window.api.settings.getProductTypes(),
        window.api.settings.getSizes(),
        window.api.settings.getAllSizesByType()
      ])
      setBusinesses(businesses)
      setProductTypes(productTypes)
      setSizes(sizes)
      setSizesByType(sizesByType)
      if (businesses.length > 0 && !activeBusiness) {
        setActiveBusiness(businesses[0])
      } else if (activeBusiness) {
        const stillExists = businesses.find((b: { id: number }) => b.id === activeBusiness.id)
        if (!stillExists && businesses.length > 0) setActiveBusiness(businesses[0])
      }
    } catch (e) {
      console.error('Bootstrap failed:', e)
    }
  }

  function setupUpdaterListeners() {
    if (!window.api?.updater) return
    window.api.updater.onAvailable((info: { version?: string }) => {
      setUpdateAvailable(true, info?.version)
    })
    window.api.updater.onDownloaded((info: { version?: string }) => {
      setUpdateDownloaded(true)
      setUpdateAvailable(false, info?.version)
    })
  }

  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/add-inventory" element={<AddInventory />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/businesses" element={<Businesses />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/customers" element={<Customers />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
