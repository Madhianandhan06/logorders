export type Customer = {
  id: string
  user_id: string
  name: string
  created_at: string
}

export type Employee = {
  id: string
  user_id: string
  customer_id: string
  name: string
  created_at: string
}

export type GarlandOrder = {
  id: string
  user_id: string
  customer_id: string
  customer_name: string
  employee_name: string | null
  quantity: number | null
  notes: string | null
  created_at: string
}

export type MonthlyReportOrder = Pick<GarlandOrder, 'id' | 'customer_name' | 'quantity' | 'created_at'>
export type DailyDashboardOrder = MonthlyReportOrder

export type PublicDailySummary = {
  todayQuantity: number
  todayOrders: DailyDashboardOrder[]
  monthQuantity: number
  clientCount: number
  clientNames: string[]
  recentOrders: DailyDashboardOrder[]
}

export type AppSettings = {
  id?: string
  user_id: string
  business_name: string
  business_address: string
  business_phone: string
  report_title: string
  updated_at?: string
}

export type UserRole = 'user' | 'admin'

export type AdminAccount = {
  id: string
  email: string
  role: UserRole
  created_at: string
}

export type Page = 'Dashboard' | 'Order History' | 'Monthly Reports' | 'Settings' | 'Admin'
export type AppTheme = 'charcoal' | 'arctic' | 'ocean' | 'forest' | 'violet' | 'sunset' | 'rose' | 'amber' | 'midnight' | 'lime'
