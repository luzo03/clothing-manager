import { Outlet } from 'react-router-dom'
import { TitleBar } from './TitleBar'
import { Sidebar } from './Sidebar'
import { Toaster } from '@/components/ui/toaster'
import { UpdateBanner } from '@/components/UpdateBanner'

export function Layout() {
  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      <TitleBar />
      <UpdateBanner />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-hidden">
          <Outlet />
        </main>
      </div>
      <Toaster />
    </div>
  )
}
