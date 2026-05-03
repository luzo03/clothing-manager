import { ipcMain, BrowserWindow, app, dialog, shell } from 'electron'
import { join, basename, extname } from 'path'
import { pathToFileURL } from 'url'
import { readFileSync, writeFileSync, unlinkSync, mkdirSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import { getDb, getDbPath } from '../database'

interface OrderItem {
  inventoryId: number | null
  productType: string
  size: string
  color: string
  quantity: number
  unitPrice: number
  noStock?: boolean
}

interface ImageData {
  base64: string
  name: string
  ext: string
}

interface CreateOrderData {
  businessId: number
  customerName: string
  customerId?: number | null
  notes: string
  items: OrderItem[]
  imageData?: ImageData[]
}

interface ExportItem {
  productType: string
  size: string
  color: string
  quantity: number
  unitPrice: number
  noStock: boolean
}

interface ExportImage {
  base64: string
  ext: string
  name: string
}

interface ExportPDFData {
  businessName: string
  businessColor: string
  customerName: string
  notes: string
  items: ExportItem[]
  total: number
  images: ExportImage[]
}

// ── Helpers ────────────────────────────────────────────────────────────────

function getImagesDir(): string {
  const dir = join(app.getPath('documents'), 'ClothingManager', 'order-images')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return dir
}

function mimeFromExt(ext: string): string {
  const map: Record<string, string> = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
    gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp'
  }
  return map[ext.toLowerCase()] ?? 'image/jpeg'
}

