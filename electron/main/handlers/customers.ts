import { ipcMain } from 'electron'
import { getDb } from '../database'

export function registerCustomerHandlers(): void {
  ipcMain.handle('customers:getAll', (_e, businessId: number) => {
    try {
      const db = getDb()
      return db.all(
        `SELECT c.*,
          COUNT(DISTINCT o.id) as order_count,
          COALESCE(SUM(o.total), 0) as total_spent
         FROM customers c
         LEFT JOIN orders o ON o.customer_id = c.id
         WHERE c.business_id = ?
         GROUP BY c.id
         ORDER BY c.name ASC`,
        [businessId]
      )
    } catch (e) { throw new Error(`Error al obtener clientes: ${e}`) }
  })

  ipcMain.handle('customers:search', (_e, businessId: number, query: string) => {
    try {
      const db = getDb()
      return db.all(
        `SELECT * FROM customers WHERE business_id = ? AND name LIKE ? ORDER BY name ASC LIMIT 10`,
        [businessId, `%${query}%`]
      )
    } catch (e) { throw new Error(`Error al buscar clientes: ${e}`) }
  })

  ipcMain.handle('customers:create', (_e, data: { businessId: number; name: string; phone: string; notes: string }) => {
    try {
      const db = getDb()
      const { lastInsertRowid } = db.run(
        'INSERT INTO customers (business_id, name, phone, notes) VALUES (?, ?, ?, ?)',
        [data.businessId, data.name.trim(), data.phone || '', data.notes || '']
      )
      db.save()
      return db.get('SELECT * FROM customers WHERE id = ?', [lastInsertRowid])
    } catch (e) { throw new Error(`Error al crear cliente: ${e}`) }
  })

  ipcMain.handle('customers:update', (_e, id: number, data: { name?: string; phone?: string; notes?: string }) => {
    try {
      const db = getDb()
      const fields: string[] = []
      const vals: unknown[] = []
      if (data.name !== undefined) { fields.push('name = ?'); vals.push(data.name.trim()) }
      if (data.phone !== undefined) { fields.push('phone = ?'); vals.push(data.phone) }
      if (data.notes !== undefined) { fields.push('notes = ?'); vals.push(data.notes) }
      if (fields.length > 0) {
        db.run(`UPDATE customers SET ${fields.join(', ')} WHERE id = ?`, [...vals, id])
        db.save()
      }
      return db.get('SELECT * FROM customers WHERE id = ?', [id])
    } catch (e) { throw new Error(`Error al actualizar cliente: ${e}`) }
  })

  ipcMain.handle('customers:delete', (_e, id: number) => {
    try {
      const db = getDb()
      db.run('UPDATE orders SET customer_id = NULL WHERE customer_id = ?', [id])
      db.run('DELETE FROM customers WHERE id = ?', [id])
      db.save()
      return { success: true }
    } catch (e) { throw new Error(`Error al eliminar cliente: ${e}`) }
  })
}
