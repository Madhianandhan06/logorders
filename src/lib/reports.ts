import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { AppSettings, GarlandOrder } from '../types'
import { formatDate, formatTime, monthLabel } from './format'
import { getMonthlyReportData } from './reportData'

export function downloadMonthlyReport(
  orders: GarlandOrder[],
  settings: AppSettings,
  selectedMonth: string,
) {
  const { orders: monthOrders, customerSummary, uniqueCustomers, quantityTotal, hasQuantity } =
    getMonthlyReportData(orders, selectedMonth)

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const margin = 15
  const contentWidth = 180
  let cursorY = 18
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(18)
  const businessLines = doc.splitTextToSize(settings.business_name || 'Garland Orders', contentWidth)
  doc.text(businessLines, margin, cursorY)
  cursorY += businessLines.length * 7
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  if (settings.business_address) {
    const addressLines = doc.splitTextToSize(settings.business_address, contentWidth)
    doc.text(addressLines, margin, cursorY)
    cursorY += addressLines.length * 4.5
  }
  if (settings.business_phone) {
    const phoneLines = doc.splitTextToSize(`Phone: ${settings.business_phone}`, contentWidth)
    doc.text(phoneLines, margin, cursorY)
    cursorY += phoneLines.length * 4.5
  }
  cursorY += 7
  const titleY = cursorY
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  const titleLines = doc.splitTextToSize(settings.report_title || 'Monthly Garland Order Report', contentWidth)
  doc.text(titleLines, margin, titleY)
  cursorY += titleLines.length * 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.text(monthLabel(selectedMonth), margin, cursorY)
  cursorY += 6
  doc.setFontSize(8)
  doc.text(`Generated ${formatDate(new Date().toISOString())} · All times in IST (Asia/Kolkata)`, margin, cursorY)
  cursorY += 10

  const summary = [
    `Total orders: ${monthOrders.length}`,
    `Unique customers: ${uniqueCustomers}`,
    ...(hasQuantity ? [`Total quantity: ${quantityTotal}`] : []),
  ]
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  const summaryLines = doc.splitTextToSize(summary.join('     •     '), contentWidth)
  doc.text(summaryLines, margin, cursorY)
  cursorY += summaryLines.length * 4.5 + 6

  doc.setFontSize(11)
  doc.text('Customer-wise summary', margin, cursorY)
  autoTable(doc, {
    startY: cursorY + 3,
    head: [['S.No', 'Customer Name', 'Number of Orders']],
    body: customerSummary.map(([name, count], index) => [String(index + 1), name, String(count)]),
    margin: { left: margin, right: margin },
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 2.5, overflow: 'linebreak' },
    headStyles: { fillColor: [34, 73, 62], textColor: 255 },
    alternateRowStyles: { fillColor: [246, 248, 247] },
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
    head: [['S.No', 'Date', 'Time', 'Customer Name', 'Quantity']],
    body: monthOrders.map((order, index) => [
      String(index + 1),
      formatDate(order.created_at),
      formatTime(order.created_at),
      order.customer_name,
      order.quantity === null ? '—' : String(order.quantity),
    ]),
    margin: { left: margin, right: margin, top: 16, bottom: 17 },
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 2.5, overflow: 'linebreak' },
    headStyles: { fillColor: [34, 73, 62], textColor: 255 },
    alternateRowStyles: { fillColor: [246, 248, 247] },
    columnStyles: { 0: { cellWidth: 14 }, 1: { cellWidth: 28 }, 2: { cellWidth: 25 }, 4: { cellWidth: 22 } },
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

  doc.save(`garland-report-${selectedMonth}.pdf`)
  return monthOrders.length
}
