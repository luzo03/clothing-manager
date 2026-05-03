import { ipcMain } from 'electron'
import { getDb } from '../database'

export function registerReportHandlers(): void {
  ipcMain.handle('reports:getTransactions', (_e, businessId: number, from?: string, to?: string) => {
    try {
      const params: unknown[] = [businessId]
      let query = 'SELECT * FROM transactions WHERE business_id = ?'
      if (from) { query += ' AND date >= ?'; params.push(from) }
      if (to) { query += ' AND date <= ?'; params.push(to) }
      query += ' ORDER BY date DESC, created_at DESC'
      return getDb().all(query, params)
    } catch (e) {
      throw new Error(`Error al obtener transacciones: ${e}`)
    }
  })

  ipcMain.handle(
    'reports:addTransaction',
    (_e, data: { businessId: number; type: string; amount: number; description: string; category: string; date: string }) => {
      try {
        const db = getDb()
        const { lastInsertRowid } = db.run(
          'INSERT INTO transactions (business_id, type, amount, description, category, date) VALUES (?, ?, ?, ?, ?, ?)',
          [data.businessId, data.type, data.amount, data.description, data.category, data.date]
        )
        db.save()
        return db.get('SELECT * FROM transactions WHERE id = ?', [lastInsertRowid])
      } catch (e) {
        throw new Error(`Error al agregar transacción: ${e}`)
      }
    }
  )

  ipcMain.handle('reports:deleteTransaction', (_e, id: number) => {
    try {
      getDb().run('DELETE FROM transactions WHERE id = ?', [id])
      return { success: true }
    } catch (e) {
      throw new Error(`Error al eliminar transacción: ${e}`)
    }
  })

  ipcMain.handle('reports:getSummary', (_e, businessId: number, from?: string, to?: string) => {
    try {
      const db = getDb()

      // ── Transactions (ingresos & gastos operativos) ────────────────────────
      const txParams: unknown[] = [businessId]
      let txBase = 'FROM transactions WHERE business_id = ?'
      if (from) { txBase += ' AND date >= ?'; txParams.push(from) }
      if (to)   { txBase += ' AND date <= ?'; txParams.push(to) }

      const income  = db.get<{ total: number }>(`SELECT COALESCE(SUM(amount), 0) as total ${txBase} AND type = 'ingreso'`, txParams)
      const expense = db.get<{ total: number }>(`SELECT COALESCE(SUM(amount), 0) as total ${txBase} AND type = 'gasto'`, txParams)

      // ── COGS: costo de mercancía vendida ───────────────────────────────────
      // inventory.price = costo de cada prenda; order_items.quantity = unidades vendidas
      const cogsParams: unknown[] = [businessId]
      let cogsWhere = 'WHERE o.business_id = ?'
      if (from) { cogsWhere += ' AND DATE(o.created_at) >= ?'; cogsParams.push(from) }
      if (to)   { cogsWhere += ' AND DATE(o.created_at) <= ?'; cogsParams.push(to) }

      const cogs = db.get<{ total: number }>(
        `SELECT COALESCE(SUM(oi.quantity * COALESCE(inv.price, 0)), 0) as total
         FROM order_items oi
         JOIN orders o ON oi.order_id = o.id
         LEFT JOIN inventory inv ON oi.inventory_id = inv.id
         ${cogsWhere}`,
        cogsParams
      )

      // ── Monthly transactions ───────────────────────────────────────────────
      const monthlyTx = db.all<{ month: string; ingresos: number; gastos: number }>(
        `SELECT
          strftime('%Y-%m', date) as month,
          COALESCE(SUM(CASE WHEN type = 'ingreso' THEN amount ELSE 0 END), 0) as ingresos,
          COALESCE(SUM(CASE WHEN type = 'gasto'   THEN amount ELSE 0 END), 0) as gastos
         FROM transactions WHERE business_id = ?
         GROUP BY strftime('%Y-%m', date)
         ORDER BY month ASC LIMIT 12`,
        [businessId]
      )

      // ── Monthly COGS ───────────────────────────────────────────────────────
      const monthlyCogs = db.all<{ month: string; costos: number }>(
        `SELECT
          strftime('%Y-%m', o.created_at) as month,
          COALESCE(SUM(oi.quantity * COALESCE(inv.price, 0)), 0) as costos
         FROM order_items oi
         JOIN orders o ON oi.order_id = o.id
         LEFT JOIN inventory inv ON oi.inventory_id = inv.id
         WHERE o.business_id = ?
         GROUP BY strftime('%Y-%m', o.created_at)
         ORDER BY month ASC LIMIT 12`,
        [businessId]
      )

      // Merge monthly data
      const cogsMap = new Map(monthlyCogs.map((r) => [r.month, r.costos]))
      const allMonths = [...new Set([
        ...monthlyTx.map((m) => m.month),
        ...monthlyCogs.map((m) => m.month)
      ])].sort()

      const monthly = allMonths.map((month) => {
        const tx     = monthlyTx.find((m) => m.month === month)
        const costos = cogsMap.get(month) ?? 0
        const ingresos = tx?.ingresos ?? 0
        const gastos   = tx?.gastos ?? 0
        return { month, ingresos, gastos, costos, ganancia: ingresos - costos - gastos }
      })

      // ── By category ───────────────────────────────────────────────────────
      const byCategory = db.all(
        `SELECT category, type, COALESCE(SUM(amount), 0) as total, COUNT(*) as count
         ${txBase} GROUP BY category, type ORDER BY total DESC`,
        txParams
      )

      const totalIncome  = income?.total  ?? 0
      const totalExpense = expense?.total ?? 0
      const totalCOGS    = cogs?.total    ?? 0

      return {
        totalIncome,
        totalExpense,
        totalCOGS,
        grossProfit: totalIncome - totalCOGS,
        netProfit:   totalIncome - totalCOGS - totalExpense,
        balance:     totalIncome - totalExpense,
        monthly,
        byCategory
      }
    } catch (e) {
      throw new Error(`Error al obtener resumen financiero: ${e}`)
    }
  })
}
