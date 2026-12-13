import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Download, FileText, Info } from 'lucide-react'
import type { MonthlyReportOrder } from '../types'
import { formatDate, formatTime, getLocalDateKey, getLocalMonthKey, monthLabel } from '../lib/format'
import { getDateRangeReportData, getEmployeeReportTotals, getMonthlyReportData } from '../lib/reportData'
import { publicReportSettings } from '../lib/reportSettings'
import { apiRequest } from '../lib/api'
import Skeleton from './Skeleton'

import { tw } from '../lib/tailwindStyles'
type Props = {
  canDownloadPdf?: boolean
}
const emptyOrders: MonthlyReportOrder[] = []
const monthOptions = [
  { value: '01', label: 'Jan' },
  { value: '02', label: 'Feb' },
  { value: '03', label: 'Mar' },
  { value: '04', label: 'Apr' },
  { value: '05', label: 'May' },
  { value: '06', label: 'Jun' },
  { value: '07', label: 'Jul' },
  { value: '08', label: 'Aug' },
  { value: '09', label: 'Sep' },
  { value: '10', label: 'Oct' },
  { value: '11', label: 'Nov' },
  { value: '12', label: 'Dec' },
]

export default function ReportsView({ canDownloadPdf = false }: Props) {
  const [month, setMonth] = useState(() => getLocalMonthKey(new Date()))
  const [todayKey] = useState(() => getLocalDateKey(new Date()))
  const [reportMode, setReportMode] = useState<'month' | 'range'>('month')
  const [startDate, setStartDate] = useState(() => `${getLocalMonthKey(new Date())}-01`)
  const [endDate, setEndDate] = useState(() => getLocalDateKey(new Date()))
  const [monthPickerOpen, setMonthPickerOpen] = useState(false)
  const [pickerYear, setPickerYear] = useState(() => Number(getLocalMonthKey(new Date()).slice(0, 4)))
  const [pickerYearText, setPickerYearText] = useState(() => getLocalMonthKey(new Date()).slice(0, 4))
  const [reportResult, setReportResult] = useState<{
    key: string
    retry: number
    orders: MonthlyReportOrder[]
    error: string
  } | null>(null)
  const [currentMonthResult, setCurrentMonthResult] = useState<{
    month: string
    orders: MonthlyReportOrder[]
    error: string
  } | null>(null)
  const [downloadError, setDownloadError] = useState('')
  const [generated, setGenerated] = useState(false)
  const [retry, setRetry] = useState(0)
  const monthPickerRef = useRef<HTMLDivElement>(null)
  const monthPickerTriggerRef = useRef<HTMLButtonElement>(null)
  const rangeInvalid = reportMode === 'range' && (!startDate || !endDate || startDate > endDate)
  const reportKey = reportMode === 'month' ? `month:${month}` : `range:${startDate}:${endDate}`
  const reportQuery = reportMode === 'month'
    ? `month=${encodeURIComponent(month)}`
    : `startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`
  const reportPeriodLabel = reportMode === 'month'
    ? monthLabel(month)
    : `${startDate} – ${endDate}`
  const currentReport = reportResult?.key === reportKey && reportResult.retry === retry ? reportResult : null
  const orders = currentReport?.orders ?? emptyOrders
  const loading = !rangeInvalid && currentReport === null
  const error = (rangeInvalid ? 'The start date must be on or before the end date.' : currentReport?.error) || downloadError
  const reportData = useMemo(
    () => reportMode === 'month'
      ? getMonthlyReportData(orders, month)
      : getDateRangeReportData(orders, startDate, endDate),
    [orders, reportMode, month, startDate, endDate],
  )
  const employeeTotals = useMemo(
    () => getEmployeeReportTotals(reportData.orders),
    [reportData.orders],
  )
  const reportDataAvailable = !loading && !rangeInvalid && !currentReport?.error
  const currentMonthKey = todayKey.slice(0, 7)
  const isCurrentMonthSelected = reportMode === 'month' && month === currentMonthKey
  const cachedCurrentMonthOrders = currentMonthResult?.month === currentMonthKey && !currentMonthResult.error
    ? currentMonthResult.orders
    : null
  const currentMonthOrders = cachedCurrentMonthOrders
    ?? (isCurrentMonthSelected && reportDataAvailable ? reportData.orders : null)
  const currentMonthError = currentMonthOrders
    ? ''
    : currentMonthResult?.month === currentMonthKey
      ? currentMonthResult.error
      : isCurrentMonthSelected
        ? currentReport?.error ?? ''
        : ''
  const currentMonthLoading = !currentMonthOrders && !currentMonthError
  const currentMonthQuantity = currentMonthOrders
    ? getMonthlyReportData(currentMonthOrders, currentMonthKey).quantityTotal
    : null
  const todayIncluded = reportMode === 'month'
    ? month === todayKey.slice(0, 7)
    : startDate <= todayKey && todayKey <= endDate
  const todayOrders = reportData.orders.filter((order) => getLocalDateKey(order.created_at) === todayKey)
  const todayQuantity = todayOrders.reduce((total, order) => total + (order.quantity ?? 0), 0)
  const noOrders = !loading && !error && !rangeInvalid && reportData.orders.length === 0

  useEffect(() => {
    if (!monthPickerOpen) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !monthPickerRef.current?.contains(event.target)) {
        setMonthPickerOpen(false)
      }
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMonthPickerOpen(false)
        monthPickerTriggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [monthPickerOpen])

  useEffect(() => {
    if (rangeInvalid) return
    let active = true
    let requestPending = false
    const loadReport = async () => {
      if (requestPending) return
      requestPending = true
      try {
        const { orders: reportOrders } = await apiRequest<{ orders: MonthlyReportOrder[] }>(
          `/api/monthly-report?${reportQuery}`,
          { cache: 'no-store' },
        )
        if (active) setReportResult({ key: reportKey, retry, orders: reportOrders, error: '' })
      } catch (requestError: unknown) {
        if (active) setReportResult({
          key: reportKey,
          retry,
          orders: [],
          error: requestError instanceof Error ? requestError.message : 'Unable to load this monthly report.',
        })
      } finally {
        requestPending = false
      }
    }
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void loadReport()
    }

    void loadReport()
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      active = false
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [reportKey, reportQuery, retry, rangeInvalid])

  useEffect(() => {
    let active = true
    const loadCurrentMonth = async () => {
      try {
        const { orders: currentOrders } = await apiRequest<{ orders: MonthlyReportOrder[] }>(
          `/api/monthly-report?month=${encodeURIComponent(currentMonthKey)}`,
          { cache: 'no-store' },
        )
        if (active) setCurrentMonthResult({ month: currentMonthKey, orders: currentOrders, error: '' })
      } catch (requestError: unknown) {
        if (active) setCurrentMonthResult({
          month: currentMonthKey,
          orders: [],
          error: requestError instanceof Error ? requestError.message : 'Unable to load this month’s total.',
        })
      }
    }
    void loadCurrentMonth()
    return () => {
      active = false
    }
  }, [currentMonthKey, retry])

  const generate = async () => {
    if (!canDownloadPdf) return
    try {
      const { downloadDateRangeReport, downloadMonthlyReport } = await import('../lib/reports')
      if (reportMode === 'month') {
        downloadMonthlyReport(orders, publicReportSettings, month)
      } else {
        downloadDateRangeReport(orders, publicReportSettings, startDate, endDate)
      }
      setGenerated(true)
    } catch (generationError) {
      setDownloadError(generationError instanceof Error ? generationError.message : 'Could not generate the monthly report.')
    }
  }

  const selectMonth = (value: string) => {
    setMonth(value)
    const year = Number(value.slice(0, 4))
    setPickerYear(year)
    setPickerYearText(String(year))
    setDownloadError('')
    setGenerated(false)
    setMonthPickerOpen(false)
  }

  const updateReportMode = (mode: 'month' | 'range') => {
    setReportMode(mode)
    setDownloadError('')
    setGenerated(false)
  }

  const updateDateRange = (field: 'start' | 'end', value: string) => {
    if (field === 'start') setStartDate(value)
    else setEndDate(value)
    setDownloadError('')
    setGenerated(false)
  }

  const updatePickerYear = (year: number) => {
    const boundedYear = Math.max(1000, Math.min(9999, year))
    setPickerYear(boundedYear)
    setPickerYearText(String(boundedYear))
  }

  const commitPickerYear = () => {
    const year = Number(pickerYearText)
    if (/^\d{4}$/.test(pickerYearText) && year >= 1000 && year <= 9999) {
      updatePickerYear(year)
    } else {
      setPickerYearText(String(pickerYear))
    }
  }

  return (
    <section className={tw("page-section")}>
      <div className={tw("page-heading")}>
        <div><p className={tw("eyebrow")}>PRINT-READY REGISTER</p><h1>Monthly reports</h1><p className={tw("page-description")}>{canDownloadPdf ? 'Create a PDF for the current month, another month, or a custom date range.' : 'View orders for the current month, another month, or a custom date range.'}</p></div>
      </div>
      <div className="report-summary-rail report-employee-summary-rail" role="region" aria-label={`Employee totals for ${reportPeriodLabel}`} tabIndex={0}>
        {loading ? (
          [0, 1, 2].map((item) => (
            <div className="report-summary-card report-summary-card--employee report-summary-card--loading" key={item} aria-hidden="true">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-12" />
            </div>
          ))
        ) : reportDataAvailable && employeeTotals.length ? (
          employeeTotals.map((total) => (
            <article className="report-summary-card report-summary-card--employee" key={total.employeeName}>
              <span title={total.employeeName}>{total.employeeName}</span>
              <strong>{total.quantityTotal ?? '—'}</strong>
            </article>
          ))
        ) : (
          <p className="report-summary-empty">
            {reportDataAvailable ? 'No employee orders in this period.' : 'Employee totals unavailable.'}
          </p>
        )}
      </div>
      <div className={tw("reports-layout")}>
        <div className={tw("panel report-generator")}>
          <div className={tw("report-generator-heading")}>
            <div className={tw("report-icon")}><FileText size={22} /></div>
            <div className={tw("report-generator-copy")}>
              <h2>{canDownloadPdf ? 'Generate a report' : 'Review a report'}</h2>
              <p>Includes employee names and order details for the selected period.</p>
            </div>
          </div>
          <div className={tw("field-group report-month-field")}>
            <label className="report-month-label" htmlFor="report-mode">Report period</label>
            <select
              id="report-mode"
              className={tw("select-input select-input--full")}
              value={reportMode}
              onChange={(event) => {
                if (event.target.value === 'month' || event.target.value === 'range') {
                  updateReportMode(event.target.value)
                }
              }}
            >
              <option value="month">Monthly</option>
              <option value="range">Custom date range</option>
            </select>
          </div>
          {reportMode === 'month' ? (
          <div className={tw("field-group report-month-field")}>
            <span className="report-month-label" id="report-month-label">Report month</span>
            <div className="month-picker" ref={monthPickerRef}>
              <button
                ref={monthPickerTriggerRef}
                id="report-month"
                type="button"
                className={tw("month-input-wrap month-picker-trigger")}
                aria-haspopup="dialog"
                aria-expanded={monthPickerOpen}
                aria-controls="report-month-picker"
                aria-labelledby="report-month-label report-month-value"
                onClick={() => {
                  if (!monthPickerOpen) {
                    const year = Number(month.slice(0, 4))
                    setPickerYear(year)
                    setPickerYearText(String(year))
                  }
                  setMonthPickerOpen((open) => !open)
                }}
              >
                <CalendarDays size={19} aria-hidden="true" />
                <span id="report-month-value">{month ? monthLabel(month) : 'Select a month'}</span>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              {monthPickerOpen && (
                <div className="month-picker-popover" id="report-month-picker" role="dialog" aria-label="Choose report month">
                  <div className="month-picker-year">
                    <button type="button" aria-label="Previous year" disabled={pickerYear <= 1000} onClick={() => updatePickerYear(pickerYear - 1)}>
                      <ChevronLeft size={17} />
                    </button>
                    <input
                      className="month-picker-year-input"
                      type="number"
                      min="1000"
                      max="9999"
                      step="1"
                      value={pickerYearText}
                      aria-label="Report year"
                      onChange={(event) => {
                        const value = event.target.value
                        setPickerYearText(value)
                        if (/^\d{4}$/.test(value)) updatePickerYear(Number(value))
                      }}
                      onBlur={commitPickerYear}
                    />
                    <button type="button" aria-label="Next year" disabled={pickerYear >= 9999} onClick={() => updatePickerYear(pickerYear + 1)}>
                      <ChevronRight size={17} />
                    </button>
                  </div>
                  <div className="month-picker-grid" role="group" aria-label={`${pickerYear} months`}>
                    {monthOptions.map((option) => {
                      const monthValue = `${pickerYear}-${option.value}`
                      return (
                        <button
                          key={option.value}
                          type="button"
                          className={month === monthValue ? 'month-picker-option is-selected' : 'month-picker-option'}
                          aria-pressed={month === monthValue}
                          onClick={() => selectMonth(monthValue)}
                        >
                          {option.label}
                        </button>
                      )
                    })}
                  </div>
                  <div className="month-picker-footer">
                    <button type="button" onClick={() => selectMonth(getLocalMonthKey(new Date()))}>This month</button>
                  </div>
                </div>
              )}
            </div>
          </div>
          ) : (
            <div className="report-date-range-fields">
              <div className={tw("field-group")}>
                <label htmlFor="report-start-date">Start date</label>
                <input
                  id="report-start-date"
                  className={tw("text-input")}
                  type="date"
                  value={startDate}
                  onChange={(event) => updateDateRange('start', event.target.value)}
                />
              </div>
              <div className={tw("field-group")}>
                <label htmlFor="report-end-date">End date</label>
                <input
                  id="report-end-date"
                  className={tw("text-input")}
                  type="date"
                  value={endDate}
                  onChange={(event) => updateDateRange('end', event.target.value)}
                />
              </div>
            </div>
          )}
          <div className={tw("report-preview")} aria-busy={loading}>
            <div><span>Report period</span><strong>{reportPeriodLabel}</strong></div>
            {noOrders ? (
              <div className="report-preview-empty" role="status">
                <Info size={16} aria-hidden="true" /> No orders found for {reportPeriodLabel}.
              </div>
            ) : (
              <>
                <div><span>Unique employee names</span>{loading ? <Skeleton className="h-4 max-[900px]:h-3 w-full" /> : <strong>{reportData.uniqueCustomers}</strong>}</div>
                {(loading || reportData.hasQuantity) && <div><span>Total orders</span>{loading ? <Skeleton className="h-4 max-[900px]:h-3 w-full" /> : <strong>{reportData.quantityTotal}</strong>}</div>}
              </>
            )}
          </div>
          {error && <div className={tw("error-banner")} role="alert"><Info size={17} /><span>{error}</span>{currentReport?.error && <button className={tw("button button-small button-secondary")} onClick={() => { setDownloadError(''); setRetry((value) => value + 1) }}>Retry</button>}</div>}
          {canDownloadPdf ? (
            <>
              <button className={tw("button button-secondary button-large report-download")} onClick={() => void generate()} disabled={loading || Boolean(error) || noOrders}>
                <Download size={18} /> Download PDF report
              </button>
              {generated && <div className={tw("inline-success")}><Info size={15} /> Your PDF is ready. Check your downloads.</div>}
            </>
          ) : (
            <p className={tw("field-hint")} role="note">PDF downloads are available to administrators only.</p>
          )}
        </div>
        <div className="report-order-column">
          <div className="report-summary-stack" role="region" aria-label={`Today and current-month totals for ${monthLabel(currentMonthKey)}`}>
            <article className="report-summary-card report-summary-card--today">
              <div className="report-summary-card-copy">
                <span>Today&apos;s quantity</span>
                {!loading && reportDataAvailable && !todayIncluded && <small>Outside selected period</small>}
              </div>
              {loading
                ? <Skeleton className="h-6 w-16" />
                : <strong>{reportDataAvailable && todayIncluded ? todayQuantity : '—'}</strong>}
            </article>
            <article className="report-summary-card report-summary-card--total">
              <div className="report-summary-card-copy">
                <span>So far this month</span>
                {currentMonthError && <small>Current month total unavailable</small>}
              </div>
              {currentMonthLoading
                ? <Skeleton className="h-6 w-16" />
                : <strong>{currentMonthQuantity ?? '—'}</strong>}
            </article>
          </div>
          <aside className={tw("panel report-info")} aria-labelledby="monthly-order-list-title">
            <div className="report-order-header">
              <div>
                <p className={tw("eyebrow")}>{reportMode === 'month' ? 'ORDERS THIS MONTH' : 'ORDERS IN THIS PERIOD'}</p>
                <h2 id="monthly-order-list-title">{reportPeriodLabel}</h2>
              </div>
              <span className="report-order-count">
                {loading ? 'Loading' : reportData.quantityTotal} {reportData.quantityTotal === 1 ? 'order' : 'orders'}
              </span>
            </div>
            <div
              className="report-order-scroll"
              role="region"
              aria-label={`Orders for ${reportPeriodLabel}`}
              aria-busy={loading}
              tabIndex={0}
            >
              {loading ? (
                <p className="report-order-empty" role="status">Loading this report&apos;s orders…</p>
              ) : currentReport?.error ? (
                <p className="report-order-empty">Orders couldn&apos;t be loaded.</p>
              ) : reportData.orders.length ? (
                <ol className="report-order-list">
                  {reportData.orders.slice().reverse().map((order) => (
                    <li className="report-order-item" key={order.id}>
                      <div className="report-order-details">
                        <strong>{order.customer_name}</strong>
                        <time dateTime={order.created_at}>{formatDate(order.created_at)} IST · {formatTime(order.created_at)}</time>
                      </div>
                      <span className="report-order-quantity">{order.quantity ?? '—'}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="report-order-empty">No orders recorded for this report period.</p>
              )}
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}
