import assert from 'node:assert/strict'
import test from 'node:test'
import type { MonthlyReportOrder } from '../types'
import { getDateRangeReportData, getEmployeeReportTotals } from './reportData'

const order = (id: string, created_at: string, quantity: number | null): MonthlyReportOrder => ({
  id,
  customer_name: 'Employee',
  quantity,
  created_at,
})

test('custom report data includes both India-local date boundaries', () => {
  const orders = [
    order('before', '2024-02-28T18:29:59.999Z', 2),
    order('start', '2024-02-28T18:30:00.000Z', 3),
    order('end', '2024-03-01T18:29:59.999Z', 4),
    order('after', '2024-03-01T18:30:00.000Z', 5),
  ]

  const report = getDateRangeReportData(orders, '2024-02-29', '2024-03-01')
  assert.deepEqual(report.orders.map(({ id }) => id), ['start', 'end'])
  assert.equal(report.quantityTotal, 7)
  assert.equal(report.uniqueCustomers, 1)
})

test('employee totals aggregate filtered quantities and sort highest totals first', () => {
  const totals = getEmployeeReportTotals([
    { ...order('first', '2024-02-28T18:30:00.000Z', 2), customer_name: 'Suresh' },
    { ...order('second', '2024-02-28T18:30:00.000Z', 5), customer_name: 'Wasim' },
    { ...order('third', '2024-02-28T18:30:00.000Z', null), customer_name: 'Suresh' },
  ])

  assert.deepEqual(totals, [
    { employeeName: 'Wasim', orderCount: 1, quantityTotal: 5 },
    { employeeName: 'Suresh', orderCount: 2, quantityTotal: 2 },
  ])
})
