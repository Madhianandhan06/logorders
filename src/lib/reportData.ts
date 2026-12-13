import type { MonthlyReportOrder } from '../types'
import { getLocalDateKey, getLocalMonthKey } from './format'

export type EmployeeReportTotal = {
  employeeName: string
  orderCount: number
  quantityTotal: number | null
}

export function getEmployeeReportTotals(orders: MonthlyReportOrder[]): EmployeeReportTotal[] {
  const totals = new Map<string, EmployeeReportTotal>()

  for (const order of orders) {
    const total = totals.get(order.customer_name) ?? {
      employeeName: order.customer_name,
      orderCount: 0,
      quantityTotal: null,
    }
    total.orderCount += 1
    if (order.quantity !== null) total.quantityTotal = (total.quantityTotal ?? 0) + order.quantity
    totals.set(order.customer_name, total)
  }

  return [...totals.values()].sort((a, b) =>
    (b.quantityTotal ?? -1) - (a.quantityTotal ?? -1)
    || b.orderCount - a.orderCount
    || a.employeeName.localeCompare(b.employeeName),
  )
}

function summarizeOrders(orders: MonthlyReportOrder[]) {
  const reportOrders = orders
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
  const customerCounts = new Map<string, number>()

  for (const order of reportOrders) {
    customerCounts.set(order.customer_name, (customerCounts.get(order.customer_name) ?? 0) + 1)
  }

  return {
    orders: reportOrders,
    customerSummary: [...customerCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    uniqueCustomers: customerCounts.size,
    quantityTotal: reportOrders.reduce((sum, order) => sum + (order.quantity ?? 0), 0),
    hasQuantity: reportOrders.some((order) => order.quantity !== null),
  }
}

export function getMonthlyReportData(orders: MonthlyReportOrder[], selectedMonth: string) {
  return summarizeOrders(orders.filter((order) => getLocalMonthKey(order.created_at) === selectedMonth))
}

export function getDateRangeReportData(
  orders: MonthlyReportOrder[],
  startDate: string,
  endDate: string,
) {
  return summarizeOrders(orders.filter((order) => {
    const orderDate = getLocalDateKey(order.created_at)
    return orderDate >= startDate && orderDate <= endDate
  }))
}
