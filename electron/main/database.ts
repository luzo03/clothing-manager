import { app } from 'electron'
import { join } from 'path'
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'fs'

export function getDbPath(): string {
  const dir = join(app.getPath('documents'), 'ClothingManager')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  return join(dir, 'clothing-manager.db')
}

// Lazy-load sql.js to avoid issues with Electron's module system
let db: SqliteDB | null = null

// ─── Thin wrapper mimicking better-sqlite3's sync API ────────────────────────
interface SqliteDB {
  run(sql: string, params?: unknown[]): { lastInsertRowid: number }
  get<T = Record<string, unknown>>(sql: string, params?: unknown[]): T | undefined
  all<T = Record<string, unknown>>(sql: string, params?: unknown[]): T[]
  exec(sql: string): void
  save(): void
  close(): void
  closeWithoutSave(): void
}

function createWrapper(sqlJs: import('sql.js').SqlJsStatic, dbPath: string): SqliteDB {
  let inner: import('sql.js').Database

  if (existsSync(dbPath)) {
    inner = new sqlJs.Database(readFileSync(dbPath))
  } else {
    inner = new sqlJs.Database()
  }

  // Persist to disk
  function save() {
    try {
      const data = inner.export()
      writeFileSync(dbPath, Buffer.from(data))
    } catch (_) {}
  }

  // Auto-save every 2 seconds when dirty
  let dirty = false
  let closed = false
  const autoSaveInterval = setInterval(() => {
    if (closed) { clearInterval(autoSaveInterval); return }
    if (dirty) { save(); dirty = false }
  }, 2000)

  function colsToObj(stmt: import('sql.js').Statement): Record<string, unknown> {
    const cols = stmt.getColumnNames()
    const vals = stmt.get() as unknown[]
    const obj: Record<string, unknown> = {}
    cols.forEach((c, i) => { obj[c] = vals[i] })
    return obj
  }

  return {
    run(sql, params = []) {
      inner.run(sql, params as import('sql.js').BindParams)
      dirty = true
      const res = inner.exec('SELECT last_insert_rowid() AS id')
      const id = (res[0]?.values[0]?.[0] as number) ?? 0
      return { lastInsertRowid: id }
    },
    get<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T | undefined {
      const stmt = inner.prepare(sql)
      stmt.bind(params as import('sql.js').BindParams)
      if (!stmt.step()) { stmt.free(); return undefined }
      const obj = colsToObj(stmt) as T
      stmt.free()
      return obj
    },
    all<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
      const stmt = inner.prepare(sql)
      stmt.bind(params as import('sql.js').BindParams)
      const rows: T[] = []
      while (stmt.step()) rows.push(colsToObj(stmt) as T)
      stmt.free()
      return rows
    },
    exec(sql) {
      inner.run(sql)
      dirty = true
    },
    save,
    close() {
      closed = true
      clearInterval(autoSaveInterval)
      try { save() } catch (_) {}
      try { inner.close() } catch (_) {}
    },
    closeWithoutSave() {
      closed = true
      clearInterval(autoSaveInterval)
      try { inner.close() } catch (_) {}
    }
  }
}

export function getDb(): SqliteDB {
  if (!db) throw new Error('Database not initialized')
  return db
}

export async function resetDb(): Promise<void> {
  if (db) { try { db.close() } catch (_) {} }
  db = null
  await initDatabase()
}

// Closes DB without saving (used before overwriting the file with a backup)
export function closeDbWithoutSave(): void {
  if (db) { try { db.closeWithoutSave() } catch (_) {} }
  db = null
}

export async function initDatabase(): Promise<void> {
  const initSqlJs = (await import('sql.js')).default
  const wasmPath = app.isPackaged
    ? join(process.resourcesPath, 'sql-wasm.wasm')
    : join(app.getAppPath(), 'node_modules/sql.js/dist/sql-wasm.wasm')
  const sqlJs = await initSqlJs({ locateFile: () => wasmPath })

  const dbPath = getDbPath()

  // Auto-migrate from old AppData location if new path is empty
  const oldPath = join(app.getPath('userData'), 'clothing-manager.db')
  if (!existsSync(dbPath) && existsSync(oldPath)) {
    try { copyFileSync(oldPath, dbPath) } catch (_) {}
  }

  db = createWrapper(sqlJs, dbPath)
  createTables()
  seedDefaultBusiness()
}

