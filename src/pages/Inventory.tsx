import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Package, Search, Trash2, Plus, Minus, Filter, Settings } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '@/stores/appStore'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { InventoryItem } from '@/types'
import { getStockColor, getStockLabel } from '@/types'
import { useToast } from '@/hooks/useToast'

export function Inventory() {
  const { activeBusiness, productTypes, sizes } = useAppStore()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [items, setItems] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filterSize, setFilterSize] = useState('all')
  const [activeTab, setActiveTab] = useState<string>('')

  // Set default tab when productTypes load
  useEffect(() => {
    if (productTypes.length > 0 && !activeTab) {
      setActiveTab(productTypes[0].value)
    }
  }, [productTypes])

  useEffect(() => {
    if (activeBusiness) load()
  }, [activeBusiness?.id])

  async function load() {
    if (!activeBusiness) return
    setLoading(true)
    try {
      const data = await window.api.inventory.getAll(activeBusiness.id)
      setItems(data)
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  async function adjustStock(id: number, delta: number) {
    try {
      const updated = await window.api.inventory.updateStock(id, delta)
      setItems((prev) => prev.map((it) => (it.id === id ? updated : it)))
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    }
  }

  async function deleteItem(id: number) {
    try {
      await window.api.inventory.delete(id)
      setItems((prev) => prev.filter((it) => it.id !== id))
      toast({ title: 'Eliminado', description: 'Artículo eliminado del inventario' })
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    }
  }

  const filteredItems = items.filter((it) => {
    const matchTab = it.product_type === activeTab
    const matchSearch =
      !search ||
      it.color.toLowerCase().includes(search.toLowerCase()) ||
      it.size.toLowerCase().includes(search.toLowerCase())
    const matchSize = filterSize === 'all' || it.size === filterSize
    return matchTab && matchSearch && matchSize
  })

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
        <Settings className="w-12 h-12 text-muted-foreground" />
        <p className="text-muted-foreground font-medium">Sin tipos de prenda configurados</p>
        <Button onClick={() => navigate('/settings')} variant="outline" size="sm">
          Ir a Configuración
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 border-b border-border space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Inventario</h1>
            <p className="text-sm text-muted-foreground">{activeBusiness.name}</p>
          </div>
          <Button onClick={() => navigate('/add-inventory')} size="sm" className="gap-2">
            <Plus className="w-4 h-4" /> Agregar Stock
          </Button>
        </div>
        <div className="flex gap-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por color o talla..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-8 text-sm"
            />
          </div>
          <Select value={filterSize} onValueChange={setFilterSize}>
            <SelectTrigger className="w-28 h-8 text-xs">
              <Filter className="w-3 h-3 mr-1" />
              <SelectValue placeholder="Talla" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {sizes.map((s) => (
                <SelectItem key={s.id} value={s.value}>{s.value}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-6 pt-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            {productTypes.map((pt) => {
              const count = items.filter((it) => it.product_type === pt.value).length
              return (
                <TabsTrigger key={pt.value} value={pt.value} className="gap-1.5 text-xs">
                  {pt.emoji} {pt.label}
                  {count > 0 && (
                    <span className="bg-muted text-muted-foreground rounded-full px-1.5 py-0.5 text-[10px]">
                      {count}
                    </span>
                  )}
                </TabsTrigger>
              )
            })}
          </TabsList>

          {productTypes.map((pt) => (
            <TabsContent key={pt.value} value={pt.value} className="mt-4">
              <ScrollArea className="h-[calc(100vh-280px)]">
                {loading ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 pr-4">
                    {[...Array(8)].map((_, i) => (
                      <div key={i} className="h-36 bg-muted rounded-xl animate-pulse" />
                    ))}
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <Package className="w-12 h-12 text-muted-foreground mb-3" />
                    <p className="text-muted-foreground font-medium">Sin artículos</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {search ? 'Prueba otra búsqueda' : 'Agrega stock para comenzar'}
                    </p>
                  </div>
                ) : (
                  <AnimatePresence>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 pr-4 pb-4">
                      {filteredItems.map((item, i) => (
                        <InventoryCard
                          key={item.id}
                          item={item}
                          index={i}
                          onAdjust={adjustStock}
                          onDelete={deleteItem}
                        />
                      ))}
                    </div>
                  </AnimatePresence>
                )}
              </ScrollArea>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </div>
  )
}

function InventoryCard({
  item, index, onAdjust, onDelete
}: {
  item: InventoryItem
  index: number
  onAdjust: (id: number, delta: number) => void
  onDelete: (id: number) => void
}) {
  const stockColor = getStockColor(item.stock)
  const stockLabel = getStockLabel(item.stock)

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ delay: index * 0.02, duration: 0.2 }}
    >
      <Card
        className="card-hover border-border/80 group overflow-hidden"
        style={{ borderTopColor: stockColor, borderTopWidth: 2 }}
      >
        <CardContent className="p-4">
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="text-sm font-semibold">{item.color}</p>
              <p className="text-xs text-muted-foreground">Talla {item.size}</p>
            </div>
            <button
              onClick={() => onDelete(item.id)}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-destructive/20 hover:text-destructive text-muted-foreground"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="text-center my-2">
            <span className="text-3xl font-bold" style={{ color: stockColor }}>
              {item.stock}
            </span>
            <p className="text-xs mt-0.5" style={{ color: stockColor }}>{stockLabel}</p>
          </div>

          <div className="flex items-center gap-1.5 mt-3">
            <button
              onClick={() => onAdjust(item.id, -1)}
              disabled={item.stock === 0}
              className="flex-1 flex items-center justify-center h-7 rounded-md bg-muted hover:bg-red-500/20 hover:text-red-400 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onAdjust(item.id, 1)}
              className="flex-1 flex items-center justify-center h-7 rounded-md bg-muted hover:bg-green-500/20 hover:text-green-400 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {item.price > 0 && (
            <p className="text-xs text-muted-foreground text-center mt-2">
              ${item.price.toFixed(2)}
            </p>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}
