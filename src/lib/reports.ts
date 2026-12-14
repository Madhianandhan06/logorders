import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { AppSettings, MonthlyReportOrder } from '../types'
import { formatDate, formatDateTime } from './format'
import { getDateRangeReportData, getEmployeeReportTotals, getMonthlyReportData } from './reportData'

function generateOrderReport(
  reportData: ReturnType<typeof getMonthlyReportData>,
  settings: AppSettings,
  filename: string,
  totalRowLabel: string,
) {
  const { orders: reportOrders, quantityTotal, hasQuantity } = reportData
  const employeeTotals = getEmployeeReportTotals(reportOrders)

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const margin = 15
  const contentWidth = 180
  const pageWidth = doc.internal.pageSize.getWidth()
  let cursorY = 18
  const titleY = cursorY
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  const titleLines = doc.splitTextToSize(settings.report_title || 'Monthly Garland Order Report', contentWidth)
  doc.text(titleLines, pageWidth / 2, titleY, { align: 'center' })
  cursorY += titleLines.length * 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  cursorY += 2
  doc.text(`Generated ${formatDateTime(new Date().toISOString())} IST`, pageWidth / 2, cursorY, { align: 'center' })
  cursorY += 10

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('Employee-name summary', margin, cursorY)
  autoTable(doc, {
    startY: cursorY + 3,
    head: [['S.No', 'Employee Name', 'Total Quantity']],
    body: employeeTotals.map(({ employeeName, quantityTotal: employeeQuantity }, index) => [
      String(index + 1),
      employeeName,
      employeeQuantity === null ? '—' : String(employeeQuantity),
    ]),
    margin: { left: margin, right: margin },
    styles: { font: 'helvetica', fontStyle: 'bold', fontSize: 9, textColor: [0, 0, 0], fillColor: [255, 242, 153], lineColor: [0, 0, 0], lineWidth: 0.35, cellPadding: 2.5, overflow: 'linebreak' },
    headStyles: { fillColor: [34, 73, 62], textColor: 255, fontStyle: 'bold', lineColor: [0, 0, 0], lineWidth: 0.35 },
    columnStyles: { 0: { cellWidth: 17 }, 2: { cellWidth: 40 } },
    theme: 'grid',
  })

  const afterSummary = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 15
  cursorY = afterSummary + 12
  if (cursorY > 255) {
    doc.addPage()
    cursorY = 20
  }
  doc.setFontSize(11)
  doc.text('Detailed order register', margin, cursorY)
  autoTable(doc, {
    startY: cursorY + 3,
    head: [['S.No', 'Date', 'Employee Name', 'Quantity']],
    body: [
      ...reportOrders.map((order, index) => [
        String(index + 1),
        formatDate(order.created_at),
        order.customer_name,
        order.quantity === null ? '—' : String(order.quantity),
      ]),
      [
        { content: totalRowLabel, colSpan: 3, styles: { fontStyle: 'bold', halign: 'right', textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.35 } },
        { content: hasQuantity ? String(quantityTotal) : '—', styles: { fontStyle: 'bold', textColor: [0, 0, 0], lineColor: [0, 0, 0], lineWidth: 0.35 } },
      ],
    ],
    margin: { left: margin, right: margin, top: 16, bottom: 17 },
    styles: { font: 'helvetica', fontStyle: 'bold', fontSize: 9, textColor: [0, 0, 0], fillColor: [255, 242, 153], lineColor: [0, 0, 0], lineWidth: 0.35, cellPadding: 2.5, overflow: 'linebreak' },
    headStyles: { fillColor: [34, 73, 62], textColor: 255, fontStyle: 'bold', lineColor: [0, 0, 0], lineWidth: 0.35 },
    columnStyles: { 0: { cellWidth: 14 }, 1: { cellWidth: 28 }, 3: { cellWidth: 22 } },
    theme: 'grid',
    rowPageBreak: 'avoid',
  })

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(110)
    doc.text(`Page ${page} of ${pages}`, 195, 287, { align: 'right' })
  }

  doc.save(filename)
  return reportOrders.length
}

export function downloadMonthlyReport(
  orders: MonthlyReportOrder[],
  settings: AppSettings,
  selectedMonth: string,
) {
  return generateOrderReport(
    getMonthlyReportData(orders, selectedMonth),
    settings,
    `garland-report-${selectedMonth}.pdf`,
    'Total this month',
  )
}

export function downloadDateRangeReport(
  orders: MonthlyReportOrder[],
  settings: AppSettings,
  startDate: string,
  endDate: string,
) {
  return generateOrderReport(
    getDateRangeReportData(orders, startDate, endDate),
    settings,
    `garland-report-${startDate}-to-${endDate}.pdf`,
    'Total this period',
  )
}
