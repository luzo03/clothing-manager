export interface Business {
  id: number
  name: string
  description: string
  color: string
  created_at: string
}

export interface ProductTypeConfig {
  id: number
  value: string
  label: string
  emoji: string
  sort_order: number
}

export interface SizeConfig {
  id: number
  value: string
  sort_order: number
}

// Legacy static constants – kept for fallback only; always prefer store.productTypes / store.sizes
export type ProductType = string

export const COLORS = [
  'Negro', 'Blanco', 'Gris', 'Azul', 'Rojo', 'Verde', 'Amarillo',
  'Naranja', 'Morado', 'Rosa', 'Café', 'Beige', 'Turquesa', 'Marino'
]

export interface Customer {
  id: number
  business_id: number
  name: string
  phone: string
  notes: string
  created_at: string
  order_count: number
  total_spent: number
}

export interface InventoryItem {
  id: number
  business_id: number
  product_type: string
  size: string
  color: string
  stock: number
  price: number
  created_at: string
  updated_at: string
}

export type OrderStatus = 'pendiente' | 'procesando' | 'completado' | 'cancelado'

export const ORDER_STATUSES: { value: OrderStatus; label: string; color: string }[] = [
  { value: 'pendiente',   label: 'Pendiente',   color: '#f59e0b' },
  { value: 'procesando',  label: 'Procesando',  color: '#3b82f6' },
  { value: 'completado',  label: 'Completado',  color: '#10b981' },
  { value: 'cancelado',   label: 'Cancelado',   color: '#ef4444' }
]

export interface OrderItem {
  id: number
  order_id: number
  inventory_id: number
  product_type: string
  size: string
  color: string
  quantity: number
  unit_price: number
  no_stock: number
}

export interface Order {
  id: number
  business_id: number
  business_name: string
  business_color: string
  customer_name: string
  customer_id: number | null
  status: OrderStatus
  notes: string
  total: number
  created_at: string
  updated_at: string
  items: OrderItem[]
  images?: { id: number; order_id: number; file_path: string; original_name: string; base64: string; ext: string }[]
}

export type TransactionType = 'ingreso' | 'gasto'

export interface Transaction {
  id: number
  business_id: number
  type: TransactionType
  amount: number
  description: string
  category: string
  date: string
  created_at: string
}

export interface InventorySummary {
  total: { count: number; total: number }
  byType: { product_type: string; variants: number; total: number }[]
  lowStock: number
  outOfStock: number
}

export interface ReportSummary {
  totalIncome: number
  totalExpense: number
  totalCOGS: number       // costo de mercancía vendida
  grossProfit: number     // ingresos - COGS
  netProfit: number       // ingresos - COGS - gastos operativos
  balance: number         // ingresos - gastos (legacy)
  monthly: { month: string; ingresos: number; gastos: number; costos: number; ganancia: number }[]
  byCategory: { category: string; type: string; total: number; count: number }[]
}

export function getStockStatus(stock: number): 'high' | 'mid' | 'low' | 'empty' {
  if (stock === 0) return 'empty'
  if (stock <= 3) return 'low'
  if (stock <= 6) return 'mid'
  return 'high'
}

export function getStockColor(stock: number): string {
  const status = getStockStatus(stock)
  if (status === 'empty') return '#6b7280'
  if (status === 'low')   return '#ef4444'
  if (status === 'mid')   return '#f59e0b'
  return '#10b981'
}

export function getStockLabel(stock: number): string {
  const status = getStockStatus(stock)
  if (status === 'empty') return 'Sin stock'
  if (status === 'low')   return 'Stock crítico'
  if (status === 'mid')   return 'Stock bajo'
  return 'Disponible'
}
