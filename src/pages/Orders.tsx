import { useEffect, useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, X, ShoppingCart, Trash2, Clock, AlertTriangle, Users, UserPlus, Search, GripVertical, ImagePlus, FileDown, Loader2, Pencil } from 'lucide-react'
import { useAppStore } from '@/stores/appStore'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import type { Order, InventoryItem, OrderStatus, Customer } from '@/types'
import { ORDER_STATUSES, COLORS } from '@/types'
import { cn, formatCurrency, formatDate as fmtDate } from '@/lib/utils'
import { useToast } from '@/hooks/useToast'

interface CartItem {
  productType: string
  size: string
  color: string
  quantity: number
  stock: number        // 0 = sin stock
  price: number
  inventoryId: number | null   // null si no existe en inventario aún
}

export function Orders() {
  const { activeBusiness, productTypes, sizesByType } = useAppStore()
  const { toast } = useToast()
  const [allOrders, setAllOrders] = useState<Order[]>([])
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [customerName, setCustomerName] = useState('')
  const [notes, setNotes] = useState('')
  const [cart, setCart] = useState<CartItem[]>([])
  const [selectedProduct, setSelectedProduct] = useState('')
  const [selectedSize, setSelectedSize] = useState('')
  const [selectedColor, setSelectedColor] = useState('')
  const [qty, setQty] = useState('1')
  const [sellingPrice, setSellingPrice] = useState('')
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban')
  const [customers, setCustomers] = useState<Customer[]>([])
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const customerInputRef = useRef<HTMLDivElement>(null)
  const [colorSearch, setColorSearch] = useState('')
  const [showColorDropdown, setShowColorDropdown] = useState(false)
  const colorRef = useRef<HTMLDivElement>(null)
  const [sizeSearch, setSizeSearch] = useState('')
  const [showSizeDropdown, setShowSizeDropdown] = useState(false)
  const sizeRef = useRef<HTMLDivElement>(null)
  const [referenceImages, setReferenceImages] = useState<{ path: string; name: string; ext: string; base64: string }[]>([])
  const [exportingPDF, setExportingPDF] = useState(false)
  const [editingOrder, setEditingOrder] = useState<Order | null>(null)
  const [imageDragOver, setImageDragOver] = useState(false)
  const [lightboxImg, setLightboxImg] = useState<{ src: string; name: string } | null>(null)

  useEffect(() => {
    load()
  }, [activeBusiness?.id])

  useEffect(() => {
    if (showCreateDialog && activeBusiness) {
      window.api.customers.getAll(activeBusiness.id).then(setCustomers).catch(() => {})
    }
  }, [showCreateDialog, activeBusiness?.id])

  // Close dropdowns when clicking outside
  useEffect(() => {
    function handle(e: MouseEvent) {
      if (colorRef.current && !colorRef.current.contains(e.target as Node)) {
        setShowColorDropdown(false)
      }
      if (sizeRef.current && !sizeRef.current.contains(e.target as Node)) {
        setShowSizeDropdown(false)
      }
    }
    document.addEventListener('mousedown', handle)
    return () => document.removeEventListener('mousedown', handle)
  }, [])

  async function load() {
    setLoading(true)
    try {
      const [orders, inv] = await Promise.all([
        window.api.orders.getAllBusinesses(),
        activeBusiness ? window.api.inventory.getAll(activeBusiness.id) : Promise.resolve([])
      ])
      setAllOrders(orders)
      setInventory(inv)
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  // ── ALL configured sizes for this type ───────────────────────────────────────
  const configuredSizes = (sizesByType[selectedProduct] ?? []).map((s) => s.value)
  const inventorySizes = inventory
    .filter((it) => it.product_type === selectedProduct)
    .map((it) => it.size)
  const availableSizes = [...new Set([...configuredSizes, ...inventorySizes])]

  // ── ALL colors always (catalog + any extra in inventory) ──────────────────────
  const extraColors = inventory
    .filter((it) => it.product_type === selectedProduct && it.size === selectedSize)
    .map((it) => it.color)
    .filter((c) => !COLORS.includes(c))
  const availableColors = selectedSize ? [...COLORS, ...extraColors] : []

  function getInvItem(product: string, size: string, color: string): InventoryItem | undefined {
    return inventory.find(
      (it) => it.product_type === product && it.size === size && it.color === color
    )
  }

  function getItemStock(product: string, size: string, color: string): number {
    return getInvItem(product, size, color)?.stock ?? 0
  }

  function addToCart() {
    if (!selectedProduct || !selectedSize || !selectedColor) return
    const addQty = Math.max(1, parseInt(qty) || 1)
    const invItem = getInvItem(selectedProduct, selectedSize, selectedColor)
    const finalPrice = parseFloat(sellingPrice) || 0
    const key = `${selectedProduct}|${selectedSize}|${selectedColor}`
    const existing = cart.find(
      (c) => `${c.productType}|${c.size}|${c.color}` === key
    )
    if (existing) {
      setCart((prev) =>
        prev.map((c) =>
          `${c.productType}|${c.size}|${c.color}` === key
            ? { ...c, quantity: c.quantity + addQty, price: finalPrice || c.price }
            : c
        )
      )
    } else {
      setCart((prev) => [
        ...prev,
        {
          productType: selectedProduct,
          size: selectedSize,
          color: selectedColor,
          quantity: addQty,
          stock: invItem?.stock ?? 0,
          price: finalPrice,
          inventoryId: invItem?.id ?? null
        }
      ])
    }
    setSelectedColor('')
    setQty('1')
    setSellingPrice('')
  }

  async function exportQuotePDF() {
    if (!activeBusiness || cart.length === 0) return
    setExportingPDF(true)
    try {
      await window.api.orders.exportPDF({
        businessName: activeBusiness.name,
        businessColor: activeBusiness.color,
        customerName: customerName || 'Cliente',
        notes,
        items: cart.map((c) => ({
          productType: productTypes.find((pt) => pt.value === c.productType)?.label ?? c.productType,
          size: c.size,
          color: c.color,
          quantity: c.quantity,
          unitPrice: c.price,
          noStock: c.stock === 0
        })),
        total: cartTotal,
        images: referenceImages.map((img) => ({ base64: img.base64, ext: img.ext, name: img.name }))
      })
      toast({ title: 'PDF exportado', description: 'Se abrió la carpeta de Descargas' })
    } catch (e) {
      toast({ title: 'Error al exportar', description: String(e), variant: 'destructive' })
    } finally {
      setExportingPDF(false)
    }
  }

  async function submitOrder() {
    if (!activeBusiness || cart.length === 0) return
    const noStockCount = cart.filter((c) => c.stock === 0).length
    try {
      const order = await window.api.orders.create({
        businessId: activeBusiness.id,
        customerName,
        customerId: selectedCustomerId,
        notes,
        items: cart.map((c) => ({
          inventoryId: c.inventoryId,
          productType: c.productType,
          size: c.size,
          color: c.color,
          quantity: c.quantity,
          unitPrice: c.price,
          noStock: c.stock === 0
        })),
        imageData: referenceImages.map((img) => ({ base64: img.base64, name: img.name, ext: img.ext }))
      })
      setAllOrders((prev) => [order, ...prev])
      setShowCreateDialog(false)
      resetDialog()
      if (noStockCount > 0) {
        toast({
          title: `Orden creada con ${noStockCount} artículo${noStockCount > 1 ? 's' : ''} sin stock`,
          description: 'Los artículos marcados como "Sin Stock" fueron incluidos. Revisa tu inventario.',
          variant: 'destructive'
        })
      } else {
        toast({ title: '¡Orden creada!', description: `Orden para ${customerName || 'cliente'} registrada` })
      }
      load()
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    }
  }

  function resetDialog() {
    setCart([])
    setCustomerName('')
    setNotes('')
    setSelectedProduct('')
    setSelectedSize('')
    setSelectedColor('')
    setQty('1')
    setSellingPrice('')
    setSelectedCustomerId(null)
    setShowSuggestions(false)
    setColorSearch('')
    setShowColorDropdown(false)
    setSizeSearch('')
    setShowSizeDropdown(false)
    setReferenceImages([])
    setEditingOrder(null)
    setImageDragOver(false)
  }

  async function updateStatus(orderId: number, status: OrderStatus) {
    try {
      await window.api.orders.updateStatus(orderId, status)
      setAllOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)))
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    }
  }

  async function exportOrderPDF(order: Order) {
    try {
      await window.api.orders.exportPDF({
        businessName: order.business_name,
        businessColor: order.business_color,
        customerName: order.customer_name || 'Cliente',
        notes: order.notes || '',
        items: (order.items ?? []).map((it) => ({
          productType: productTypes.find((pt) => pt.value === it.product_type)?.label ?? it.product_type,
          size: it.size,
          color: it.color,
          quantity: it.quantity,
          unitPrice: it.unit_price,
          noStock: it.no_stock === 1
        })),
        total: order.total,
        images: (order.images ?? [])
          .filter((img) => img.base64)
          .map((img) => ({ base64: img.base64, ext: img.ext, name: img.original_name }))
      })
      toast({ title: 'PDF exportado', description: 'Se abrió la carpeta de Descargas' })
    } catch (e) {
      toast({ title: 'Error al exportar', description: String(e), variant: 'destructive' })
    }
  }

  function openEdit(order: Order) {
    setCustomerName(order.customer_name || '')
    setSelectedCustomerId(order.customer_id ?? null)
    setNotes(order.notes || '')
    setCart(
      (order.items ?? []).map((it) => ({
        productType: it.product_type,
        size: it.size,
        color: it.color,
        quantity: it.quantity,
        stock: getItemStock(it.product_type, it.size, it.color),
        price: it.unit_price,
        inventoryId: it.inventory_id
      }))
    )
    setReferenceImages(
      (order.images ?? [])
        .filter((img) => img.base64)
        .map((img) => ({ path: img.file_path, name: img.original_name, ext: img.ext, base64: img.base64 }))
    )
    setEditingOrder(order)
    if (activeBusiness && customers.length === 0) {
      window.api.customers.getAll(activeBusiness.id).then(setCustomers).catch(() => {})
    }
  }

  async function submitEdit() {
    if (!activeBusiness || !editingOrder || cart.length === 0) return
    try {
      const updated = await window.api.orders.update(editingOrder.id, {
        businessId: activeBusiness.id,
        customerName,
        customerId: selectedCustomerId,
        notes,
        items: cart.map((c) => ({
          inventoryId: c.inventoryId,
          productType: c.productType,
          size: c.size,
          color: c.color,
          quantity: c.quantity,
          unitPrice: c.price,
          noStock: c.stock === 0
        })),
        imageData: referenceImages.map((img) => ({ base64: img.base64, name: img.name, ext: img.ext }))
      })
      setAllOrders((prev) => prev.map((o) => (o.id === editingOrder.id ? updated : o)))
      setEditingOrder(null)
      resetDialog()
      toast({ title: 'Orden actualizada' })
    } catch (e) {
      toast({ title: 'Error al actualizar', description: String(e), variant: 'destructive' })
    }
  }

  async function deleteOrder(orderId: number) {
    try {
      await window.api.orders.delete(orderId)
      setAllOrders((prev) => prev.filter((o) => o.id !== orderId))
      toast({ title: 'Orden eliminada' })
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    }
  }

  const cartTotal = cart.reduce((acc, c) => acc + c.price * c.quantity, 0)
  const hasNoStockItems = cart.some((c) => c.stock === 0)

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 pt-6 pb-4 border-b border-border">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Órdenes</h1>
            <p className="text-sm text-muted-foreground">Vista global de todos los negocios</p>
          </div>
          <div className="flex gap-2">
            <div className="flex rounded-lg border border-border overflow-hidden">
              {(['kanban', 'list'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    'px-3 py-1.5 text-xs font-medium transition-colors capitalize',
                    viewMode === mode
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-muted'
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
            {activeBusiness && (
              <Button onClick={() => setShowCreateDialog(true)} size="sm" className="gap-2">
                <Plus className="w-4 h-4" /> Nueva Orden
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Kanban or list */}
      <ScrollArea className="flex-1">
        {viewMode === 'kanban' ? (
          <KanbanView orders={allOrders} loading={loading} onStatusChange={updateStatus} onDelete={deleteOrder} onExportPDF={exportOrderPDF} onEdit={openEdit} />
        ) : (
          <ListView orders={allOrders} loading={loading} onStatusChange={updateStatus} onDelete={deleteOrder} onExportPDF={exportOrderPDF} onEdit={openEdit} />
        )}
      </ScrollArea>

      {/* Create / Edit order dialog */}
      <Dialog open={showCreateDialog || !!editingOrder} onOpenChange={(v) => { if (!v) { resetDialog(); setShowCreateDialog(false) } }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {editingOrder ? <Pencil className="w-5 h-5 text-primary" /> : <ShoppingCart className="w-5 h-5 text-primary" />}
              {editingOrder ? `Editar Orden #${editingOrder.id}` : 'Nueva Orden'} — {activeBusiness?.name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {/* Customer combobox */}
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Cliente</Label>
                <div className="relative" ref={customerInputRef}>
                  <div className="relative">
                    {selectedCustomerId && (
                      <Users className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-primary" />
                    )}
                    <Input
                      placeholder="Nombre del cliente"
                      value={customerName}
                      className={selectedCustomerId ? 'pl-7' : ''}
                      onChange={(e) => {
                        setCustomerName(e.target.value)
                        setSelectedCustomerId(null)
                        setShowSuggestions(true)
                      }}
                      onFocus={() => setShowSuggestions(true)}
                      onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                    />
                    {customerName && (
                      <button
                        type="button"
                        onClick={() => { setCustomerName(''); setSelectedCustomerId(null) }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Dropdown */}
                  <AnimatePresence>
                    {showSuggestions && (customerName.length > 0 || customers.length > 0) && (() => {
                      const q = customerName.toLowerCase()
                      const matches = q
                        ? customers.filter((c) => c.name.toLowerCase().includes(q))
                        : customers.slice(0, 6)
                      const exactMatch = customers.some((c) => c.name.toLowerCase() === q)
                      if (matches.length === 0 && !customerName) return null
                      return (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-lg overflow-hidden"
                        >
                          {matches.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onMouseDown={() => {
                                setCustomerName(c.name)
                                setSelectedCustomerId(c.id)
                                setShowSuggestions(false)
                              }}
                              className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-accent transition-colors text-left"
                            >
                              <div className="flex items-center gap-2">
                                <div
                                  className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
                                  style={{ background: activeBusiness?.color + '25', color: activeBusiness?.color }}
                                >
                                  {c.name[0]?.toUpperCase()}
                                </div>
                                <div>
                                  <p className="font-medium leading-none">{c.name}</p>
                                  {c.phone && <p className="text-[10px] text-muted-foreground">{c.phone}</p>}
                                </div>
                              </div>
                              <span className="text-[10px] text-muted-foreground shrink-0">
                                {c.order_count} órd.
                              </span>
                            </button>
                          ))}

                          {/* Add to DB option */}
                          {customerName.trim() && !exactMatch && activeBusiness && (
                            <button
                              type="button"
                              onMouseDown={async () => {
                                try {
                                  const created = await window.api.customers.create({
                                    businessId: activeBusiness.id,
                                    name: customerName.trim(),
                                    phone: '',
                                    notes: ''
                                  })
                                  setCustomers((prev) => [...prev, { ...created, order_count: 0, total_spent: 0 }])
                                  setSelectedCustomerId(created.id)
                                  setShowSuggestions(false)
                                  toast({ title: `"${created.name}" añadido a clientes` })
                                } catch (e) {
                                  toast({ title: 'Error', description: String(e), variant: 'destructive' })
                                }
                              }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-accent transition-colors text-primary border-t border-border"
                            >
                              <UserPlus className="w-3.5 h-3.5 shrink-0" />
                              <span>Añadir <strong>"{customerName.trim()}"</strong> a clientes</span>
                            </button>
                          )}
                        </motion.div>
                      )
                    })()}
                  </AnimatePresence>
                </div>
                {selectedCustomerId && (
                  <p className="text-[10px] text-primary flex items-center gap-1">
                    <Users className="w-3 h-3" /> Cliente registrado
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Notas</Label>
                <Input
                  placeholder="Notas adicionales"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            {/* Add item to cart */}
            <div className="p-4 rounded-xl bg-muted/40 border border-border space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Agregar artículo
              </p>
              <div className="grid grid-cols-2 gap-3">
                {/* Product type */}
                <div className="space-y-1.5">
                  <Label className="text-xs">Prenda</Label>
                  <Select
                    value={selectedProduct}
                    onValueChange={(v) => {
                      setSelectedProduct(v)
                      setSelectedSize('')
                      setSelectedColor('')
                      setSizeSearch('')
                      setShowSizeDropdown(false)
                      setColorSearch('')
                      setShowColorDropdown(false)
                    }}
                  >
                    <SelectTrigger className="h-8 text-sm">
                      <SelectValue placeholder="Tipo de prenda" />
                    </SelectTrigger>
                    <SelectContent>
                      {productTypes.map((pt) => (
                        <SelectItem key={pt.value} value={pt.value}>
                          {pt.emoji} {pt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Size — searchable dropdown */}
                <div className="space-y-1.5" ref={sizeRef}>
                  <Label className="text-xs">Talla</Label>
                  <div className="relative">
                    {/* Trigger */}
                    <button
                      type="button"
                      disabled={!selectedProduct}
                      onClick={() => { if (selectedProduct) setShowSizeDropdown((v) => !v) }}
                      className={cn(
                        'w-full h-8 px-3 text-sm flex items-center justify-between rounded-md border transition-colors',
                        'bg-background border-input hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed',
                        showSizeDropdown && 'border-primary ring-1 ring-primary'
                      )}
                    >
                      <span className={selectedSize ? 'text-foreground' : 'text-muted-foreground'}>
                        {selectedSize || 'Talla'}
                      </span>
                      <svg className="w-3.5 h-3.5 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {/* Dropdown */}
                    <AnimatePresence>
                      {showSizeDropdown && selectedProduct && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-lg overflow-hidden"
                          style={{ minWidth: '140px' }}
                        >
                          {/* Search input */}
                          <div className="p-2 border-b border-border">
                            <div className="relative">
                              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                              <input
                                autoFocus
                                placeholder="Buscar talla..."
                                value={sizeSearch}
                                onChange={(e) => setSizeSearch(e.target.value)}
                                className="w-full pl-7 pr-2 py-1 text-xs bg-muted rounded-md outline-none placeholder:text-muted-foreground"
                              />
                            </div>
                          </div>

                          {/* Size list */}
                          <div className="max-h-48 overflow-y-auto">
                            {availableSizes
                              .filter((s) => !sizeSearch || s.toLowerCase().includes(sizeSearch.toLowerCase()))
                              .map((s) => {
                                const isSelected = selectedSize === s
                                return (
                                  <button
                                    key={s}
                                    type="button"
                                    onMouseDown={() => {
                                      setSelectedSize(s)
                                      setSelectedColor('')
                                      setColorSearch('')
                                      setShowColorDropdown(false)
                                      setShowSizeDropdown(false)
                                      setSizeSearch('')
                                    }}
                                    className={cn(
                                      'w-full flex items-center px-3 py-1.5 text-sm transition-colors text-left',
                                      isSelected ? 'bg-primary/15 text-primary' : 'hover:bg-accent'
                                    )}
                                  >
                                    {s}
                                  </button>
                                )
                              })}
                            {availableSizes.filter((s) => !sizeSearch || s.toLowerCase().includes(sizeSearch.toLowerCase())).length === 0 && (
                              <p className="text-xs text-muted-foreground text-center py-3">Sin resultados</p>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Color — searchable dropdown */}
                <div className="space-y-1.5" ref={colorRef}>
                  <Label className="text-xs">Color</Label>
                  <div className="relative">
                    {/* Trigger */}
                    <button
                      type="button"
                      disabled={!selectedSize}
                      onClick={() => { if (selectedSize) setShowColorDropdown((v) => !v) }}
                      className={cn(
                        'w-full h-8 px-3 text-sm flex items-center justify-between rounded-md border transition-colors',
                        'bg-background border-input hover:bg-accent disabled:opacity-50 disabled:cursor-not-allowed',
                        showColorDropdown && 'border-primary ring-1 ring-primary'
                      )}
                    >
                      <span className={selectedColor ? 'text-foreground' : 'text-muted-foreground'}>
                        {selectedColor || 'Color'}
                      </span>
                      <svg className="w-3.5 h-3.5 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {/* Dropdown */}
                    <AnimatePresence>
                      {showColorDropdown && selectedSize && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-lg overflow-hidden"
                          style={{ minWidth: '180px' }}
                        >
                          {/* Search input */}
                          <div className="p-2 border-b border-border">
                            <div className="relative">
                              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                              <input
                                autoFocus
                                placeholder="Buscar color..."
                                value={colorSearch}
                                onChange={(e) => setColorSearch(e.target.value)}
                                className="w-full pl-7 pr-2 py-1 text-xs bg-muted rounded-md outline-none placeholder:text-muted-foreground"
                              />
                            </div>
                          </div>

                          {/* Color list */}
                          <div className="max-h-48 overflow-y-auto">
                            {availableColors
                              .filter((c) => !colorSearch || c.toLowerCase().includes(colorSearch.toLowerCase()))
                              .map((c) => {
                                const stock = getItemStock(selectedProduct, selectedSize, c)
                                const isSelected = selectedColor === c
                                return (
                                  <button
                                    key={c}
                                    type="button"
                                    onMouseDown={() => {
                                      setSelectedColor(c)
                                      setShowColorDropdown(false)
                                      setColorSearch('')
                                      // Pre-fill selling price with inventory price if not set
                                      const inv = getInvItem(selectedProduct, selectedSize, c)
                                      if (inv?.price && inv.price > 0) setSellingPrice(String(inv.price))
                                    }}
                                    className={cn(
                                      'w-full flex items-center justify-between px-3 py-1.5 text-sm transition-colors text-left',
                                      isSelected ? 'bg-primary/15 text-primary' : 'hover:bg-accent'
                                    )}
                                  >
                                    <span>{c}</span>
                                    {stock === 0 ? (
                                      <span className="text-[10px] font-semibold text-amber-400 bg-amber-500/15 px-1.5 py-0.5 rounded shrink-0">
                                        Sin Stock
                                      </span>
                                    ) : (
                                      <span className="text-[10px] text-muted-foreground shrink-0">{stock} disp.</span>
                                    )}
                                  </button>
                                )
                              })}
                            {availableColors.filter((c) => !colorSearch || c.toLowerCase().includes(colorSearch.toLowerCase())).length === 0 && (
                              <p className="text-xs text-muted-foreground text-center py-3">Sin resultados</p>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Quantity + price + add button */}
                <div className="col-span-2 grid grid-cols-3 gap-2 items-end">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Cantidad</Label>
                    <Input
                      type="number"
                      min="1"
                      value={qty}
                      onChange={(e) => setQty(e.target.value)}
                      className="h-8"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs flex items-center gap-1">
                      Precio de venta
                      {selectedColor && (() => {
                        const cost = getInvItem(selectedProduct, selectedSize, selectedColor)?.price ?? 0
                        return cost > 0 ? (
                          <span className="text-muted-foreground font-normal normal-case">
                            (costo: {formatCurrency(cost)})
                          </span>
                        ) : null
                      })()}
                    </Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={sellingPrice}
                      onChange={(e) => setSellingPrice(e.target.value)}
                      className="h-8"
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 gap-1.5"
                    disabled={!selectedColor}
                    onClick={addToCart}
                  >
                    <Plus className="w-3.5 h-3.5" /> Agregar
                  </Button>
                </div>
              </div>

              {/* Selected item preview — show sin stock warning immediately */}
              {selectedColor && (
                <AnimatePresence>
                  {getItemStock(selectedProduct, selectedSize, selectedColor) === 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/25"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <p className="text-xs text-amber-300">
                        Este artículo no tiene stock disponible. La orden se registrará igualmente.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              )}
            </div>

            {/* Cart */}
            {cart.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Carrito ({cart.length} artículo{cart.length !== 1 ? 's' : ''})
                </p>
                {cart.map((c, i) => {
                  const isOutOfStock = c.stock === 0
                  const ptConfig = productTypes.find((pt) => pt.value === c.productType)
                  return (
                    <div
                      key={i}
                      className={cn(
                        'flex items-center justify-between p-3 rounded-lg border',
                        isOutOfStock
                          ? 'bg-amber-500/5 border-amber-500/25'
                          : 'bg-muted/40 border-border'
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{ptConfig?.emoji ?? '📦'}</span>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium">
                              {c.color} · {c.size}
                            </p>
                            {isOutOfStock && (
                              <span className="text-[10px] font-semibold text-amber-400 bg-amber-500/15 px-1.5 py-0.5 rounded">
                                Sin Stock
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            x{c.quantity}
                            {c.price > 0 && ` · ${formatCurrency(c.price * c.quantity)}`}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center border border-border rounded-md overflow-hidden">
                          <button
                            onClick={() =>
                              setCart((prev) =>
                                prev.map((x, xi) =>
                                  xi === i ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x
                                )
                              )
                            }
                            className="px-2 py-1 text-xs hover:bg-muted transition-colors"
                          >
                            −
                          </button>
                          <span className="px-2 text-xs font-medium">{c.quantity}</span>
                          <button
                            onClick={() =>
                              setCart((prev) =>
                                prev.map((x, xi) =>
                                  xi === i ? { ...x, quantity: x.quantity + 1 } : x
                                )
                              )
                            }
                            className="px-2 py-1 text-xs hover:bg-muted transition-colors"
                          >
                            +
                          </button>
                        </div>
                        <button
                          onClick={() => setCart((prev) => prev.filter((_, idx) => idx !== i))}
                          className="text-muted-foreground hover:text-destructive transition-colors p-1"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )
                })}

                {/* Total */}
                <div className="flex items-center justify-between p-3 rounded-lg bg-primary/10 border border-primary/20">
                  <span className="text-sm font-semibold">Total</span>
                  <span className="text-sm font-bold text-primary">{formatCurrency(cartTotal)}</span>
                </div>

                {/* Global no-stock warning */}
                {hasNoStockItems && (
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/25">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-300">
                      Algunos artículos marcados como <strong>Sin Stock</strong> serán incluidos en la orden.
                      Revisa tu inventario después de confirmar.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

            {/* Reference images — supports click picker + drag & drop */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Imágenes de referencia
                  {referenceImages.length > 0 && (
                    <span className="ml-2 text-primary normal-case font-normal">({referenceImages.length})</span>
                  )}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs gap-1.5"
                  onClick={async () => {
                    try {
                      const imgs = await window.api.orders.selectImages()
                      if (imgs.length > 0) setReferenceImages((prev) => [...prev, ...imgs])
                    } catch (e) {
                      toast({ title: 'Error', description: String(e), variant: 'destructive' })
                    }
                  }}
                >
                  <ImagePlus className="w-3.5 h-3.5" /> Añadir imagen
                </Button>
              </div>

              {/* Drop zone */}
              <div
                onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setImageDragOver(true) }}
                onDragEnter={(e) => { e.preventDefault(); setImageDragOver(true) }}
                onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setImageDragOver(false) }}
                onDrop={(e) => {
                  e.preventDefault()
                  setImageDragOver(false)
                  const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'))
                  files.forEach((file) => {
                    const reader = new FileReader()
                    reader.onload = (ev) => {
                      const dataUrl = ev.target?.result as string
                      const base64 = dataUrl.split(',')[1]
                      const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
                      setReferenceImages((prev) => [
                        ...prev,
                        { path: (file as File & { path?: string }).path ?? '', name: file.name, ext, base64 }
                      ])
                    }
                    reader.readAsDataURL(file)
                  })
                }}
                className={cn(
                  'min-h-[60px] rounded-lg border-2 border-dashed transition-all',
                  imageDragOver
                    ? 'border-primary bg-primary/5 scale-[1.01]'
                    : referenceImages.length === 0
                      ? 'border-border/50'
                      : 'border-transparent'
                )}
              >
                {referenceImages.length === 0 ? (
                  <div className="flex items-center justify-center h-[60px] gap-2 text-muted-foreground">
                    <ImagePlus className="w-4 h-4" />
                    <span className="text-xs">Arrastra imágenes aquí</span>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2 p-1">
                    {referenceImages.map((img, i) => {
                      const src = `data:image/${img.ext};base64,${img.base64}`
                      return (
                        <div key={i} className="relative group">
                          <img
                            src={src}
                            alt={img.name}
                            onClick={() => setLightboxImg({ src, name: img.name })}
                            className="w-16 h-16 object-cover rounded-lg border border-border cursor-zoom-in hover:brightness-90 transition-all"
                          />
                          <button
                            type="button"
                            onClick={() => setReferenceImages((prev) => prev.filter((_, idx) => idx !== i))}
                            className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-destructive text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X className="w-3 h-3" />
                          </button>
                          <p className="text-[9px] text-muted-foreground text-center mt-1 w-16 truncate">{img.name}</p>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

          {/* Footer actions */}
          <div className="flex flex-col gap-2 pt-2">
            {/* Export PDF — full width, prominent */}
            <Button
              size="lg"
              variant="outline"
              onClick={exportQuotePDF}
              disabled={cart.length === 0 || exportingPDF}
              className="w-full gap-2 border-primary/40 text-primary hover:bg-primary/10 hover:border-primary font-semibold"
            >
              {exportingPDF
                ? <><Loader2 className="w-5 h-5 animate-spin" /> Generando PDF...</>
                : <><FileDown className="w-5 h-5" /> Exportar Cotización PDF</>
              }
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => { resetDialog(); setShowCreateDialog(false) }}>
                Cancelar
              </Button>
              <Button
                size="lg"
                onClick={editingOrder ? submitEdit : submitOrder}
                disabled={cart.length === 0}
                className="flex-1 gap-2"
              >
                {editingOrder
                  ? <><Pencil className="w-4 h-4" /> Guardar Cambios</>
                  : <><ShoppingCart className="w-4 h-4" /> Confirmar Orden</>
                }
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Lightbox */}
      <AnimatePresence>
        {lightboxImg && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxImg(null)}
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm cursor-zoom-out"
          >
            <motion.div
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.85, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 300, damping: 25 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-[90vw] max-h-[90vh] flex flex-col items-center gap-2"
            >
              <img
                src={lightboxImg.src}
                alt={lightboxImg.name}
                className="max-w-full max-h-[82vh] object-contain rounded-xl shadow-2xl border border-white/10"
              />
              <p className="text-xs text-white/60">{lightboxImg.name}</p>
              <button
                onClick={() => setLightboxImg(null)}
                className="absolute -top-3 -right-3 w-7 h-7 bg-white/10 hover:bg-white/20 text-white rounded-full flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ── Kanban ────────────────────────────────────────────────────────────────────

function KanbanView({
  orders, loading, onStatusChange, onDelete, onExportPDF, onEdit
}: {
  orders: Order[]
  loading: boolean
  onStatusChange: (id: number, status: OrderStatus) => void
  onDelete: (id: number) => void
  onExportPDF: (order: Order) => void
  onEdit: (order: Order) => void
}) {
  const [draggingId, setDraggingId] = useState<number | null>(null)
  const [dragOverStatus, setDragOverStatus] = useState<string | null>(null)

  const draggingOrder = orders.find((o) => o.id === draggingId)

  function handleDrop(e: React.DragEvent, targetStatus: string) {
    e.preventDefault()
    const id = parseInt(e.dataTransfer.getData('orderId'))
    if (id && draggingOrder?.status !== targetStatus) {
      onStatusChange(id, targetStatus as OrderStatus)
    }
    setDragOverStatus(null)
    setDraggingId(null)
  }

  function handleDragLeave(e: React.DragEvent) {
    // Only clear when truly leaving the column (not entering a child element)
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setDragOverStatus(null)
    }
  }

  return (
    <div className="p-6 flex gap-4 min-h-full">
      {ORDER_STATUSES.map((status) => {
        const cols = orders.filter((o) => o.status === status.value)
        const isOver = dragOverStatus === status.value && draggingOrder?.status !== status.value

        return (
          <div
            key={status.value}
            className="flex-1 min-w-[220px] max-w-xs transition-all"
            onDragOver={(e) => { e.preventDefault(); setDragOverStatus(status.value) }}
            onDragEnter={(e) => { e.preventDefault(); setDragOverStatus(status.value) }}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, status.value)}
          >
            {/* Column header */}
            <div
              className="flex items-center gap-2 mb-3 pb-2 transition-colors"
              style={{ borderBottom: `2px solid ${isOver ? status.color : status.color + '30'}` }}
            >
              <div className="w-2.5 h-2.5 rounded-full" style={{ background: status.color }} />
              <span className="text-sm font-semibold" style={{ color: status.color }}>
                {status.label}
              </span>
              <span className="ml-auto text-xs text-muted-foreground bg-muted rounded-full px-2 py-0.5">
                {cols.length}
              </span>
            </div>

            {/* Drop zone */}
            <div
              className={cn(
                'min-h-24 rounded-xl transition-all space-y-2',
                isOver && 'ring-2 ring-offset-2 ring-offset-background p-2'
              )}
              style={isOver ? { ringColor: status.color, boxShadow: `0 0 0 2px ${status.color}` } : {}}
            >
              {loading ? (
                [...Array(2)].map((_, i) => (
                  <div key={i} className="h-24 bg-muted rounded-xl animate-pulse" />
                ))
              ) : cols.length === 0 && !isOver ? (
                <div className="h-24 flex items-center justify-center rounded-xl border-2 border-dashed border-border/50">
                  <p className="text-xs text-muted-foreground">Vacío</p>
                </div>
              ) : (
                <AnimatePresence>
                  {/* Drop indicator at the top when hovering an empty column */}
                  {isOver && cols.length === 0 && (
                    <motion.div
                      initial={{ opacity: 0, scaleX: 0 }}
                      animate={{ opacity: 1, scaleX: 1 }}
                      className="h-1 rounded-full mx-2"
                      style={{ background: status.color }}
                    />
                  )}
                  {cols.map((order) => (
                    <OrderKanbanCard
                      key={order.id}
                      order={order}
                      isDragging={draggingId === order.id}
                      onStatusChange={onStatusChange}
                      onDelete={onDelete}
                      onExportPDF={onExportPDF}
                      onEdit={onEdit}
                      onDragStart={(id) => setDraggingId(id)}
                      onDragEnd={() => { setDraggingId(null); setDragOverStatus(null) }}
                    />
                  ))}
                </AnimatePresence>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function OrderKanbanCard({
  order, onStatusChange, onDelete, onExportPDF, onEdit, onDragStart, onDragEnd, isDragging
}: {
  order: Order
  onStatusChange: (id: number, status: OrderStatus) => void
  onDelete: (id: number) => void
  onExportPDF: (order: Order) => void
  onEdit: (order: Order) => void
  onDragStart: (id: number) => void
  onDragEnd: () => void
  isDragging: boolean
}) {
  const statusCfg = ORDER_STATUSES.find((s) => s.value === order.status)
  const noStockItems = order.items?.filter((it) => it.no_stock === 1) ?? []

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: isDragging ? 0.4 : 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      layout
    >
      {/* Native HTML5 drag wrapper — avoids framer-motion event conflicts */}
      <div
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('orderId', String(order.id))
          e.dataTransfer.effectAllowed = 'move'
          onDragStart(order.id)
        }}
        onDragEnd={onDragEnd}
        className="cursor-grab active:cursor-grabbing"
      >
      <Card className={cn('border-border/80 group transition-shadow', isDragging && 'shadow-lg')}>
        <CardContent className="p-3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <GripVertical className="w-3 h-3 text-muted-foreground/40 shrink-0" />
              <div className="w-2 h-2 rounded-full" style={{ background: order.business_color }} />
              <span className="text-[10px] text-muted-foreground font-medium">
                {order.business_name}
              </span>
            </div>
            <button
              onClick={() => onDelete(order.id)}
              className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive p-0.5 transition-all"
              title="Eliminar"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>

          <div>
            <p className="text-sm font-semibold leading-none">
              {order.customer_name || 'Sin nombre'}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {order.items?.length ?? 0} artículo(s) · {formatCurrency(order.total)}
            </p>
          </div>

          {/* No-stock items list */}
          {noStockItems.length > 0 && (
            <div className="space-y-1">
              {noStockItems.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center gap-1.5 px-2 py-1 rounded bg-amber-500/10 border border-amber-500/20"
                >
                  <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                  <span className="text-[10px] text-amber-300 font-medium truncate">
                    {it.color} · {it.size} — Producto Sin Stock
                  </span>
                </div>
              ))}
            </div>
          )}

          {order.notes && (
            <p className="text-xs text-muted-foreground italic truncate">{order.notes}</p>
          )}

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <Clock className="w-3 h-3" />
              {fmtDate(order.created_at)}
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onEdit(order)}
                className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground bg-muted/50 hover:bg-muted border border-border hover:border-border/80 px-2 py-1 rounded-md transition-all"
              >
                <Pencil className="w-3 h-3" />
                Editar
              </button>
              <button
                onClick={() => onExportPDF(order)}
                className="flex items-center gap-1 text-[11px] font-medium text-primary/70 hover:text-primary bg-primary/5 hover:bg-primary/15 border border-primary/20 hover:border-primary/40 px-2 py-1 rounded-md transition-all"
              >
                <FileDown className="w-3.5 h-3.5" />
                PDF
              </button>
            </div>
          </div>

          <Select
            value={order.status}
            onValueChange={(v) => onStatusChange(order.id, v as OrderStatus)}
          >
            <SelectTrigger
              className="h-6 text-[11px] border-none px-2"
              style={{ background: statusCfg?.color + '18', color: statusCfg?.color }}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ORDER_STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value} className="text-xs">
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>
      </div>
    </motion.div>
  )
}

// ── List view ────────────────────────────────────────────────────────────────

function ListView({
  orders, loading, onStatusChange, onDelete, onExportPDF, onEdit
}: {
  orders: Order[]
  loading: boolean
  onStatusChange: (id: number, status: OrderStatus) => void
  onDelete: (id: number) => void
  onExportPDF: (order: Order) => void
  onEdit: (order: Order) => void
}) {
  return (
    <div className="p-6 space-y-2">
      {loading ? (
        [...Array(5)].map((_, i) => <div key={i} className="h-16 bg-muted rounded-xl animate-pulse" />)
      ) : orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16">
          <ShoppingCart className="w-12 h-12 text-muted-foreground mb-3" />
          <p className="text-muted-foreground">Sin órdenes</p>
        </div>
      ) : (
        orders.map((order) => {
          const statusCfg = ORDER_STATUSES.find((s) => s.value === order.status)
          const noStockItems = order.items?.filter((it) => it.no_stock === 1) ?? []
          return (
            <Card key={order.id} className="border-border/80 group">
              <CardContent className="p-4 flex items-start gap-4">
                <div
                  className="w-1 self-stretch rounded-full shrink-0 mt-0.5"
                  style={{ background: statusCfg?.color }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold">{order.customer_name || 'Sin nombre'}</p>
                    <div className="w-2 h-2 rounded-full" style={{ background: order.business_color }} />
                    <span className="text-xs text-muted-foreground">{order.business_name}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {order.items?.length ?? 0} artículo(s) · {fmtDate(order.created_at)}
                  </p>
                  {noStockItems.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {noStockItems.map((it) => (
                        <span
                          key={it.id}
                          className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-300 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded"
                        >
                          <AlertTriangle className="w-2.5 h-2.5" />
                          {it.color} · {it.size} — Producto Sin Stock
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <span className="font-semibold text-sm shrink-0">{formatCurrency(order.total)}</span>
                <Select
                  value={order.status}
                  onValueChange={(v) => onStatusChange(order.id, v as OrderStatus)}
                >
                  <SelectTrigger className="w-32 h-7 text-xs shrink-0">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ORDER_STATUSES.map((s) => (
                      <SelectItem key={s.value} value={s.value} className="text-xs">
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <button
                  onClick={() => onEdit(order)}
                  className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground p-1 transition-all shrink-0"
                  title="Editar orden"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onExportPDF(order)}
                  className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-primary p-1 transition-all shrink-0"
                  title="Exportar PDF"
                >
                  <FileDown className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onDelete(order.id)}
                  className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive p-1 transition-all shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </CardContent>
            </Card>
          )
        })
      )}
    </div>
  )
}
