import type { GarlandOrder } from '../types'
import { getLocalMonthKey } from './format'

export function getMonthlyReportData(orders: GarlandOrder[], selectedMonth: string) {
  const monthOrders = orders
    .filter((order) => getLocalMonthKey(order.created_at) === selectedMonth)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
  const customerCounts = new Map<string, number>()

  for (const order of monthOrders) {
    customerCounts.set(order.customer_name, (customerCounts.get(order.customer_name) ?? 0) + 1)
  }

  return {
    orders: monthOrders,
    customerSummary: [...customerCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    uniqueCustomers: customerCounts.size,
    quantityTotal: monthOrders.reduce((sum, order) => sum + (order.quantity ?? 0), 0),
    hasQuantity: monthOrders.some((order) => order.quantity !== null),
  }
}
