import { ipcMain } from 'electron'
import { getDb } from '../database'

export function registerInventoryHandlers(): void {
  ipcMain.handle('inventory:getAll', (_e, businessId: number) => {
    try {
      return getDb().all(
        'SELECT * FROM inventory WHERE business_id = ? ORDER BY product_type, size, color',
        [businessId]
      )
    } catch (e) {
      throw new Error(`Error al obtener inventario: ${e}`)
    }
  })

  ipcMain.handle('inventory:getByType', (_e, businessId: number, type: string) => {
    try {
      return getDb().all(
        'SELECT * FROM inventory WHERE business_id = ? AND product_type = ? ORDER BY size, color',
        [businessId, type]
      )
    } catch (e) {
      throw new Error(`Error al obtener inventario por tipo: ${e}`)
    }
  })

  ipcMain.handle(
    'inventory:upsert',
    (_e, data: { businessId: number; productType: string; size: string; color: string; stock: number; price: number }) => {
      try {
        const db = getDb()
        const existing = db.get<{ id: number; stock: number }>(
          'SELECT id, stock FROM inventory WHERE business_id = ? AND product_type = ? AND size = ? AND color = ?',
          [data.businessId, data.productType, data.size, data.color]
        )
        if (existing) {
          db.run(
            `UPDATE inventory SET stock = stock + ?, price = ?, updated_at = datetime('now') WHERE id = ?`,
            [data.stock, data.price, existing.id]
          )
          return db.get('SELECT * FROM inventory WHERE id = ?', [existing.id])
        } else {
          const { lastInsertRowid } = db.run(
            'INSERT INTO inventory (business_id, product_type, size, color, stock, price) VALUES (?, ?, ?, ?, ?, ?)',
            [data.businessId, data.productType, data.size, data.color, data.stock, data.price]
          )
          return db.get('SELECT * FROM inventory WHERE id = ?', [lastInsertRowid])
        }
      } catch (e) {
        throw new Error(`Error al guardar inventario: ${e}`)
      }
    }
  )

  ipcMain.handle('inventory:updateStock', (_e, id: number, delta: number) => {
    try {
      const db = getDb()
      const item = db.get<{ stock: number }>('SELECT stock FROM inventory WHERE id = ?', [id])
      if (!item) throw new Error('Producto no encontrado')
      const newStock = Math.max(0, item.stock + delta)
      db.run(`UPDATE inventory SET stock = ?, updated_at = datetime('now') WHERE id = ?`, [newStock, id])
      return db.get('SELECT * FROM inventory WHERE id = ?', [id])
    } catch (e) {
      throw new Error(`Error al actualizar stock: ${e}`)
    }
  })

  ipcMain.handle('inventory:delete', (_e, id: number) => {
    try {
      getDb().run('DELETE FROM inventory WHERE id = ?', [id])
      return { success: true }
    } catch (e) {
      throw new Error(`Error al eliminar producto: ${e}`)
    }
  })

  ipcMain.handle('inventory:getLowStock', (_e, businessId: number) => {
    try {
      return getDb().all(
        'SELECT * FROM inventory WHERE business_id = ? AND stock <= 5 AND stock > 0 ORDER BY stock ASC',
        [businessId]
      )
    } catch (e) {
      throw new Error(`Error al obtener stock bajo: ${e}`)
    }
  })

  ipcMain.handle('inventory:getSummary', (_e, businessId: number) => {
    try {
      const db = getDb()
      const total = db.get<{ count: number; total: number }>(
        'SELECT COUNT(*) as count, COALESCE(SUM(stock), 0) as total FROM inventory WHERE business_id = ?',
        [businessId]
      )
      const byType = db.all(
        'SELECT product_type, COUNT(*) as variants, COALESCE(SUM(stock), 0) as total FROM inventory WHERE business_id = ? GROUP BY product_type',
        [businessId]
      )
      const lowStock = db.get<{ count: number }>(
        'SELECT COUNT(*) as count FROM inventory WHERE business_id = ? AND stock > 0 AND stock <= 3',
        [businessId]
      )
      const outOfStock = db.get<{ count: number }>(
        'SELECT COUNT(*) as count FROM inventory WHERE business_id = ? AND stock = 0',
        [businessId]
      )
      return {
        total: total ?? { count: 0, total: 0 },
        byType,
        lowStock: lowStock?.count ?? 0,
        outOfStock: outOfStock?.count ?? 0
      }
    } catch (e) {
      throw new Error(`Error al obtener resumen: ${e}`)
    }
  })
}
