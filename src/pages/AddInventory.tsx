import { useState } from 'react'
import { motion } from 'framer-motion'
import { Plus, Package, CheckCircle2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '@/stores/appStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'
import { COLORS } from '@/types'
import { useToast } from '@/hooks/useToast'

interface FormState {
  productType: string
  size: string
  color: string
  customColor: string
  stock: string
  price: string
}

const defaultForm: FormState = {
  productType: '',
  size: '',
  color: '',
  customColor: '',
  stock: '1',
  price: ''
}

export function AddInventory() {
  const { activeBusiness, productTypes, sizesByType } = useAppStore()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState<FormState>(defaultForm)
  const sizes = sizesByType[form.productType] ?? []
  const [loading, setLoading] = useState(false)
  const [recentAdded, setRecentAdded] = useState<{ label: string; stock: number }[]>([])

  function set(key: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!activeBusiness) {
      toast({ title: 'Error', description: 'Selecciona un negocio primero', variant: 'destructive' })
      return
    }
    if (!form.productType || !form.size || (!form.color && !form.customColor)) {
      toast({ title: 'Campos incompletos', description: 'Completa todos los campos requeridos', variant: 'destructive' })
      return
    }

    const finalColor = form.customColor.trim() || form.color
    const stockNum = parseInt(form.stock) || 0
    if (stockNum <= 0) {
      toast({ title: 'Stock inválido', description: 'El stock debe ser mayor a 0', variant: 'destructive' })
      return
    }

    setLoading(true)
    try {
      await window.api.inventory.upsert({
        businessId: activeBusiness.id,
        productType: form.productType,
        size: form.size,
        color: finalColor,
        stock: stockNum,
        price: parseFloat(form.price) || 0
      })

      const ptConfig = productTypes.find((p) => p.value === form.productType)
      const label = `${ptConfig?.emoji ?? ''} ${form.productType} - ${form.size} - ${finalColor}`
      setRecentAdded((prev) => [{ label, stock: stockNum }, ...prev].slice(0, 5))

      toast({
        title: '¡Agregado!',
        description: `+${stockNum} unidades de ${finalColor} talla ${form.size}`
      })

      setForm((prev) => ({ ...prev, color: '', customColor: '', stock: '1', price: prev.price }))
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  if (!activeBusiness) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">Selecciona un negocio primero</p>
      </div>
    )
  }

  if (productTypes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-center p-6">
        <Package className="w-12 h-12 text-muted-foreground" />
        <p className="text-muted-foreground">Sin tipos de prenda configurados</p>
        <Button onClick={() => navigate('/settings')} variant="outline" size="sm">
          Ir a Configuración
        </Button>
      </div>
    )
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-6 max-w-2xl mx-auto space-y-6">
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-xl font-bold">Agregar Stock</h1>
          <p className="text-sm text-muted-foreground">
            Añade nuevas unidades al inventario de {activeBusiness.name}
          </p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <Card className="border-border/80">
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Package className="w-4 h-4 text-primary" />
                Nueva Entrada de Inventario
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Product type */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                    Tipo de Prenda *
                  </Label>
                  <div className={`grid gap-2 ${productTypes.length <= 3 ? 'grid-cols-3' : 'grid-cols-4'}`}>
                    {productTypes.map((pt) => (
                      <button
                        key={pt.value}
                        type="button"
                        onClick={() => { set('productType', pt.value); set('size', '') }}
                        className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all ${
                          form.productType === pt.value
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border bg-muted/30 text-muted-foreground hover:border-border/80 hover:bg-muted/60'
                        }`}
                      >
                        <span className="text-2xl">{pt.emoji}</span>
                        <span className="text-xs font-medium text-center leading-tight">{pt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Size */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Talla *</Label>
                  <div className="flex flex-wrap gap-2">
                    {sizes.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => set('size', s.value)}
                        className={`px-3 py-1.5 rounded-lg text-sm font-medium border transition-all ${
                          form.size === s.value
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border bg-muted/30 text-muted-foreground hover:border-border/80'
                        }`}
                      >
                        {s.value}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Color *</Label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => { set('color', c); set('customColor', '') }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                          form.color === c && !form.customColor
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border bg-muted/30 text-muted-foreground hover:border-border/80'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                  <Input
                    placeholder="O escribe un color personalizado..."
                    value={form.customColor}
                    onChange={(e) => { set('customColor', e.target.value); set('color', '') }}
                    className="text-sm"
                  />
                </div>

                {/* Stock and price */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                      Cantidad *
                    </Label>
                    <Input
                      type="number"
                      min="1"
                      placeholder="1"
                      value={form.stock}
                      onChange={(e) => set('stock', e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                      Precio unitario
                    </Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={form.price}
                      onChange={(e) => set('price', e.target.value)}
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full gap-2" disabled={loading} size="lg">
                  {loading ? <span className="animate-spin">⏳</span> : <Plus className="w-4 h-4" />}
                  {loading ? 'Guardando...' : 'Agregar al Inventario'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </motion.div>

        {/* Recently added */}
        {recentAdded.length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Card className="border-border/80">
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-400" />
                  Agregados Recientemente
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {recentAdded.map((item, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-green-500/5 border border-green-500/20"
                  >
                    <span className="text-sm">{item.label}</span>
                    <span className="text-xs font-semibold text-green-400">+{item.stock} uds</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </ScrollArea>
  )
}
