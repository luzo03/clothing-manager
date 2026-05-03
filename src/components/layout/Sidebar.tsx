import { NavLink } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Package, PlusCircle, ClipboardList,
  Building2, BarChart3, Settings, ChevronLeft, ChevronRight, Users
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/stores/appStore'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select'

const NAV_ITEMS = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/inventory', icon: Package, label: 'Inventario' },
  { to: '/add-inventory', icon: PlusCircle, label: 'Agregar Stock' },
  { to: '/orders', icon: ClipboardList, label: 'Órdenes' },
  { to: '/customers', icon: Users, label: 'Clientes' },
  { to: '/businesses', icon: Building2, label: 'Negocios' },
  { to: '/reports', icon: BarChart3, label: 'Reportes' },
  { to: '/settings', icon: Settings, label: 'Configuración' }
]

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar, businesses, activeBusiness, setActiveBusiness } =
    useAppStore()

  return (
    <motion.div
      animate={{ width: sidebarCollapsed ? 64 : 220 }}
      transition={{ duration: 0.2, ease: 'easeInOut' }}
      className="flex flex-col h-full bg-card border-r border-border shrink-0 overflow-hidden"
    >
      {/* Business selector */}
      <div className="p-3 border-b border-border">
        <AnimatePresence mode="wait">
          {!sidebarCollapsed ? (
            <motion.div
              key="expanded"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
            >
              <p className="text-xs text-muted-foreground mb-1.5 font-medium px-1">NEGOCIO</p>
              <Select
                value={activeBusiness?.id?.toString()}
                onValueChange={(val) => {
                  const biz = businesses.find((b) => b.id === parseInt(val))
                  if (biz) setActiveBusiness(biz)
                }}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Seleccionar..." />
                </SelectTrigger>
                <SelectContent>
                  {businesses.map((b) => (
                    <SelectItem key={b.id} value={b.id.toString()}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ background: b.color }}
                        />
                        {b.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </motion.div>
          ) : (
            <motion.div
              key="collapsed"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex justify-center"
            >
              {activeBusiness && (
                <div
                  className="w-7 h-7 rounded-full border-2 border-border flex items-center justify-center text-xs font-bold"
                  style={{ background: activeBusiness.color + '30', borderColor: activeBusiness.color }}
                >
                  {activeBusiness.name[0]}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Nav items */}
      <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-2.5 py-2 rounded-lg text-sm transition-all duration-150',
                'hover:bg-accent hover:text-foreground',
                isActive
                  ? 'bg-primary/15 text-primary font-medium'
                  : 'text-muted-foreground'
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={cn(
                    'shrink-0 transition-colors',
                    sidebarCollapsed ? 'w-5 h-5' : 'w-4 h-4',
                    isActive ? 'text-primary' : ''
                  )}
                />
                <AnimatePresence mode="wait">
                  {!sidebarCollapsed && (
                    <motion.span
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: 'auto' }}
                      exit={{ opacity: 0, width: 0 }}
                      transition={{ duration: 0.15 }}
                      className="overflow-hidden whitespace-nowrap"
                    >
                      {label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Collapse toggle */}
      <div className="p-2 border-t border-border">
        <button
          onClick={toggleSidebar}
          className="w-full flex items-center justify-center gap-2 px-2 py-2 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-all text-xs"
        >
          {sidebarCollapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4" />
              <span>Colapsar</span>
            </>
          )}
        </button>
      </div>
    </motion.div>
  )
}
