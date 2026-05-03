import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Building2, Plus, Pencil, Trash2, Check } from 'lucide-react'
import { useAppStore } from '@/stores/appStore'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { Business } from '@/types'
import { useToast } from '@/hooks/useToast'

const PALETTE = [
  '#7c3aed', '#2563eb', '#059669', '#d97706', '#dc2626',
  '#db2777', '#0891b2', '#65a30d', '#9333ea', '#f97316'
]

interface BusinessForm {
  name: string
  description: string
  color: string
}

const defaultForm: BusinessForm = { name: '', description: '', color: '#7c3aed' }

export function Businesses() {
  const { businesses, setBusinesses, activeBusiness, setActiveBusiness } = useAppStore()
  const { toast } = useToast()
  const [showDialog, setShowDialog] = useState(false)
  const [editTarget, setEditTarget] = useState<Business | null>(null)
  const [form, setForm] = useState<BusinessForm>(defaultForm)
  const [loading, setLoading] = useState(false)

  function openCreate() {
    setEditTarget(null)
    setForm(defaultForm)
    setShowDialog(true)
  }

  function openEdit(b: Business) {
    setEditTarget(b)
    setForm({ name: b.name, description: b.description, color: b.color })
    setShowDialog(true)
  }

  async function save() {
    if (!form.name.trim()) {
      toast({ title: 'Error', description: 'El nombre es requerido', variant: 'destructive' })
      return
    }
    setLoading(true)
    try {
      if (editTarget) {
        const updated = await window.api.businesses.update(editTarget.id, form)
        const newList = businesses.map((b) => (b.id === editTarget.id ? updated : b))
        setBusinesses(newList)
        if (activeBusiness?.id === editTarget.id) setActiveBusiness(updated)
        toast({ title: 'Negocio actualizado' })
      } else {
        const created = await window.api.businesses.create(form)
        const newList = [...businesses, created]
        setBusinesses(newList)
        if (businesses.length === 0) setActiveBusiness(created)
        toast({ title: '¡Negocio creado!', description: form.name })
      }
      setShowDialog(false)
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  async function deleteBusiness(b: Business) {
    if (businesses.length <= 1) {
      toast({ title: 'Error', description: 'Debes tener al menos un negocio', variant: 'destructive' })
      return
    }
    try {
      await window.api.businesses.delete(b.id)
      const newList = businesses.filter((biz) => biz.id !== b.id)
      setBusinesses(newList)
      if (activeBusiness?.id === b.id) setActiveBusiness(newList[0])
      toast({ title: 'Negocio eliminado' })
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 pt-6 pb-4 border-b border-border">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Negocios</h1>
            <p className="text-sm text-muted-foreground">Gestiona tus perfiles de negocio</p>
          </div>
          <Button onClick={openCreate} size="sm" className="gap-2">
            <Plus className="w-4 h-4" /> Nuevo Negocio
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-6">
          {businesses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Building2 className="w-16 h-16 text-muted-foreground mb-4" />
              <p className="text-lg font-medium text-muted-foreground">Sin negocios</p>
              <p className="text-sm text-muted-foreground mt-1 mb-4">Crea tu primer perfil de negocio</p>
              <Button onClick={openCreate} className="gap-2">
                <Plus className="w-4 h-4" /> Crear Negocio
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <AnimatePresence>
                {businesses.map((b, i) => (
                  <motion.div
                    key={b.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ delay: i * 0.04 }}
                  >
                    <Card
                      className={`card-hover border-border/80 cursor-pointer group transition-all ${
                        activeBusiness?.id === b.id ? 'ring-2' : ''
                      }`}
                      style={
                        activeBusiness?.id === b.id
                          ? { ringColor: b.color, borderColor: b.color + '40' }
                          : {}
                      }
                      onClick={() => setActiveBusiness(b)}
                    >
                      <CardContent className="p-5">
                        <div className="flex items-start justify-between mb-4">
                          <div
                            className="w-12 h-12 rounded-xl flex items-center justify-center text-xl font-bold text-white"
                            style={{ background: `linear-gradient(135deg, ${b.color}, ${b.color}99)` }}
                          >
                            {b.name[0].toUpperCase()}
                          </div>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={(e) => { e.stopPropagation(); openEdit(b) }}
                              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); deleteBusiness(b) }}
                              className="p-1.5 rounded-lg hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-semibold">{b.name}</p>
                            {activeBusiness?.id === b.id && (
                              <div
                                className="w-4 h-4 rounded-full flex items-center justify-center"
                                style={{ background: b.color }}
                              >
                                <Check className="w-2.5 h-2.5 text-white" />
                              </div>
                            )}
                          </div>
                          {b.description && (
                            <p className="text-sm text-muted-foreground mt-0.5 truncate">
                              {b.description}
                            </p>
                          )}
                        </div>

                        {activeBusiness?.id === b.id && (
                          <div
                            className="mt-3 text-xs font-medium px-2.5 py-1 rounded-full w-fit"
                            style={{ background: b.color + '20', color: b.color }}
                          >
                            Activo
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Create/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-primary" />
              {editTarget ? 'Editar Negocio' : 'Nuevo Negocio'}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                Nombre *
              </Label>
              <Input
                placeholder="Mi Negocio"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                Descripción
              </Label>
              <Input
                placeholder="Descripción opcional"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                Color
              </Label>
              <div className="flex flex-wrap gap-2">
                {PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, color: c }))}
                    className="w-7 h-7 rounded-full transition-all hover:scale-110"
                    style={{
                      background: c,
                      outline: form.color === c ? `2px solid ${c}` : 'none',
                      outlineOffset: 2
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Preview */}
            <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 border border-border">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold"
                style={{ background: form.color }}
              >
                {form.name ? form.name[0].toUpperCase() : '?'}
              </div>
              <div>
                <p className="text-sm font-medium">{form.name || 'Nombre del negocio'}</p>
                <p className="text-xs text-muted-foreground">{form.description || 'Sin descripción'}</p>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Cancelar</Button>
            <Button onClick={save} disabled={loading} className="gap-2">
              {loading ? <span className="animate-spin">⏳</span> : <Check className="w-4 h-4" />}
              {editTarget ? 'Guardar' : 'Crear'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
