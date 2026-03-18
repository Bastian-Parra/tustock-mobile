export type UserRole = 'super_admin' | 'admin' | 'cashier' | 'customer'
export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'completed' | 'cancelled' | 'refunded'
export type PaymentStatus = 'pending' | 'partial' | 'paid' | 'refunded'
export type OrderSource = 'pos' | 'ecommerce' | 'whatsapp' | 'manual'
export type WhatsAppOrderStatus = 'new' | 'confirmed' | 'processing' | 'completed' | 'cancelled'

export interface Tenant {
  id: string
  name: string
  slug: string
  logo_url: string | null
  settings: Record<string, unknown> | null
  plan: string
  is_active: boolean
}

export interface Profile {
  id: string
  tenant_id: string
  full_name: string
  email: string
  role: UserRole
  avatar_url: string | null
}

export interface Product {
  id: string
  tenant_id: string
  name: string
  description: string | null
  sku: string
  barcode: string | null
  price: number
  cost: number | null
  stock: number
  min_stock: number
  category_id: string | null
  image_url: string | null
  is_active: boolean
  is_perishable: boolean
  created_at: string
}

export interface Category {
  id: string
  name: string
  is_active: boolean
}

export interface Order {
  id: string
  tenant_id: string
  order_number: string
  subtotal: number
  tax: number
  discount: number
  total: number
  status: OrderStatus
  payment_status: PaymentStatus
  payment_method: string | null
  source: OrderSource
  notes: string | null
  whatsapp_data: Record<string, unknown> | null
  created_at: string
  updated_at: string
  order_items?: OrderItem[]
}

export interface OrderItem {
  id: string
  product_name: string
  quantity: number
  price: number
  subtotal: number
}

export interface WhatsAppOrder {
  id: string
  tenant_id: string
  order_id: string | null
  customer_phone: string
  customer_name: string | null
  message: string | null
  status: WhatsAppOrderStatus
  items: Array<{ product_name: string; quantity: number; price?: number }>
  total: number | null
  created_at: string
}

export interface WhatsAppConfig {
  id: string
  tenant_id: string
  phone_number: string
  auto_reply: boolean
  auto_reply_message: string | null
  is_active: boolean
}

export interface DashboardStats {
  total_orders: number
  pending_orders: number
  today_revenue: number
  total_products: number
  low_stock_count: number
}
