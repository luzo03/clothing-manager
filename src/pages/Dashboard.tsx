import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Package, AlertTriangle, ShoppingCart, TrendingUp,
  TrendingDown, ArrowRight, Clock
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '@/stores/appStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { InventorySummary, Order, ReportSummary } from '@/types'
import { getStockColor, ORDER_STATUSES } from '@/types'
import { formatCurrency, formatDate } from '@/lib/utils'

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.3 } })
}

export function Dashboard() {
  const { activeBusiness, productTypes } = useAppStore()
  const navigate = useNavigate()
  const [summary, setSummary] = useState<InventorySummary | null>(null)
  const [recentOrders, setRecentOrders] = useState<Order[]>([])
  const [reportSummary, setReportSummary] = useState<ReportSummary | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!activeBusiness) return
    load()
  }, [activeBusiness?.id])

  async function load() {
    if (!activeBusiness) return
    setLoading(true)
    try {
      const [inv, orders, report] = await Promise.all([
        window.api.inventory.getSummary(activeBusiness.id),
        window.api.orders.getAll(activeBusiness.id),
        window.api.reports.getSummary(activeBusiness.id)
      ])
      setSummary(inv)
      setRecentOrders(orders.slice(0, 8))
      setReportSummary(report)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  if (!activeBusiness) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center space-y-2">
          <Package className="w-12 h-12 text-muted-foreground mx-auto" />
          <p className="text-muted-foreground">Selecciona un negocio para continuar</p>
          <Button onClick={() => navigate('/businesses')} variant="outline" size="sm">
            Ir a Negocios
          </Button>
        </div>
      </div>
    )
  }

  const statCards = [
    {
      label: 'Total Variantes',
      value: summary?.total.count ?? 0,
      sub: `${summary?.total.total ?? 0} unidades`,
      icon: Package,
      color: '#7c3aed',
      glow: 'glow-purple'
    },
    {
      label: 'Stock Crítico',
      value: summary?.lowStock ?? 0,
      sub: 'artículos en riesgo',
      icon: AlertTriangle,
      color: '#ef4444',
      glow: 'glow-red'
    },
    {
      label: 'Sin Stock',
      value: summary?.outOfStock ?? 0,
      sub: 'variantes agotadas',
      icon: Package,
      color: '#6b7280',
      glow: ''
    },
    {
      label: 'Balance',
      value: formatCurrency(reportSummary?.balance ?? 0),
      sub: `${formatCurrency(reportSummary?.totalIncome ?? 0)} ingresos`,
      icon: reportSummary && reportSummary.balance >= 0 ? TrendingUp : TrendingDown,
      color: reportSummary && reportSummary.balance >= 0 ? '#10b981' : '#ef4444',
      glow: reportSummary && reportSummary.balance >= 0 ? 'glow-green' : 'glow-red'
    }
  ]

  return (
    <ScrollArea className="h-full">
      <div className="p-6 space-y-6">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-3">
            <div
              className="w-3 h-3 rounded-full"
              style={{ background: activeBusiness.color, boxShadow: `0 0 8px ${activeBusiness.color}` }}
            />
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{activeBusiness.name}</h1>
              <p className="text-sm text-muted-foreground">{activeBusiness.description || 'Panel de control'}</p>
            </div>
          </div>
        </motion.div>

        {/* Stat cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((card, i) => (
            <motion.div key={card.label} custom={i} variants={fadeUp} initial="hidden" animate="visible">
              <Card className={`card-hover border-border/80 ${card.glow}`}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider mb-1">
                        {card.label}
                      </p>
                      <p className="text-2xl font-bold" style={{ color: card.color }}>
                        {loading ? '—' : card.value}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">{card.sub}</p>
                    </div>
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center"
                      style={{ background: card.color + '20' }}
                    >
                      <card.icon className="w-4.5 h-4.5" style={{ color: card.color }} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Stock by category */}
          <motion.div custom={4} variants={fadeUp} initial="hidden" animate="visible">
            <Card className="border-border/80 h-full">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">Stock por Categoría</CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs h-7 gap-1 text-muted-foreground"
                    onClick={() => navigate('/inventory')}
                  >
                    Ver todo <ArrowRight className="w-3 h-3" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {productTypes.map((pt) => {
                  const data = summary?.byType.find((b) => b.product_type === pt.value)
                  const total = data?.total ?? 0
                  const max = Math.max(...(summary?.byType.map((b) => b.total) ?? [1]), 1)
                  const pct = Math.round((total / max) * 100)
                  return (
                    <div key={pt.value} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2">
                          <span>{pt.emoji}</span>
                          <span className="font-medium">{pt.label}</span>
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {data?.variants ?? 0} variantes · {total} uds
                        </span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.6, delay: 0.2 }}
                          className="h-full rounded-full"
                          style={{ background: getStockColor(total) }}
                        />
                      </div>
                    </div>
                  )
                })}
              </CardContent>
            </Card>
          </motion.div>

          {/* Recent orders */}
          <motion.div custom={5} variants={fadeUp} initial="hidden" animate="visible">
            <Card className="border-border/80 h-full">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold">Órdenes Recientes</CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs h-7 gap-1 text-muted-foreground"
                    onClick={() => navigate('/orders')}
                  >
                    Ver todo <ArrowRight className="w-3 h-3" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {loading ? (
                  <div className="space-y-2">
                    {[...Array(4)].map((_, i) => (
                      <div key={i} className="h-12 bg-muted rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : recentOrders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <ShoppingCart className="w-8 h-8 text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">Sin órdenes aún</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2 text-xs"
                      onClick={() => navigate('/orders')}
                    >
                      Crear primera orden
                    </Button>
                  </div>
                ) : (
                  recentOrders.map((order) => {
                    const statusCfg = ORDER_STATUSES.find((s) => s.value === order.status)
                    return (
                      <div
                        key={order.id}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-muted/40 hover:bg-muted/70 transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ background: statusCfg?.color }}
                          />
                          <div>
                            <p className="text-sm font-medium leading-none">
                              {order.customer_name || 'Sin nombre'}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDate(order.created_at)}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold">{formatCurrency(order.total)}</p>
                          <Badge
                            className="text-[10px] px-1.5 py-0"
                            style={{
                              background: statusCfg?.color + '20',
                              color: statusCfg?.color,
                              border: 'none'
                            }}
                          >
                            {statusCfg?.label}
                          </Badge>
                        </div>
                      </div>
                    )
                  })
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Quick actions */}
        <motion.div custom={6} variants={fadeUp} initial="hidden" animate="visible">
          <Card className="border-border/80">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold">Acciones Rápidas</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-3 flex-wrap">
                <Button onClick={() => navigate('/add-inventory')} size="sm" className="gap-2">
                  <Package className="w-4 h-4" /> Agregar Stock
                </Button>
                <Button onClick={() => navigate('/orders')} size="sm" variant="outline" className="gap-2">
                  <ShoppingCart className="w-4 h-4" /> Nueva Orden
                </Button>
                <Button onClick={() => navigate('/reports')} size="sm" variant="outline" className="gap-2">
                  <TrendingUp className="w-4 h-4" /> Ver Reportes
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </ScrollArea>
  )
}
