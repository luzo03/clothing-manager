import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  TrendingUp, TrendingDown, DollarSign, Plus, Trash2,
  Calendar, PiggyBank, Receipt, Package, Sparkles
} from 'lucide-react'
import {
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Bar, Legend,
  ComposedChart, Line
} from 'recharts'
import { useAppStore } from '@/stores/appStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import type { Transaction, ReportSummary } from '@/types'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'

const CATEGORIES_INCOME = ['ventas', 'servicios', 'inversión', 'otro']
const CATEGORIES_EXPENSE = ['compras', 'renta', 'servicios', 'marketing', 'nómina', 'transporte', 'otro']

interface TxForm {
  type: 'ingreso' | 'gasto'
  amount: string
  description: string
  category: string
  date: string
}

const today = new Date().toISOString().split('T')[0]
const defaultForm: TxForm = {
  type: 'ingreso',
  amount: '',
  description: '',
  category: 'ventas',
  date: today
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: { value: number; name: string; color: string }[]; label?: string }) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-card border border-border rounded-lg p-3 shadow-lg text-xs space-y-1">
      <p className="font-medium text-muted-foreground mb-1">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted-foreground capitalize">{p.name}:</span>
          <span className="font-semibold">{formatCurrency(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

export function Reports() {
  const { activeBusiness } = useAppStore()
  const { toast } = useToast()
  const [summary, setSummary] = useState<ReportSummary | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [showDialog, setShowDialog] = useState(false)
  const [form, setForm] = useState<TxForm>(defaultForm)
  const [savingTx, setSavingTx] = useState(false)
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  useEffect(() => {
    if (activeBusiness) load()
  }, [activeBusiness?.id])

  async function load() {
    if (!activeBusiness) return
    setLoading(true)
    try {
      const [sum, txs] = await Promise.all([
        window.api.reports.getSummary(activeBusiness.id, dateFrom || undefined, dateTo || undefined),
        window.api.reports.getTransactions(activeBusiness.id, dateFrom || undefined, dateTo || undefined)
      ])
      setSummary(sum)
      setTransactions(txs)
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  async function saveTransaction() {
    if (!activeBusiness || !form.amount || parseFloat(form.amount) <= 0) {
      toast({ title: 'Error', description: 'Ingresa un monto válido', variant: 'destructive' })
      return
    }
    setSavingTx(true)
    try {
      const tx = await window.api.reports.addTransaction({
        businessId: activeBusiness.id,
        type: form.type,
        amount: parseFloat(form.amount),
        description: form.description,
        category: form.category,
        date: form.date
      })
      setTransactions((prev) => [tx, ...prev])
      setShowDialog(false)
      setForm(defaultForm)
      toast({
        title: form.type === 'ingreso' ? 'Ingreso registrado' : 'Gasto registrado',
        description: `${formatCurrency(parseFloat(form.amount))} - ${form.description || form.category}`
      })
      load()
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    } finally {
      setSavingTx(false)
    }
  }

  async function deleteTx(id: number) {
    try {
      await window.api.reports.deleteTransaction(id)
      setTransactions((prev) => prev.filter((t) => t.id !== id))
      load()
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    }
  }

  const categories = form.type === 'ingreso' ? CATEGORIES_INCOME : CATEGORIES_EXPENSE

  if (!activeBusiness) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">Selecciona un negocio primero</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 pt-6 pb-4 border-b border-border">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Reportes Financieros</h1>
            <p className="text-sm text-muted-foreground">{activeBusiness.name}</p>
          </div>
          <div className="flex gap-2 items-center">
            <div className="flex gap-2 items-center">
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-8 w-36 text-xs"
              />
              <span className="text-muted-foreground text-xs">—</span>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-8 w-36 text-xs"
              />
              <Button variant="outline" size="sm" onClick={load} className="h-8 text-xs">
                Filtrar
              </Button>
            </div>
            <Button onClick={() => setShowDialog(true)} size="sm" className="gap-2">
              <Plus className="w-4 h-4" /> Registrar
            </Button>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-6 space-y-6">
          {/* Summary cards — Row 1: Ingresos | Costo Mercancía | Ganancia Bruta */}
          <div className="grid grid-cols-3 gap-4">
            {[
              {
                label: 'Ingresos Totales',
                sublabel: 'De todas las ventas',
                value: summary?.totalIncome ?? 0,
                icon: TrendingUp,
                color: '#10b981',
                bg: 'bg-green-500/10'
              },
              {
                label: 'Costo de Mercancía',
                sublabel: 'Costo base del inventario vendido',
                value: summary?.totalCOGS ?? 0,
                icon: Package,
                color: '#f59e0b',
                bg: 'bg-amber-500/10'
              },
              {
                label: 'Ganancia Bruta',
                sublabel: 'Ingresos − Costo de Mercancía',
                value: summary?.grossProfit ?? 0,
                icon: DollarSign,
                color: (summary?.grossProfit ?? 0) >= 0 ? '#10b981' : '#ef4444',
                bg: (summary?.grossProfit ?? 0) >= 0 ? 'bg-green-500/10' : 'bg-red-500/10'
              }
            ].map((card, i) => (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
              >
                <Card className="border-border/80">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                        {card.label}
                      </p>
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${card.bg}`}>
                        <card.icon className="w-4 h-4" style={{ color: card.color }} />
                      </div>
                    </div>
                    <p className="text-[10px] text-muted-foreground mb-2">{card.sublabel}</p>
                    <p className="text-2xl font-bold" style={{ color: card.color }}>
                      {loading ? '—' : formatCurrency(card.value)}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* Summary cards — Row 2: Gastos Operativos | Ganancia Neta */}
          <div className="grid grid-cols-2 gap-4">
            {[
              {
                label: 'Gastos Operativos',
                sublabel: 'Renta, nómina, marketing, etc.',
                value: summary?.totalExpense ?? 0,
                icon: TrendingDown,
                color: '#ef4444',
                bg: 'bg-red-500/10'
              },
              {
                label: 'Ganancia Neta',
                sublabel: 'Ingresos − Costo de Mercancía − Gastos',
                value: summary?.netProfit ?? 0,
                icon: Sparkles,
                color: (summary?.netProfit ?? 0) >= 0 ? '#10b981' : '#ef4444',
                bg: (summary?.netProfit ?? 0) >= 0 ? 'bg-green-500/10' : 'bg-red-500/10'
              }
            ].map((card, i) => (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.18 + i * 0.06 }}
              >
                <Card className="border-border/80">
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">
                        {card.label}
                      </p>
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${card.bg}`}>
                        <card.icon className="w-4 h-4" style={{ color: card.color }} />
                      </div>
                    </div>
                    <p className="text-[10px] text-muted-foreground mb-2">{card.sublabel}</p>
                    <p className="text-2xl font-bold" style={{ color: card.color }}>
                      {loading ? '—' : formatCurrency(card.value)}
                    </p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* Chart */}
          {summary && summary.monthly.length > 0 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
              <Card className="border-border/80">
                <CardHeader>
                  <CardTitle className="text-sm font-semibold">Desglose Mensual</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={260}>
                    <ComposedChart data={summary.monthly} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
                      <XAxis
                        dataKey="month"
                        tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => {
                          const [y, m] = v.split('-')
                          return new Date(parseInt(y), parseInt(m) - 1).toLocaleDateString('es-MX', { month: 'short' })
                        }}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => `$${(v / 1000).toFixed(1)}k`}
                      />
                      <Tooltip content={<CustomTooltip />} cursor={{ fill: 'hsl(var(--muted))', opacity: 0.5 }} />
                      <Legend
                        wrapperStyle={{ fontSize: 11 }}
                        formatter={(v) => {
                          const labels: Record<string, string> = {
                            ingresos: 'Ingresos',
                            costos: 'Costo Mercancía',
                            gastos: 'Gastos Operativos',
                            ganancia: 'Ganancia Neta'
                          }
                          return <span style={{ color: 'hsl(var(--foreground))' }}>{labels[v] ?? v}</span>
                        }}
                      />
                      <Bar dataKey="ingresos"  fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={32} />
                      <Bar dataKey="costos"    fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={32} />
                      <Bar dataKey="gastos"    fill="#ef4444" radius={[4, 4, 0, 0]} maxBarSize={32} />
                      <Line dataKey="ganancia" stroke="#a78bfa" strokeWidth={2} dot={{ r: 3, fill: '#a78bfa' }} type="monotone" />
                    </ComposedChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {/* Transactions */}
          <Tabs defaultValue="all">
            <div className="flex items-center justify-between mb-3">
              <TabsList>
                <TabsTrigger value="all" className="text-xs">Todas</TabsTrigger>
                <TabsTrigger value="ingreso" className="text-xs">Ingresos</TabsTrigger>
                <TabsTrigger value="gasto" className="text-xs">Gastos</TabsTrigger>
              </TabsList>
            </div>

            {(['all', 'ingreso', 'gasto'] as const).map((tab) => (
              <TabsContent key={tab} value={tab} className="space-y-2">
                {transactions
                  .filter((t) => tab === 'all' || t.type === tab)
                  .map((tx) => (
                    <Card key={tx.id} className="border-border/80 group">
                      <CardContent className="p-3.5 flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            tx.type === 'ingreso' ? 'bg-green-500/10' : 'bg-red-500/10'
                          }`}
                        >
                          {tx.type === 'ingreso' ? (
                            <PiggyBank className="w-4 h-4 text-green-400" />
                          ) : (
                            <Receipt className="w-4 h-4 text-red-400" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">
                            {tx.description || tx.category}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">
                              {tx.category}
                            </Badge>
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {formatDate(tx.date)}
                            </span>
                          </div>
                        </div>
                        <p
                          className="text-sm font-bold shrink-0"
                          style={{ color: tx.type === 'ingreso' ? '#10b981' : '#ef4444' }}
                        >
                          {tx.type === 'ingreso' ? '+' : '-'}{formatCurrency(tx.amount)}
                        </p>
                        <button
                          onClick={() => deleteTx(tx.id)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </CardContent>
                    </Card>
                  ))}
                {transactions.filter((t) => tab === 'all' || t.type === tab).length === 0 && (
                  <div className="py-10 text-center">
                    <p className="text-muted-foreground text-sm">Sin transacciones</p>
                  </div>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </ScrollArea>

      {/* Add transaction dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-primary" />
              Registrar Transacción
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Type toggle */}
            <div className="grid grid-cols-2 gap-2">
              {(['ingreso', 'gasto'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setForm((f) => ({ ...f, type: t, category: t === 'ingreso' ? 'ventas' : 'compras' }))}
                  className={`flex items-center justify-center gap-2 p-3 rounded-xl border-2 font-medium text-sm transition-all ${
                    form.type === t
                      ? t === 'ingreso'
                        ? 'border-green-500 bg-green-500/10 text-green-400'
                        : 'border-red-500 bg-red-500/10 text-red-400'
                      : 'border-border text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {t === 'ingreso' ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                  {t === 'ingreso' ? 'Ingreso' : 'Gasto'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Monto *</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={form.amount}
                  onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground uppercase tracking-wider">Fecha</Label>
                <Input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Categoría</Label>
              <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Descripción</Label>
              <Input
                placeholder="Descripción opcional"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Cancelar</Button>
            <Button
              onClick={saveTransaction}
              disabled={savingTx}
              className={`gap-2 ${form.type === 'gasto' ? 'bg-red-500 hover:bg-red-600' : ''}`}
            >
              {savingTx ? '...' : <Plus className="w-4 h-4" />}
              {form.type === 'ingreso' ? 'Registrar Ingreso' : 'Registrar Gasto'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
