import { ipcMain } from 'electron'
import { getDb } from '../database'

export function registerBusinessHandlers(): void {
  ipcMain.handle('businesses:getAll', () => {
    try {
      return getDb().all('SELECT * FROM businesses ORDER BY created_at ASC')
    } catch (e) {
      throw new Error(`Error al obtener negocios: ${e}`)
    }
  })

  ipcMain.handle('businesses:create', (_e, data: { name: string; description: string; color: string }) => {
    try {
      const db = getDb()
      const { lastInsertRowid } = db.run(
        'INSERT INTO businesses (name, description, color) VALUES (?, ?, ?)',
        [data.name, data.description || '', data.color || '#7c3aed']
      )
      return db.get('SELECT * FROM businesses WHERE id = ?', [lastInsertRowid])
    } catch (e) {
      throw new Error(`Error al crear negocio: ${e}`)
    }
  })

  ipcMain.handle('businesses:update', (_e, id: number, data: { name?: string; description?: string; color?: string }) => {
    try {
      const db = getDb()
      const fields = Object.keys(data).map((k) => `${k} = ?`).join(', ')
      db.run(`UPDATE businesses SET ${fields} WHERE id = ?`, [...Object.values(data), id])
      return db.get('SELECT * FROM businesses WHERE id = ?', [id])
    } catch (e) {
      throw new Error(`Error al actualizar negocio: ${e}`)
    }
  })

  ipcMain.handle('businesses:delete', (_e, id: number) => {
    try {
      getDb().run('DELETE FROM businesses WHERE id = ?', [id])
      return { success: true }
    } catch (e) {
      throw new Error(`Error al eliminar negocio: ${e}`)
    }
  })
}