function generateQuoteHTML(data: ExportPDFData): string {
  const { businessName, businessColor, customerName, notes, items, total, images } = data

  const now = new Date()
  const dateFormatted = now.toLocaleDateString('es-MX', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  })

  const formatCurrency = (n: number) =>
    n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })

  const itemsRows = items.map((item) => `
    <tr>
      <td>${item.productType}</td>
      <td>${item.size}</td>
      <td>${item.color}</td>
      <td style="text-align:center">${item.quantity}</td>
      <td style="text-align:right">${formatCurrency(item.unitPrice)}</td>
      <td style="text-align:right; font-weight:600">${formatCurrency(item.quantity * item.unitPrice)}</td>
    </tr>
  `).join('')

  const imagesHTML = images.length > 0 ? `
    <div class="section">
      <div class="section-title">Imágenes de Referencia</div>
      <div class="images-grid">
        ${images.map((img) => `
          <div class="image-wrap">
            <img src="data:${mimeFromExt(img.ext)};base64,${img.base64}" alt="${img.name}" />
            <span class="image-name">${img.name}</span>
          </div>
        `).join('')}
      </div>
    </div>
  ` : ''

  const notesHTML = notes ? `
    <div class="section">
      <div class="section-title">Notas</div>
      <p style="font-size:13px; color:#555; margin:0">${notes}</p>
    </div>
  ` : ''

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8"/>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', Arial, sans-serif; padding: 40px 48px; color: #1a1a1a; font-size: 14px; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 28px; padding-bottom: 20px; border-bottom: 3px solid ${businessColor}; }
  .business-name { font-size: 26px; font-weight: 700; color: ${businessColor}; }
  .doc-type { font-size: 13px; color: #888; margin-top: 4px; letter-spacing: 1px; text-transform: uppercase; }
  .header-right { text-align: right; }
  .header-date { font-size: 13px; color: #666; }
  .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 24px; }
  .meta-card { background: #f7f7f7; border-radius: 8px; padding: 12px 16px; }
  .meta-label { font-size: 10px; text-transform: uppercase; color: #999; letter-spacing: 0.5px; margin-bottom: 4px; }
  .meta-value { font-size: 15px; font-weight: 600; color: #1a1a1a; }
  .section { margin-bottom: 24px; }
  .section-title { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #999; margin-bottom: 10px; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; }
  thead { background: ${businessColor}15; }
  th { padding: 9px 12px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: ${businessColor}; font-weight: 600; }
  td { padding: 10px 12px; border-bottom: 1px solid #f0f0f0; font-size: 13px; vertical-align: middle; }
  tr:last-child td { border-bottom: none; }
  tr:hover td { background: #fafafa; }
  .total-section { display: flex; justify-content: flex-end; margin-top: 16px; }
  .total-box { background: ${businessColor}; color: white; border-radius: 10px; padding: 14px 24px; min-width: 200px; }
  .total-label { font-size: 11px; text-transform: uppercase; opacity: 0.85; letter-spacing: 0.5px; }
  .total-value { font-size: 22px; font-weight: 700; margin-top: 2px; }
  .badge-nostock { font-size: 10px; font-weight: 700; color: #d97706; background: #fef3c7; padding: 2px 7px; border-radius: 4px; white-space: nowrap; }
  .images-grid { display: flex; flex-wrap: wrap; gap: 12px; }
  .image-wrap { display: flex; flex-direction: column; align-items: center; gap: 4px; }
  .image-wrap img { width: 160px; height: 160px; object-fit: cover; border-radius: 8px; border: 1px solid #e5e5e5; }
  .image-name { font-size: 10px; color: #999; max-width: 160px; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #eee; display: flex; justify-content: space-between; font-size: 11px; color: #bbb; }
</style>
</head>
<body>

<div class="header">
  <div>
    <div class="business-name">${businessName}</div>
    <div class="doc-type">Cotización</div>
  </div>
  <div class="header-right">
    <div class="header-date">${dateFormatted}</div>
  </div>
</div>

<div class="meta-grid">
  <div class="meta-card">
    <div class="meta-label">Cliente</div>
    <div class="meta-value">${customerName || '—'}</div>
  </div>
  <div class="meta-card">
    <div class="meta-label">Artículos</div>
    <div class="meta-value">${items.length} producto${items.length !== 1 ? 's' : ''}</div>
  </div>
</div>

<div class="section">
  <div class="section-title">Detalle de Productos</div>
  <table>
    <thead>
      <tr>
        <th>Prenda</th>
        <th>Talla</th>
        <th>Color</th>
        <th style="text-align:center">Cant.</th>
        <th style="text-align:right">Precio Unit.</th>
        <th style="text-align:right">Subtotal</th>
      </tr>
    </thead>
    <tbody>
      ${itemsRows}
    </tbody>
  </table>
</div>

<div class="total-section">
  <div class="total-box">
    <div class="total-label">Total</div>
    <div class="total-value">${formatCurrency(total)}</div>
  </div>
</div>

${notesHTML}
${imagesHTML}

<div class="footer">
  <span>${businessName}</span>
  <span>Generado el ${now.toLocaleString('es-MX')}</span>
</div>

</body>
</html>`
}

// ── Handlers ────────────────────────────────────────────────────────────────

export function registerOrderHandlers(): void {
  function loadImages(orderId: unknown): { id: number; order_id: number; file_path: string; original_name: string; base64: string; ext: string }[] {
    const db = getDb()
    const rows = db.all<{ id: number; order_id: number; file_path: string; original_name: string }>(
      'SELECT * FROM order_images WHERE order_id = ?', [orderId]
    )
    return rows.map((img) => {
      try {
        const base64 = existsSync(img.file_path) ? readFileSync(img.file_path).toString('base64') : ''
        const ext = img.file_path.split('.').pop()?.toLowerCase() ?? 'jpg'
        return { ...img, base64, ext }
      } catch (_) {
        return { ...img, base64: '', ext: 'jpg' }
      }
    })
  }

  ipcMain.handle('orders:getAll', (_e, businessId: number) => {
    try {
      const db = getDb()
      const orders = db.all<Record<string, unknown>>(
        `SELECT o.*, b.name as business_name, b.color as business_color
         FROM orders o JOIN businesses b ON o.business_id = b.id
         WHERE o.business_id = ? ORDER BY o.created_at DESC`,
        [businessId]
      )
      return orders.map((order) => ({
        ...order,
        items: db.all('SELECT * FROM order_items WHERE order_id = ?', [order.id]),
        images: loadImages(order.id)
      }))
    } catch (e) {
      throw new Error(`Error al obtener órdenes: ${e}`)
    }
  })

  ipcMain.handle('orders:getAllBusinesses', () => {
    try {
      const db = getDb()
      const orders = db.all<Record<string, unknown>>(
        `SELECT o.*, b.name as business_name, b.color as business_color
         FROM orders o JOIN businesses b ON o.business_id = b.id
         ORDER BY o.created_at DESC`
      )
      return orders.map((order) => ({
        ...order,
        items: db.all('SELECT * FROM order_items WHERE order_id = ?', [order.id]),
        images: loadImages(order.id)
      }))
    } catch (e) {
      throw new Error(`Error al obtener todas las órdenes: ${e}`)
    }
  })

  ipcMain.handle('orders:create', (_e, data: CreateOrderData) => {
    try {
      const db = getDb()
      const total = data.items.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0)

      const { lastInsertRowid: orderId } = db.run(
        'INSERT INTO orders (business_id, customer_name, customer_id, notes, total) VALUES (?, ?, ?, ?, ?)',
        [data.businessId, data.customerName || '', data.customerId ?? null, data.notes || '', total]
      )

      for (const item of data.items) {
        let inventoryId = item.inventoryId
        if (!inventoryId) {
          const existing = db.get<{ id: number }>(
            'SELECT id FROM inventory WHERE business_id=? AND product_type=? AND size=? AND color=?',
            [data.businessId, item.productType, item.size, item.color]
          )
          if (existing) {
            inventoryId = existing.id
          } else {
            const { lastInsertRowid } = db.run(
              'INSERT INTO inventory (business_id, product_type, size, color, stock, price) VALUES (?,?,?,?,0,0)',
              [data.businessId, item.productType, item.size, item.color]
            )
            inventoryId = lastInsertRowid
          }
        }
        db.run(
          `INSERT INTO order_items (order_id, inventory_id, product_type, size, color, quantity, unit_price, no_stock)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [orderId, inventoryId, item.productType, item.size, item.color, item.quantity, item.unitPrice, item.noStock ? 1 : 0]
        )
        db.run(
          `UPDATE inventory SET stock = MAX(0, stock - ?), updated_at = datetime('now') WHERE id = ?`,
          [item.quantity, inventoryId]
        )
      }

      // Save reference images (base64 → disk)
      if (data.imageData && data.imageData.length > 0) {
        const imagesDir = getImagesDir()
        for (const img of data.imageData) {
          try {
            const destName = `${orderId}-${Date.now()}-${img.name}`
            const destPath = join(imagesDir, destName)
            writeFileSync(destPath, Buffer.from(img.base64, 'base64'))
            db.run(
              'INSERT INTO order_images (order_id, file_path, original_name) VALUES (?, ?, ?)',
              [orderId, destPath, img.name]
            )
          } catch (_) {}
        }
      }

      if (total > 0) {
        db.run(
          `INSERT INTO transactions (business_id, type, amount, description, category) VALUES (?, 'ingreso', ?, ?, 'ventas')`,
          [data.businessId, total, `Orden #${orderId} - ${data.customerName || 'Cliente'}`]
        )
      }

      db.save()
      const created = db.get<Record<string, unknown>>(
        `SELECT o.*, b.name as business_name, b.color as business_color
         FROM orders o JOIN businesses b ON o.business_id = b.id WHERE o.id = ?`,
        [orderId]
      )
      return {
        ...created,
        items: db.all('SELECT * FROM order_items WHERE order_id = ?', [orderId]),
        images: loadImages(orderId)
      }
    } catch (e) {
      throw new Error(`Error al crear orden: ${e}`)
    }
  })

  ipcMain.handle('orders:updateStatus', (_e, orderId: number, status: string) => {
    try {
      const db = getDb()
      db.run(`UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?`, [status, orderId])
      return db.get('SELECT * FROM orders WHERE id = ?', [orderId])
    } catch (e) {
      throw new Error(`Error al actualizar estado: ${e}`)
    }
  })

  ipcMain.handle('orders:delete', (_e, orderId: number) => {
    try {
      getDb().run('DELETE FROM orders WHERE id = ?', [orderId])
      return { success: true }
    } catch (e) {
      throw new Error(`Error al eliminar orden: ${e}`)
    }
  })

  // ── Update existing order ───────────────────────────────────────────────
  ipcMain.handle('orders:update', (_e, orderId: number, data: CreateOrderData) => {
    try {
      const db = getDb()

      // 1. Restore stock for existing items
      const existingItems = db.all<{ inventory_id: number; quantity: number }>(
        'SELECT inventory_id, quantity FROM order_items WHERE order_id = ?', [orderId]
      )
      for (const item of existingItems) {
        db.run(
          `UPDATE inventory SET stock = stock + ?, updated_at = datetime('now') WHERE id = ?`,
          [item.quantity, item.inventory_id]
        )
      }

      // 2. Delete existing items
      db.run('DELETE FROM order_items WHERE order_id = ?', [orderId])

      const total = data.items.reduce((acc, item) => acc + item.unitPrice * item.quantity, 0)

      // 3. Update order record
      db.run(
        `UPDATE orders SET customer_name=?, customer_id=?, notes=?, total=?, updated_at=datetime('now') WHERE id=?`,
        [data.customerName || '', data.customerId ?? null, data.notes || '', total, orderId]
      )

      // 4. Re-insert items and decrement stock
      for (const item of data.items) {
        let inventoryId = item.inventoryId
        if (!inventoryId) {
          const existing = db.get<{ id: number }>(
            'SELECT id FROM inventory WHERE business_id=? AND product_type=? AND size=? AND color=?',
            [data.businessId, item.productType, item.size, item.color]
          )
          if (existing) {
            inventoryId = existing.id
          } else {
            const { lastInsertRowid } = db.run(
              'INSERT INTO inventory (business_id, product_type, size, color, stock, price) VALUES (?,?,?,?,0,0)',
              [data.businessId, item.productType, item.size, item.color]
            )
            inventoryId = lastInsertRowid
          }
        }
        db.run(
          `INSERT INTO order_items (order_id, inventory_id, product_type, size, color, quantity, unit_price, no_stock)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [orderId, inventoryId, item.productType, item.size, item.color, item.quantity, item.unitPrice, item.noStock ? 1 : 0]
        )
        db.run(
          `UPDATE inventory SET stock = MAX(0, stock - ?), updated_at = datetime('now') WHERE id = ?`,
          [item.quantity, inventoryId]
        )
      }

      // 5. Replace all reference images: delete old files + records, then save new ones
      const oldImages = db.all<{ file_path: string }>('SELECT file_path FROM order_images WHERE order_id = ?', [orderId])
      for (const img of oldImages) {
        try { if (existsSync(img.file_path)) unlinkSync(img.file_path) } catch (_) {}
      }
      db.run('DELETE FROM order_images WHERE order_id = ?', [orderId])

      if (data.imageData && data.imageData.length > 0) {
        const imagesDir = getImagesDir()
        for (const img of data.imageData) {
          try {
            const destName = `${orderId}-${Date.now()}-${img.name}`
            const destPath = join(imagesDir, destName)
            writeFileSync(destPath, Buffer.from(img.base64, 'base64'))
            db.run(
              'INSERT INTO order_images (order_id, file_path, original_name) VALUES (?, ?, ?)',
              [orderId, destPath, img.name]
            )
          } catch (_) {}
        }
      }

      // 6. Update linked transaction
      db.run(
        `UPDATE transactions SET amount=?, description=?
         WHERE business_id=? AND description LIKE ?`,
        [total, `Orden #${orderId} - ${data.customerName || 'Cliente'}`,
         data.businessId, `Orden #${orderId}%`]
      )

      db.save()
      const updated = db.get<Record<string, unknown>>(
        `SELECT o.*, b.name as business_name, b.color as business_color
         FROM orders o JOIN businesses b ON o.business_id = b.id WHERE o.id = ?`,
        [orderId]
      )
      return {
        ...updated,
        items: db.all('SELECT * FROM order_items WHERE order_id = ?', [orderId]),
        images: loadImages(orderId)
      }
    } catch (e) {
      throw new Error(`Error al actualizar orden: ${e}`)
    }
  })

  // ── Select reference images via file dialog ─────────────────────────────
  ipcMain.handle('orders:selectImages', async () => {
    try {
      const { filePaths } = await dialog.showOpenDialog({
        title: 'Seleccionar imágenes de referencia',
        filters: [{ name: 'Imágenes', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'] }],
        properties: ['openFile', 'multiSelections']
      })
      return filePaths.map((fp) => ({
        path: fp,
        name: basename(fp),
        ext: extname(fp).toLowerCase().replace('.', ''),
        base64: readFileSync(fp).toString('base64')
      }))
    } catch (e) {
      throw new Error(`Error al seleccionar imágenes: ${e}`)
    }
  })

  // ── Export quote as PDF ──────────────────────────────────────────────────
  ipcMain.handle('orders:exportPDF', async (_e, data: ExportPDFData) => {
    try {
      const html = generateQuoteHTML(data)

      // Write to temp file (avoids URL length limits with embedded images)
      const tmpPath = join(tmpdir(), `quote-${Date.now()}.html`)
      writeFileSync(tmpPath, html, 'utf-8')

      // Off-screen window — show:true so Chromium actually renders (hidden windows don't paint)
      const win = new BrowserWindow({
        x: -10000,
        y: 0,
        width: 1024,
        height: 1400,
        show: true,
        frame: false,
        skipTaskbar: true,
        webPreferences: { nodeIntegration: false, contextIsolation: true }
      })

      // pathToFileURL correctly formats Windows paths (C:\... → file:///C:/...)
      await win.loadURL(pathToFileURL(tmpPath).href)
      // loadURL resolves after navigation; wait a bit more for CSS/layout to settle
      await new Promise<void>((resolve) => setTimeout(resolve, 600))

      const pdfBuffer = await win.webContents.printToPDF({
        pageSize: 'A4',
        printBackground: true
      })

      win.destroy()

      // Delete temp file
      try { unlinkSync(tmpPath) } catch (_) {}

      // Filename: cliente-DD-MM-AAAA-HHhMM.pdf
      const now = new Date()
      const safeName = (data.customerName || 'cotizacion')
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/[^a-zA-Z0-9\s\-_]/g, '').trim().replace(/\s+/g, '_')
      const dd   = String(now.getDate()).padStart(2, '0')
      const mm   = String(now.getMonth() + 1).padStart(2, '0')
      const yyyy = now.getFullYear()
      const hh   = String(now.getHours()).padStart(2, '0')
      const min  = String(now.getMinutes()).padStart(2, '0')
      const filename = `${safeName}-${dd}-${mm}-${yyyy}-${hh}h${min}.pdf`

      const downloadsPath = app.getPath('downloads')
      const filePath = join(downloadsPath, filename)
      writeFileSync(filePath, pdfBuffer)

      // Open downloads folder
      shell.openPath(downloadsPath)

      return { success: true, filePath, filename }
    } catch (e) {
      throw new Error(`Error al exportar PDF: ${e}`)
    }
  })
}
