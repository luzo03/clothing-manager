import { app, shell, BrowserWindow, ipcMain, dialog } from 'electron'
import { join, dirname } from 'path'
import { copyFileSync } from 'fs'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { autoUpdater } from 'electron-updater'
import { initDatabase, getDbPath, resetDb, closeDbWithoutSave } from './database'
import { registerInventoryHandlers } from './handlers/inventory'
import { registerOrderHandlers } from './handlers/orders'
import { registerBusinessHandlers } from './handlers/businesses'
import { registerReportHandlers } from './handlers/reports'
import { registerSettingsHandlers } from './handlers/settings'
import { registerCustomerHandlers } from './handlers/customers'

let mainWindow: BrowserWindow | null = null

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    autoHideMenuBar: true,
    frame: false,
    backgroundColor: '#0a0a0b',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function setupUpdater(): void {
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('checking-for-update', () => {
    mainWindow?.webContents.send('updater:checking')
  })
  autoUpdater.on('update-available', (info) => {
    mainWindow?.webContents.send('updater:available', info)
  })
  autoUpdater.on('update-not-available', () => {
    mainWindow?.webContents.send('updater:not-available')
  })
  autoUpdater.on('download-progress', (progress) => {
    mainWindow?.webContents.send('updater:progress', progress)
  })
  autoUpdater.on('update-downloaded', (info) => {
    mainWindow?.webContents.send('updater:downloaded', info)
  })
  autoUpdater.on('error', (err) => {
    mainWindow?.webContents.send('updater:error', err.message)
  })

  ipcMain.handle('updater:checkForUpdates', () => autoUpdater.checkForUpdates())
  ipcMain.handle('updater:installUpdate', () => autoUpdater.quitAndInstall())
}

function setupWindowControls(): void {
  // Data folder helpers
  ipcMain.handle('app:getDataPath', () => getDbPath())
  ipcMain.handle('app:openDataFolder', () =>
    shell.openPath(dirname(getDbPath()))
  )
  ipcMain.handle('app:backupDb', async (_e, businessName?: string) => {
    const date = new Date().toISOString().slice(0, 10)
    const safeName = businessName
      ? businessName.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9\-_]/g, '_').toLowerCase()
      : 'negocio'
    const result = await dialog.showSaveDialog({
      title: 'Guardar backup',
      defaultPath: `backup-${safeName}-${date}.db`,
      filters: [{ name: 'Base de datos', extensions: ['db'] }]
    })
    if (!result.canceled && result.filePath) {
      copyFileSync(getDbPath(), result.filePath)
      return { success: true, path: result.filePath }
    }
    return { success: false }
  })
  ipcMain.handle('app:restoreDb', async () => {
    try {
      const result = await dialog.showOpenDialog({
        title: 'Restaurar backup',
        filters: [{ name: 'Base de datos', extensions: ['db'] }],
        properties: ['openFile']
      })
      if (!result.canceled && result.filePaths[0]) {
        const src = result.filePaths[0]
        const dest = getDbPath()
        // 1. Save current DB to disk normally
        await resetDb()
        // 2. Copy backup over the saved file
        copyFileSync(src, dest)
        // 3. Close whatever DB was just opened by resetDb WITHOUT saving
        //    (so it doesn't overwrite the backup we just copied)
        closeDbWithoutSave()
        // 4. Init fresh from the backup file
        await initDatabase()
        mainWindow?.webContents.reload()
        return { success: true }
      }
      return { success: false }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e)
      console.error('[restore] error:', msg)
      throw new Error(`Error al restaurar: ${msg}`)
    }
  })

  ipcMain.on('window:minimize', () => mainWindow?.minimize())
  ipcMain.on('window:maximize', () => {
    if (mainWindow?.isMaximized()) mainWindow.unmaximize()
    else mainWindow?.maximize()
  })
  ipcMain.on('window:close', () => mainWindow?.close())
  ipcMain.handle('window:isMaximized', () => mainWindow?.isMaximized() ?? false)
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.clothingmanager.app')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Register handlers before DB is ready (they use getDb() at call time, not init time)
  registerBusinessHandlers()
  registerInventoryHandlers()
  registerOrderHandlers()
  registerReportHandlers()
  registerSettingsHandlers()
  registerCustomerHandlers()
  setupWindowControls()

  // Initialize DB async — must complete before any IPC calls can succeed
  initDatabase().catch((e) => console.error('Database initialization failed:', e))

  createWindow()

  if (!is.dev) {
    setupUpdater()
    setTimeout(() => autoUpdater.checkForUpdatesAndNotify(), 3000)
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