function createTables(): void {
  getDb().exec(`
    CREATE TABLE IF NOT EXISTS businesses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      color TEXT DEFAULT '#7c3aed',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      product_type TEXT NOT NULL,
      size TEXT NOT NULL,
      color TEXT NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      price REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      customer_name TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pendiente',
      notes TEXT DEFAULT '',
      total REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      inventory_id INTEGER NOT NULL,
      product_type TEXT NOT NULL,
      size TEXT NOT NULL,
      color TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price REAL DEFAULT 0,
      no_stock INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      description TEXT DEFAULT '',
      category TEXT DEFAULT 'general',
      date TEXT DEFAULT (date('now')),
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      value TEXT UNIQUE NOT NULL,
      label TEXT NOT NULL,
      emoji TEXT DEFAULT '👕',
      sort_order INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sizes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      value TEXT UNIQUE NOT NULL,
      sort_order INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS product_type_sizes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_type TEXT NOT NULL,
      value TEXT NOT NULL,
      sort_order INTEGER DEFAULT 0,
      UNIQUE(product_type, value)
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      business_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      file_path TEXT NOT NULL,
      original_name TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );
  `)
  // Migrations
  try { db.exec(`ALTER TABLE order_items ADD COLUMN no_stock INTEGER DEFAULT 0`) } catch (_) {}
  try { db.exec(`ALTER TABLE orders ADD COLUMN customer_id INTEGER`) } catch (_) {}
}

function seedDefaultBusiness(): void {
  const db = getDb()
  const count = db.get<{ c: number }>('SELECT COUNT(*) as c FROM businesses')
  if ((count?.c ?? 0) === 0) {
    db.run(`INSERT INTO businesses (name, description, color) VALUES (?, ?, ?)`, [
      'Mi Negocio', 'Negocio principal', '#7c3aed'
    ])
  }

  const ptCount = db.get<{ c: number }>('SELECT COUNT(*) as c FROM product_types')
  if ((ptCount?.c ?? 0) === 0) {
    const defaults = [
      ['camisa', 'Camisas', '👕', 0],
      ['gorra', 'Gorras', '🧢', 1],
      ['hoodie', 'Hoodies', '🧥', 2]
    ]
    defaults.forEach(([v, l, e, s]) =>
      db.run('INSERT INTO product_types (value, label, emoji, sort_order) VALUES (?, ?, ?, ?)', [v, l, e, s])
    )
  }

  const szCount = db.get<{ c: number }>('SELECT COUNT(*) as c FROM sizes')
  if ((szCount?.c ?? 0) === 0) {
    const defaults = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Única']
    defaults.forEach((v, i) =>
      db.run('INSERT INTO sizes (value, sort_order) VALUES (?, ?)', [v, i])
    )
  }

  // Seed per-type sizes
  const ptSzCount = db.get<{ c: number }>('SELECT COUNT(*) as c FROM product_type_sizes')
  if ((ptSzCount?.c ?? 0) === 0) {
    const defaultSizes: Record<string, string[]> = {
      camisa:  ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
      hoodie:  ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
      gorra:   ['Única', 'S/M', 'L/XL', 'Ajustable'],
    }
    const globalSizes = db.all<{ value: string }>('SELECT value FROM sizes ORDER BY sort_order')
    const pts = db.all<{ value: string }>('SELECT value FROM product_types')
    for (const pt of pts) {
      const sizes = defaultSizes[pt.value] ?? globalSizes.map((s) => s.value)
      sizes.forEach((v, i) => {
        try { db.run('INSERT OR IGNORE INTO product_type_sizes (product_type, value, sort_order) VALUES (?,?,?)', [pt.value, v, i]) } catch (_) {}
      })
    }
  }

  db.save()
}
