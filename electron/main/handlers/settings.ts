import { ipcMain } from 'electron'
import { getDb } from '../database'

export function registerSettingsHandlers(): void {
  // ── Product Types ────────────────────────────────────────────────────────────
  ipcMain.handle('settings:getProductTypes', () => {
    try {
      return getDb().all('SELECT * FROM product_types ORDER BY sort_order ASC, id ASC')
    } catch (e) { throw new Error(`Error al obtener tipos: ${e}`) }
  })

  ipcMain.handle('settings:createProductType', (_e, data: { value: string; label: string; emoji: string }) => {
    try {
      const db = getDb()
      const value = data.value.toLowerCase().replace(/\s+/g, '_')
      const maxOrder = db.get<{ m: number }>('SELECT COALESCE(MAX(sort_order), -1) as m FROM product_types')
      const { lastInsertRowid } = db.run(
        'INSERT INTO product_types (value, label, emoji, sort_order) VALUES (?, ?, ?, ?)',
        [value, data.label, data.emoji || '👕', (maxOrder?.m ?? -1) + 1]
      )
      // Seed with common sizes as a starting point
      const defaultSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL']
      defaultSizes.forEach((v, i) => {
        try { db.run('INSERT OR IGNORE INTO product_type_sizes (product_type, value, sort_order) VALUES (?,?,?)', [value, v, i]) } catch (_) {}
      })
      db.save()
      return db.get('SELECT * FROM product_types WHERE id = ?', [lastInsertRowid])
    } catch (e) { throw new Error(`Error al crear tipo: ${e}`) }
  })

  ipcMain.handle('settings:updateProductType', (_e, id: number, data: { label?: string; emoji?: string }) => {
    try {
      const db = getDb()
      const fields = Object.keys(data).map((k) => `${k} = ?`).join(', ')
      db.run(`UPDATE product_types SET ${fields} WHERE id = ?`, [...Object.values(data), id])
      db.save()
      return db.get('SELECT * FROM product_types WHERE id = ?', [id])
    } catch (e) { throw new Error(`Error al actualizar tipo: ${e}`) }
  })

  ipcMain.handle('settings:deleteProductType', (_e, id: number) => {
    try {
      const db = getDb()
      const pt = db.get<{ value: string }>('SELECT value FROM product_types WHERE id = ?', [id])
      if (pt) {
        const inUse = db.get<{ c: number }>('SELECT COUNT(*) as c FROM inventory WHERE product_type = ?', [pt.value])
        if ((inUse?.c ?? 0) > 0) throw new Error('No puedes eliminar un tipo que tiene productos en inventario')
        db.run('DELETE FROM product_type_sizes WHERE product_type = ?', [pt.value])
      }
      db.run('DELETE FROM product_types WHERE id = ?', [id])
      db.save()
      return { success: true }
    } catch (e) { throw new Error(`${e}`) }
  })

  ipcMain.handle('settings:reorderProductTypes', (_e, orderedIds: number[]) => {
    try {
      const db = getDb()
      orderedIds.forEach((id, i) => db.run('UPDATE product_types SET sort_order = ? WHERE id = ?', [i, id]))
      db.save()
      return { success: true }
    } catch (e) { throw new Error(`Error al reordenar: ${e}`) }
  })

  // ── Global sizes (legacy, kept for compat) ───────────────────────────────────
  ipcMain.handle('settings:getSizes', () => {
    try { return getDb().all('SELECT * FROM sizes ORDER BY sort_order ASC, id ASC') }
    catch (e) { throw new Error(`Error al obtener tallas: ${e}`) }
  })

  // ── Per-type sizes ───────────────────────────────────────────────────────────
  ipcMain.handle('settings:getAllSizesByType', () => {
    try {
      const db = getDb()
      const rows = db.all<{ id: number; product_type: string; value: string; sort_order: number }>(
        'SELECT * FROM product_type_sizes ORDER BY product_type, sort_order ASC, id ASC'
      )
      const result: Record<string, { id: number; value: string; sort_order: number }[]> = {}
      for (const row of rows) {
        if (!result[row.product_type]) result[row.product_type] = []
        result[row.product_type].push({ id: row.id, value: row.value, sort_order: row.sort_order })
      }
      return result
    } catch (e) { throw new Error(`Error al obtener tallas: ${e}`) }
  })

  ipcMain.handle('settings:getSizesForType', (_e, productType: string) => {
    try {
      return getDb().all(
        'SELECT * FROM product_type_sizes WHERE product_type = ? ORDER BY sort_order ASC, id ASC',
        [productType]
      )
    } catch (e) { throw new Error(`Error al obtener tallas: ${e}`) }
  })

  ipcMain.handle('settings:createSizeForType', (_e, productType: string, value: string) => {
    try {
      const db = getDb()
      const trimmed = value.trim()
      if (!trimmed) throw new Error('La talla no puede estar vacía')
      const exists = db.get('SELECT id FROM product_type_sizes WHERE product_type = ? AND value = ?', [productType, trimmed])
      if (exists) throw new Error(`La talla "${trimmed}" ya existe en este tipo`)
      const maxOrder = db.get<{ m: number }>(
        'SELECT COALESCE(MAX(sort_order), -1) as m FROM product_type_sizes WHERE product_type = ?',
        [productType]
      )
      const { lastInsertRowid } = db.run(
        'INSERT INTO product_type_sizes (product_type, value, sort_order) VALUES (?, ?, ?)',
        [productType, trimmed, (maxOrder?.m ?? -1) + 1]
      )
      db.save()
      return db.get('SELECT * FROM product_type_sizes WHERE id = ?', [lastInsertRowid])
    } catch (e) { throw new Error(`${e}`) }
  })

  ipcMain.handle('settings:deleteSizeForType', (_e, id: number) => {
    try {
      const db = getDb()
      const sz = db.get<{ value: string; product_type: string }>('SELECT value, product_type FROM product_type_sizes WHERE id = ?', [id])
      if (sz) {
        const inUse = db.get<{ c: number }>(
          'SELECT COUNT(*) as c FROM inventory WHERE product_type = ? AND size = ?',
          [sz.product_type, sz.value]
        )
        if ((inUse?.c ?? 0) > 0) throw new Error('No puedes eliminar esta talla, hay productos en inventario que la usan')
      }
      db.run('DELETE FROM product_type_sizes WHERE id = ?', [id])
      db.save()
      return { success: true }
    } catch (e) { throw new Error(`${e}`) }
  })

  ipcMain.handle('settings:reorderSizesForType', (_e, orderedIds: number[]) => {
    try {
      const db = getDb()
      orderedIds.forEach((id, i) => db.run('UPDATE product_type_sizes SET sort_order = ? WHERE id = ?', [i, id]))
      db.save()
      return { success: true }
    } catch (e) { throw new Error(`Error al reordenar tallas: ${e}`) }
  })
}
