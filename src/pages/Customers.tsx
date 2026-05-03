import { useEffect, useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Users, Search, Plus, Trash2, Pencil, Phone, FileText, ShoppingBag, TrendingUp, X, Check } from 'lucide-react'
import { useAppStore } from '@/stores/appStore'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import type { Customer } from '@/types'
import { formatCurrency } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'

export function Customers() {
  const { activeBusiness } = useAppStore()
  const { toast } = useToast()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showDialog, setShowDialog] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState({ name: '', phone: '', notes: '' })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (activeBusiness) load()
  }, [activeBusiness?.id])

  async function load() {
    if (!activeBusiness) return
    setLoading(true)
    try {
      setCustomers(await window.api.customers.getAll(activeBusiness.id))
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  function openCreate() {
    setEditingId(null)
    setForm({ name: '', phone: '', notes: '' })
    setShowDialog(true)
  }

  function openEdit(c: Customer) {
    setEditingId(c.id)
    setForm({ name: c.name, phone: c.phone, notes: c.notes })
    setShowDialog(true)
  }

  async function handleSave() {
    if (!activeBusiness || !form.name.trim()) {
      toast({ title: 'Nombre requerido', variant: 'destructive' })
      return
    }
    setSaving(true)
    try {
      if (editingId) {
        const updated = await window.api.customers.update(editingId, form)
        setCustomers((prev) => prev.map((c) => (c.id === editingId ? { ...c, ...updated } : c)))
        toast({ title: 'Cliente actualizado' })
      } else {
        const created = await window.api.customers.create({
          businessId: activeBusiness.id,
          ...form
        })
        setCustomers((prev) => [{ ...created, order_count: 0, total_spent: 0 }, ...prev])
        toast({ title: '¡Cliente añadido!' })
      }
      setShowDialog(false)
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(id: number) {
    try {
      await window.api.customers.delete(id)
      setCustomers((prev) => prev.filter((c) => c.id !== id))
      toast({ title: 'Cliente eliminado' })
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    }
  }

  const filtered = customers.filter((c) =>
    !search || c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.phone.includes(search)
  )

  const totalRevenue = customers.reduce((acc, c) => acc + c.total_spent, 0)
  const totalOrders = customers.reduce((acc, c) => acc + c.order_count, 0)

  if (!activeBusiness) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">Selecciona un negocio primero</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 border-b border-border space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Clientes</h1>
            <p className="text-sm text-muted-foreground">{activeBusiness.name}</p>
          </div>
          <Button onClick={openCreate} size="sm" className="gap-2">
            <Plus className="w-4 h-4" /> Nuevo Cliente
          </Button>
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total Clientes', value: customers.length, icon: Users, color: '#7c3aed' },
            { label: 'Total Órdenes', value: totalOrders, icon: ShoppingBag, color: '#3b82f6' },
            { label: 'Ingresos Totales', value: formatCurrency(totalRevenue), icon: TrendingUp, color: '#10b981' }
          ].map((s) => (
            <div
              key={s.label}
              className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 border border-border"
            >
              <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style={{ background: s.color + '20' }}>
                <s.icon className="w-4 h-4" style={{ color: s.color }} />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="text-sm font-bold" style={{ color: s.color }}>{loading ? '—' : s.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="relative max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Buscar cliente..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
        </div>
      </div>

      {/* List */}
      <ScrollArea className="flex-1">
        <div className="p-6 space-y-2">
          {loading ? (
            [...Array(5)].map((_, i) => (
              <div key={i} className="h-20 bg-muted rounded-xl animate-pulse" />
            ))
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Users className="w-12 h-12 text-muted-foreground mb-3" />
              <p className="text-muted-foreground font-medium">
                {search ? 'Sin resultados' : 'Sin clientes aún'}
              </p>
              {!search && (
                <Button variant="ghost" size="sm" className="mt-2 text-xs" onClick={openCreate}>
                  Añadir primer cliente
                </Button>
              )}
            </div>
          ) : (
            <AnimatePresence>
              {filtered.map((c, i) => (
                <motion.div
                  key={c.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ delay: i * 0.02 }}
                >
                  <Card className="border-border/80 group">
                    <CardContent className="p-4 flex items-center gap-4">
                      {/* Avatar */}
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                        style={{ background: activeBusiness.color + '25', color: activeBusiness.color }}
                      >
                        {c.name[0]?.toUpperCase()}
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold">{c.name}</p>
                        <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                          {c.phone && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <Phone className="w-3 h-3" />{c.phone}
                            </span>
                          )}
                          {c.notes && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1 truncate max-w-xs">
                              <FileText className="w-3 h-3 shrink-0" />{c.notes}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Stats */}
                      <div className="flex items-center gap-6 text-right shrink-0">
                        <div>
                          <p className="text-xs text-muted-foreground">Órdenes</p>
                          <p className="text-sm font-bold">{c.order_count}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Total generado</p>
                          <p className="text-sm font-bold text-emerald-400">{formatCurrency(c.total_spent)}</p>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="ghost" size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-foreground"
                          onClick={() => openEdit(c)}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          variant="ghost" size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDelete(c.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>
      </ScrollArea>

      {/* Add/Edit dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              {editingId ? 'Editar Cliente' : 'Nuevo Cliente'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Nombre *</Label>
              <Input
                placeholder="Nombre completo"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Teléfono</Label>
              <Input
                placeholder="Número de contacto"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Notas</Label>
              <Input
                placeholder="Observaciones opcionales"
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving || !form.name.trim()} className="gap-2">
              {saving ? <span className="animate-spin">⏳</span> : <Check className="w-4 h-4" />}
              {editingId ? 'Guardar' : 'Añadir Cliente'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
