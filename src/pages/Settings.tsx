import { useState } from 'react'
import { motion, AnimatePresence, Reorder } from 'framer-motion'
import {
  Settings as SettingsIcon, Plus, Trash2, Pencil, Check, X,
  GripVertical, Package, Ruler, AlertTriangle, FolderOpen, Download, Upload, Database
} from 'lucide-react'
import { useAppStore } from '@/stores/appStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import type { ProductTypeConfig, SizeConfig } from '@/types'
import { useToast } from '@/hooks/useToast'

const EMOJI_SUGGESTIONS = ['👕', '🧢', '🧥', '👖', '👗', '👔', '🧣', '🧤', '🧦', '👟', '👠', '👜', '🎒', '🧳']

export function Settings() {
  const { productTypes, setProductTypes, sizesByType, setSizesByType, activeBusiness } = useAppStore()
  const { toast } = useToast()
  const [dataPath, setDataPath] = useState('')
  const [backingUp, setBackingUp] = useState(false)
  const [restoring, setRestoring] = useState(false)
  // Sizes per type UI state
  const [activeSizeType, setActiveSizeType] = useState('')
  const [newSize, setNewSize] = useState('')
  const [savingSize, setSavingSize] = useState(false)

  useState(() => {
    window.api.app.getDataPath().then(setDataPath).catch(() => {})
  })

  // Keep local sizes state in sync (loaded from store)
  const currentSizes = sizesByType[activeSizeType] ?? []

  async function createSize() {
    if (!newSize.trim() || !activeSizeType) return
    setSavingSize(true)
    try {
      const created = await window.api.settings.createSizeForType(activeSizeType, newSize.trim())
      setSizesByType({
        ...sizesByType,
        [activeSizeType]: [...currentSizes, created]
      })
      setNewSize('')
      toast({ title: `Talla "${created.value}" añadida` })
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    } finally { setSavingSize(false) }
  }

  async function deleteSize(id: number) {
    try {
      await window.api.settings.deleteSizeForType(id)
      setSizesByType({
        ...sizesByType,
        [activeSizeType]: currentSizes.filter((s) => s.id !== id)
      })
      toast({ title: 'Talla eliminada' })
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    }
  }

  async function reorderSizes(newOrder: typeof currentSizes) {
    setSizesByType({ ...sizesByType, [activeSizeType]: newOrder })
    try {
      await window.api.settings.reorderSizesForType(newOrder.map((s) => s.id))
    } catch (_) {}
  }

  // ── Product Types state ──────────────────────────────────────────────────────
  const [newPtLabel, setNewPtLabel] = useState('')
  const [newPtValue, setNewPtValue] = useState('')
  const [newPtEmoji, setNewPtEmoji] = useState('👕')
  const [editingPt, setEditingPt] = useState<number | null>(null)
  const [editPtLabel, setEditPtLabel] = useState('')
  const [editPtEmoji, setEditPtEmoji] = useState('')
  const [savingPt, setSavingPt] = useState(false)

  // ── Backup / Restore ─────────────────────────────────────────────────────────
  async function handleBackup() {
    setBackingUp(true)
    try {
      const result = await window.api.app.backupDb(activeBusiness?.name)
      if (result.success) toast({ title: '¡Backup guardado!', description: result.path })
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    } finally { setBackingUp(false) }
  }

  async function handleRestore() {
    setRestoring(true)
    try {
      const result = await window.api.app.restoreDb()
      if (result.success) toast({ title: 'Restaurando...', description: 'La app se reiniciará' })
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    } finally { setRestoring(false) }
  }

  // ── Product type handlers ────────────────────────────────────────────────────
  async function createProductType() {
    if (!newPtLabel.trim()) return
    setSavingPt(true)
    try {
      const created = await window.api.settings.createProductType({
        value: newPtValue.trim() || newPtLabel.trim().toLowerCase().replace(/\s+/g, '_'),
        label: newPtLabel.trim(),
        emoji: newPtEmoji
      })
      setProductTypes([...productTypes, created])
      // Seed default sizes for new type (the backend already created them, just refresh)
      const fresh = await window.api.settings.getAllSizesByType()
      setSizesByType(fresh)
      setNewPtLabel('')
      setNewPtValue('')
      setNewPtEmoji('👕')
      toast({ title: 'Tipo creado', description: `${created.emoji} ${created.label}` })
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    } finally {
      setSavingPt(false)
    }
  }

  async function saveEditPt(id: number) {
    try {
      const updated = await window.api.settings.updateProductType(id, {
        label: editPtLabel,
        emoji: editPtEmoji
      })
      setProductTypes(productTypes.map((pt) => (pt.id === id ? updated : pt)))
      setEditingPt(null)
      toast({ title: 'Actualizado' })
    } catch (e) {
      toast({ title: 'Error', description: String(e), variant: 'destructive' })
    }
  }

  async function deleteProductType(id: number) {
    try {
      const pt = productTypes.find((p) => p.id === id)
      await window.api.settings.deleteProductType(id)
      setProductTypes(productTypes.filter((p) => p.id !== id))
      if (pt) {
        const updated = { ...sizesByType }
        delete updated[pt.value]
        setSizesByType(updated)
      }
      toast({ title: 'Tipo eliminado' })
    } catch (e) {
      toast({ title: 'No se puede eliminar', description: String(e).replace('Error: ', ''), variant: 'destructive' })
    }
  }

  async function reorderProductTypes(newOrder: ProductTypeConfig[]) {
    setProductTypes(newOrder)
    try {
      await window.api.settings.reorderProductTypes(newOrder.map((pt) => pt.id))
    } catch (e) {
      console.error('Reorder error:', e)
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="px-6 pt-6 pb-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary/15 flex items-center justify-center">
            <SettingsIcon className="w-4.5 h-4.5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold">Configuración</h1>
            <p className="text-sm text-muted-foreground">Personaliza tallas, tipos de prenda y productos</p>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-6">
          <Tabs defaultValue="types">
            <TabsList className="mb-6">
              <TabsTrigger value="types" className="gap-2 text-sm">
                <Package className="w-4 h-4" /> Tipos de Prenda
              </TabsTrigger>
              <TabsTrigger value="sizes" className="gap-2 text-sm">
                <Ruler className="w-4 h-4" /> Tallas
              </TabsTrigger>
              <TabsTrigger value="data" className="gap-2 text-sm">
                <Database className="w-4 h-4" /> Datos
              </TabsTrigger>
            </TabsList>

            {/* ── PRODUCT TYPES TAB ─────────────────────────────────────── */}
            <TabsContent value="types" className="space-y-4">
              {/* Add new */}
              <Card className="border-border/80">
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Plus className="w-4 h-4 text-primary" /> Nuevo Tipo de Prenda / Producto
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Emoji picker */}
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground uppercase tracking-wider">Emoji</Label>
                    <div className="flex flex-wrap gap-2">
                      {EMOJI_SUGGESTIONS.map((e) => (
                        <button
                          key={e}
                          type="button"
                          onClick={() => setNewPtEmoji(e)}
                          className={`w-9 h-9 rounded-lg text-lg flex items-center justify-center transition-all ${
                            newPtEmoji === e
                              ? 'bg-primary/20 ring-2 ring-primary scale-110'
                              : 'bg-muted hover:bg-accent'
                          }`}
                        >
                          {e}
                        </button>
                      ))}
                      <Input
                        value={newPtEmoji.length > 2 ? '' : newPtEmoji}
                        placeholder="✏️"
                        className="w-16 h-9 text-center text-lg"
                        onChange={(e) => setNewPtEmoji(e.target.value)}
                        maxLength={4}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                        Nombre visible *
                      </Label>
                      <Input
                        placeholder="Ej: Pantalones"
                        value={newPtLabel}
                        onChange={(e) => setNewPtLabel(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && createProductType()}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground uppercase tracking-wider">
                        Identificador interno
                      </Label>
                      <Input
                        placeholder="pantalon (auto)"
                        value={newPtValue}
                        onChange={(e) => setNewPtValue(e.target.value.toLowerCase().replace(/\s+/g, '_'))}
                      />
                    </div>
                  </div>

                  {/* Preview */}
                  {newPtLabel && (
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 border border-border">
                      <span className="text-2xl">{newPtEmoji}</span>
                      <div>
                        <p className="text-sm font-medium">{newPtLabel}</p>
                        <p className="text-xs text-muted-foreground">
                          ID: {newPtValue || newPtLabel.toLowerCase().replace(/\s+/g, '_')}
                        </p>
                      </div>
                    </div>
                  )}

                  <Button
                    onClick={createProductType}
                    disabled={savingPt || !newPtLabel.trim()}
                    className="gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    {savingPt ? 'Creando...' : 'Crear Tipo'}
                  </Button>
                </CardContent>
              </Card>

              {/* Existing types - reorderable */}
              <Card className="border-border/80">
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <GripVertical className="w-4 h-4 text-muted-foreground" />
                    Tipos Actuales
                    <span className="ml-auto text-xs text-muted-foreground font-normal">
                      Arrastra para reordenar
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {productTypes.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4 text-center">
                      Sin tipos configurados
                    </p>
                  ) : (
                    <Reorder.Group
                      axis="y"
                      values={productTypes}
                      onReorder={reorderProductTypes}
                      className="space-y-2"
                    >
                      <AnimatePresence>
                        {productTypes.map((pt) => (
                          <Reorder.Item key={pt.id} value={pt} className="list-none">
                            <motion.div
                              layout
                              initial={{ opacity: 0, x: -8 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: -8 }}
                              className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 border border-border group cursor-grab active:cursor-grabbing"
                            >
                              <GripVertical className="w-4 h-4 text-muted-foreground shrink-0" />

                              {editingPt === pt.id ? (
                                // Edit mode
                                <div className="flex items-center gap-2 flex-1">
                                  <Input
                                    value={editPtEmoji}
                                    onChange={(e) => setEditPtEmoji(e.target.value)}
                                    className="w-14 h-7 text-center text-lg"
                                    maxLength={4}
                                  />
                                  <Input
                                    value={editPtLabel}
                                    onChange={(e) => setEditPtLabel(e.target.value)}
                                    className="flex-1 h-7 text-sm"
                                    autoFocus
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') saveEditPt(pt.id)
                                      if (e.key === 'Escape') setEditingPt(null)
                                    }}
                                  />
                                  <button onClick={() => saveEditPt(pt.id)} className="text-green-400 hover:text-green-300 p-1">
                                    <Check className="w-4 h-4" />
                                  </button>
                                  <button onClick={() => setEditingPt(null)} className="text-muted-foreground hover:text-foreground p-1">
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              ) : (
                                // View mode
                                <>
                                  <span className="text-xl">{pt.emoji}</span>
                                  <div className="flex-1">
                                    <p className="text-sm font-medium">{pt.label}</p>
                                    <p className="text-xs text-muted-foreground">ID: {pt.value}</p>
                                  </div>
                                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button
                                      onClick={() => {
                                        setEditingPt(pt.id)
                                        setEditPtLabel(pt.label)
                                        setEditPtEmoji(pt.emoji)
                                      }}
                                      className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => deleteProductType(pt.id)}
                                      className="p-1.5 rounded-lg hover:bg-destructive/20 text-muted-foreground hover:text-destructive"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </>
                              )}
                            </motion.div>
                          </Reorder.Item>
                        ))}
                      </AnimatePresence>
                    </Reorder.Group>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── SIZES TAB ─────────────────────────────────────────────── */}
            <TabsContent value="sizes" className="space-y-4">
              {productTypes.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Primero crea tipos de prenda en la pestaña anterior.
                </p>
              ) : (
                <>
                  {/* Type selector */}
                  <Card className="border-border/80">
                    <CardContent className="pt-4">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider mb-3 font-medium">
                        Selecciona el tipo de prenda
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {productTypes.map((pt) => (
                          <button
                            key={pt.value}
                            onClick={() => { setActiveSizeType(pt.value); setNewSize('') }}
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all ${
                              activeSizeType === pt.value
                                ? 'border-primary bg-primary/10 text-primary'
                                : 'border-border bg-muted/30 text-muted-foreground hover:border-border/80'
                            }`}
                          >
                            <span>{pt.emoji}</span> {pt.label}
                            <span className="text-[10px] bg-muted rounded-full px-1.5">
                              {(sizesByType[pt.value] ?? []).length}
                            </span>
                          </button>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  {activeSizeType ? (
                    <>
                      {/* Add new size */}
                      <Card className="border-border/80">
                        <CardHeader>
                          <CardTitle className="text-sm flex items-center gap-2">
                            <Plus className="w-4 h-4 text-primary" />
                            Nueva talla para {productTypes.find(p => p.value === activeSizeType)?.emoji}{' '}
                            {productTypes.find(p => p.value === activeSizeType)?.label}
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="flex gap-2">
                            <Input
                              placeholder="Ej: XS, S, M, Única, 32, Ajustable..."
                              value={newSize}
                              onChange={(e) => setNewSize(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && createSize()}
                              className="flex-1"
                              autoFocus
                            />
                            <Button onClick={createSize} disabled={savingSize || !newSize.trim()} className="gap-2 shrink-0">
                              <Plus className="w-4 h-4" />{savingSize ? '...' : 'Agregar'}
                            </Button>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Sizes list */}
                      <Card className="border-border/80">
                        <CardHeader>
                          <CardTitle className="text-sm flex items-center gap-2">
                            <GripVertical className="w-4 h-4 text-muted-foreground" />
                            Tallas configuradas
                            <span className="ml-auto text-xs text-muted-foreground font-normal">
                              Arrastra para reordenar
                            </span>
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          {currentSizes.length === 0 ? (
                            <p className="text-sm text-muted-foreground py-4 text-center">Sin tallas — agrega una arriba</p>
                          ) : (
                            <Reorder.Group axis="y" values={currentSizes} onReorder={reorderSizes} className="space-y-2">
                              <AnimatePresence>
                                {currentSizes.map((sz) => (
                                  <Reorder.Item key={sz.id} value={sz} className="list-none">
                                    <motion.div
                                      layout
                                      initial={{ opacity: 0, x: -8 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      exit={{ opacity: 0, x: -8 }}
                                      className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 border border-border group cursor-grab active:cursor-grabbing"
                                    >
                                      <GripVertical className="w-4 h-4 text-muted-foreground shrink-0" />
                                      <div className="flex-1">
                                        <Badge variant="secondary" className="text-sm font-semibold px-3 py-1">
                                          {sz.value}
                                        </Badge>
                                      </div>
                                      <button
                                        onClick={() => deleteSize(sz.id)}
                                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg hover:bg-destructive/20 text-muted-foreground hover:text-destructive"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </motion.div>
                                  </Reorder.Item>
                                ))}
                              </AnimatePresence>
                            </Reorder.Group>
                          )}
                        </CardContent>
                      </Card>

                      <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <p className="text-xs text-amber-300">
                          No puedes eliminar una talla si hay productos en inventario que la usan.
                          Primero elimina o modifica esos productos.
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-center py-12 text-muted-foreground text-sm">
                      Selecciona un tipo de prenda arriba para gestionar sus tallas
                    </div>
                  )}
                </>
              )}
            </TabsContent>
            {/* ── DATA TAB ──────────────────────────────────────────────── */}
            <TabsContent value="data" className="space-y-4">
              {/* Location */}
              <Card className="border-border/80">
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 text-primary" /> Ubicación de los Datos
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Todos tus datos (inventario, órdenes, clientes) se guardan en este archivo:
                  </p>
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/60 border border-border">
                    <Database className="w-4 h-4 text-muted-foreground shrink-0" />
                    <code className="text-xs text-foreground flex-1 break-all">
                      {dataPath || 'Cargando...'}
                    </code>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    onClick={() => window.api.app.openDataFolder()}
                  >
                    <FolderOpen className="w-4 h-4" /> Abrir carpeta en el Explorador
                  </Button>
                </CardContent>
              </Card>

              {/* Backup */}
              <Card className="border-border/80">
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Download className="w-4 h-4 text-emerald-400" /> Hacer Backup
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Guarda una copia de seguridad de todos tus datos en el lugar que elijas
                    (USB, Google Drive, OneDrive, etc.).
                  </p>
                  <Button
                    size="sm"
                    className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={handleBackup}
                    disabled={backingUp}
                  >
                    {backingUp
                      ? <span className="animate-spin">⏳</span>
                      : <Download className="w-4 h-4" />}
                    {backingUp ? 'Guardando...' : 'Exportar Backup'}
                  </Button>
                </CardContent>
              </Card>

              {/* Restore */}
              <Card className="border-red-500/20 border">
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Upload className="w-4 h-4 text-red-400" /> Restaurar Backup
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-red-300">
                      Esto reemplazará <strong>todos</strong> los datos actuales con el backup seleccionado.
                      La app se reiniciará automáticamente. Esta acción no se puede deshacer.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2 border-red-500/40 text-red-400 hover:bg-red-500/10"
                    onClick={handleRestore}
                    disabled={restoring}
                  >
                    {restoring
                      ? <span className="animate-spin">⏳</span>
                      : <Upload className="w-4 h-4" />}
                    {restoring ? 'Restaurando...' : 'Restaurar desde Backup'}
                  </Button>
                </CardContent>
              </Card>
            </TabsContent>

          </Tabs>
        </div>
      </ScrollArea>
    </div>
  )
}
