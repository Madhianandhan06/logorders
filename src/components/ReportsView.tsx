import { useMemo, useState } from 'react'
import { CalendarDays, Download, FileText, Info } from 'lucide-react'
import type { AppSettings, GarlandOrder } from '../types'
import { getLocalMonthKey, monthLabel } from '../lib/format'
import { getMonthlyReportData } from '../lib/reportData'

type Props = { orders: GarlandOrder[]; settings: AppSettings }

export default function ReportsView({ orders, settings }: Props) {
  const [month, setMonth] = useState(() => getLocalMonthKey(new Date()))
  const [generated, setGenerated] = useState(false)
  const reportData = useMemo(() => getMonthlyReportData(orders, month), [orders, month])

  const generate = async () => {
    const { downloadMonthlyReport } = await import('../lib/reports')
    downloadMonthlyReport(orders, settings, month)
    setGenerated(true)
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div><p className="eyebrow">PRINT-READY REGISTER</p><h1>Monthly reports</h1><p className="page-description">Create a clean, shareable PDF for the month you choose.</p></div>
      </div>
      <div className="reports-layout">
        <div className="panel report-generator">
          <div className="report-icon"><FileText size={22} /></div>
          <h2>Generate a monthly report</h2>
          <p>Choose a month to include its summary and every recorded order. Other months are excluded.</p>
          <div className="field-group report-month-field">
            <label htmlFor="report-month">Report month</label>
            <div className="month-input-wrap"><CalendarDays size={17} /><input id="report-month" type="month" value={month} onChange={(event) => { setMonth(event.target.value); setGenerated(false) }} /></div>
          </div>
          <div className="report-preview">
            <div><span>Report period</span><strong>{monthLabel(month)}</strong></div>
            <div><span>Total orders</span><strong>{reportData.orders.length}</strong></div>
            <div><span>Unique customers</span><strong>{reportData.uniqueCustomers}</strong></div>
            {reportData.hasQuantity && <div><span>Total quantity</span><strong>{reportData.quantityTotal}</strong></div>}
          </div>
          <button className="button button-primary button-large report-download" onClick={generate} disabled={!month}>
            <Download size={18} /> Download PDF report
          </button>
          {generated && <div className="inline-success"><Info size={15} /> Your PDF is ready. Check your downloads.</div>}
        </div>
        <aside className="panel report-info">
          <p className="eyebrow">INCLUDED IN YOUR PDF</p>
          <ul>
            <li><span className="checkmark">✓</span><div><strong>Business details</strong><small>{settings.business_name || 'Business name'} and report title</small></div></li>
            <li><span className="checkmark">✓</span><div><strong>At-a-glance summary</strong><small>Order count and unique customers</small></div></li>
            <li><span className="checkmark">✓</span><div><strong>Customer-wise totals</strong><small>Ranked by number of orders</small></div></li>
            <li><span className="checkmark">✓</span><div><strong>Detailed order register</strong><small>Chronological list with India time</small></div></li>
          </ul>
          <div className="report-footnote">Print-ready pages with repeating table headings and page numbers.</div>
        </aside>
      </div>
    </section>
  )
}
