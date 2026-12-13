import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CalendarDays, Check, ClipboardList, Download, Pencil, UsersRound, X } from 'lucide-react'
import type { Customer, DailyDashboardOrder, MonthlyReportOrder, Page, PublicDailySummary } from '../types'
import { capitalizeFirst, formatDate, formatTime, getLocalDateKey, getLocalMonthKey } from '../lib/format'
import { publicReportSettings } from '../lib/reportSettings'
import { apiRequest } from '../lib/api'
import OrderComposer from './OrderComposer'
import Skeleton from './Skeleton'

import { tw } from '../lib/tailwindStyles'
type Props = {
  customers: Customer[]
  orders: DailyDashboardOrder[]
  submitting?: boolean
  canDownloadPdf?: boolean
  onCreateCustomer?: (name: string) => Promise<Customer | null>
  onRenameCustomer?: (customerId: string, name: string) => Promise<boolean>
  onCreateOrder?: (customer: Customer, quantity: string, orderDate: string) => Promise<boolean>
  addingEmployeeName?: boolean
  onAddingEmployeeNameChange?: (adding: boolean) => void
  onNavigate?: (page: Extract<Page, 'Order History' | 'Monthly Reports'>) => void
  showNavigation?: boolean
  readOnly?: boolean
  loading?: boolean
  unavailable?: boolean
  summary?: PublicDailySummary
}

type DashboardDialog = 'clients' | 'today-orders' | null

export default function DashboardView(props: Props) {
  const [now] = useState(() => new Date())
  const [activeDialog, setActiveDialog] = useState<DashboardDialog>(null)
  const [editingCustomerId, setEditingCustomerId] = useState<string | null>(null)
  const [editingCustomerName, setEditingCustomerName] = useState('')
  const [savingCustomerName, setSavingCustomerName] = useState(false)
  const [customerRenameError, setCustomerRenameError] = useState('')
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [pdfGenerated, setPdfGenerated] = useState(false)
  const [pdfError, setPdfError] = useState('')
  const detailsDialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = detailsDialogRef.current
    if (!dialog) return
    if (activeDialog && !dialog.open) dialog.showModal()
    else if (!activeDialog && dialog.open) dialog.close()
  }, [activeDialog])

  const calculatedSummary = useMemo(() => {
    const todayKey = getLocalDateKey(now)
    const monthKey = todayKey.slice(0, 7)
    let todayQuantity = 0
    let monthQuantity = 0

    for (const order of props.orders) {
      const orderDate = getLocalDateKey(order.created_at)
      if (orderDate === todayKey) todayQuantity += order.quantity ?? 0
      if (orderDate.startsWith(monthKey)) monthQuantity += order.quantity ?? 0
    }
    const recentOrders = props.orders
      .filter((order) => getLocalDateKey(order.created_at).startsWith(monthKey))
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))

    return {
      todayQuantity,
      monthQuantity,
      recentOrders,
    }
  }, [now, props.orders])
  const dataUnavailable = props.loading || props.unavailable
  const todayQuantity = dataUnavailable ? '—' : (props.summary?.todayQuantity ?? calculatedSummary.todayQuantity)
  const monthQuantity = dataUnavailable ? '—' : (props.summary?.monthQuantity ?? calculatedSummary.monthQuantity)
  const clientCount = dataUnavailable ? '—' : (props.summary?.clientCount ?? props.customers.length)
  const recentOrders = dataUnavailable ? [] : (props.summary?.recentOrders ?? calculatedSummary.recentOrders)
  const todayOrders = dataUnavailable
    ? []
    : (props.summary?.todayOrders ?? props.orders.filter((order) => getLocalDateKey(order.created_at) === getLocalDateKey(now)))
  const clientNames = props.summary?.clientNames ?? props.customers.map((customer) => customer.name).sort((a, b) => a.localeCompare(b))
  const canManageOrders = !props.readOnly && props.onCreateCustomer && props.onCreateOrder && props.onAddingEmployeeNameChange
  const downloadCurrentMonthPdf = async () => {
    if (!props.canDownloadPdf || downloadingPdf) return
    const month = getLocalMonthKey(now)
    setDownloadingPdf(true)
    setPdfGenerated(false)
    setPdfError('')
    try {
      const { orders: reportOrders } = await apiRequest<{ orders: MonthlyReportOrder[] }>(
        `/api/monthly-report?month=${encodeURIComponent(month)}`,
      )
      const { downloadMonthlyReport } = await import('../lib/reports')
      downloadMonthlyReport(reportOrders, publicReportSettings, month)
      setPdfGenerated(true)
    } catch (error) {
      setPdfError(error instanceof Error ? error.message : 'Could not generate the monthly PDF.')
    } finally {
      setDownloadingPdf(false)
    }
  }

  const showTodayOrders = () => {
    setActiveDialog('today-orders')
  }

  const saveCustomerName = async (event: React.FormEvent<HTMLFormElement>, customer: Customer) => {
    event.preventDefault()
    if (!props.onRenameCustomer) return
    const name = capitalizeFirst(editingCustomerName)
    if (!name) return
    setSavingCustomerName(true)
    setCustomerRenameError('')
    try {
      if (await props.onRenameCustomer(customer.id, name)) {
        setEditingCustomerId(null)
        setEditingCustomerName('')
      } else {
        setCustomerRenameError('Could not update this employee name. Check for duplicate names and try again.')
      }
    } finally {
      setSavingCustomerName(false)
    }
  }

  return (
    <section className={tw("page-section")}>
      {(props.readOnly || props.showNavigation !== false) && (
        <div className={tw("page-heading dashboard-heading")}>
          <div>
            {props.readOnly && <h1>Order reports</h1>}
            {props.readOnly && <p className={tw("page-description")}>Today’s activity and recent orders across all accounts.</p>}
          </div>
          <div className={tw("dashboard-actions")}>
            {props.showNavigation !== false && (
              <button className={tw("button button-secondary")} onClick={() => props.onNavigate?.('Monthly Reports')}>
                <CalendarDays size={17} /> Monthly report
              </button>
            )}
          </div>
        </div>
      )}

      {props.readOnly && (
      <div className={tw("stat-grid")}>
        {props.readOnly && (
          <button
            type="button"
            className={tw("panel stat-card stat-card--interactive")}
            aria-haspopup="dialog"
            aria-controls="dashboard-detail-modal"
            onClick={showTodayOrders}
          >
            <span className={tw("stat-card-top")}><span>Quantity today</span><span className={tw("stat-icon stat-icon--green")}><ClipboardList size={18} /></span></span>
            <strong>{props.loading ? <Skeleton className="mt-1 h-6 w-24 max-w-full" /> : todayQuantity}</strong>
            {props.loading ? (
              <Skeleton className="mt-auto h-8 w-full rounded-md" />
            ) : (
              <span className={tw("text-button stat-card-action")}>View orders <ArrowRight size={14} aria-hidden="true" /></span>
            )}
          </button>
        )}
        <article className={tw("panel stat-card stat-card--month")}>
          <div className={tw("stat-card-top")}><span>{props.readOnly ? 'Quantity this month' : 'So far this month'}</span><span className={tw("stat-icon stat-icon--orange")}><CalendarDays size={18} /></span></div>
          <strong>{props.loading ? <Skeleton className="mt-1 h-6 w-24 max-w-full" /> : monthQuantity}</strong>
          <div className={tw("stat-card-bottom")}>
            {props.readOnly && <span className={tw("stat-caption")}>Quantity recorded this month</span>}
            {props.loading ? (
              <Skeleton className="h-8 w-full rounded-md" />
            ) : props.canDownloadPdf ? (
              <button className={tw("text-button stat-card-action")} onClick={() => void downloadCurrentMonthPdf()} disabled={downloadingPdf}>
                <Download size={14} /> {downloadingPdf ? 'Preparing…' : pdfGenerated ? 'PDF ready' : 'Get PDF'}
              </button>
            ) : null}
          </div>
          {pdfError && <span className={tw("stat-card-error")} role="alert">{pdfError}</span>}
        </article>
        {props.readOnly && (
          <button
            type="button"
            className={tw("panel stat-card stat-card--interactive")}
            aria-haspopup="dialog"
            aria-controls="dashboard-detail-modal"
            onClick={() => setActiveDialog('clients')}
          >
            <span className={tw("stat-card-top")}><span>Employee names</span><span className={tw("stat-icon stat-icon--blue")}><UsersRound size={18} /></span></span>
            <strong>{props.loading ? <Skeleton className="mt-1 h-6 w-24 max-w-full" /> : clientCount}</strong>
            <div className={tw("stat-card-bottom")}>
              <span className={tw("stat-caption")}>Registered employee names</span>
              {props.loading ? (
                <Skeleton className="h-8 w-full rounded-md" />
              ) : (
                <span className={tw("text-button stat-card-action")}>View employee names <ArrowRight size={14} aria-hidden="true" /></span>
              )}
            </div>
          </button>
        )}
      </div>
      )}
      <dialog
        ref={detailsDialogRef}
        className={tw("dashboard-modal")}
        id="dashboard-detail-modal"
        aria-labelledby={activeDialog === 'today-orders' ? 'today-orders-title' : 'registered-client-title'}
        onClose={() => {
          setActiveDialog(null)
          setEditingCustomerId(null)
          setCustomerRenameError('')
        }}
        onCancel={(event) => {
          event.preventDefault()
          setActiveDialog(null)
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <div className={tw("dashboard-modal__panel")}>
          <div className={tw("dashboard-modal__header")}>
            <h2 id={activeDialog === 'today-orders' ? 'today-orders-title' : 'registered-client-title'}>
              {activeDialog === 'today-orders' ? 'Today’s orders' : 'Registered employee names'}
            </h2>
            <button type="button" className={tw("icon-button")} aria-label="Close dialog" onClick={() => setActiveDialog(null)}>
              <X size={18} />
            </button>
          </div>
          <div className={tw("dashboard-modal__body")}>
            {activeDialog === 'clients' ? (
              props.loading ? (
                <ul className={tw("client-name-list")} role="status" aria-label="Loading employee names">
                  {[0, 1, 2].map((item) => <li key={item}><Skeleton className="h-4 w-36 max-w-full" /></li>)}
                </ul>
              ) : props.unavailable ? (
                <p>Employee names are unavailable.</p>
              ) : props.onRenameCustomer && props.customers.length ? (
                <ul className={tw("client-name-list")}>
                  {props.customers.map((customer) => (
                    <li key={customer.id}>
                      {editingCustomerId === customer.id ? (
                        <form className={tw("client-name-edit")} onSubmit={(event) => void saveCustomerName(event, customer)}>
                          <input
                            className={tw("text-input text-input--small")}
                            aria-label={`Employee name for ${customer.name}`}
                            value={editingCustomerName}
                            onChange={(event) => setEditingCustomerName(event.target.value)}
                            maxLength={160}
                            required
                            autoFocus
                          />
                          <button className={tw("icon-button icon-button--green")} aria-label="Save employee name" disabled={savingCustomerName || !editingCustomerName.trim()}><Check size={16} /></button>
                          <button type="button" className={tw("icon-button")} aria-label="Cancel edit" disabled={savingCustomerName} onClick={() => { setEditingCustomerId(null); setCustomerRenameError('') }}><X size={16} /></button>
                        </form>
                      ) : (
                        <div className={tw("client-name-row")}>
                          <span>{capitalizeFirst(customer.name)}</span>
                          <button
                            type="button"
                            className={tw("icon-button")}
                            title="Edit employee name"
                            aria-label={`Edit ${customer.name}`}
                            onClick={() => {
                              setEditingCustomerId(customer.id)
                              setEditingCustomerName(customer.name)
                              setCustomerRenameError('')
                            }}
                          >
                            <Pencil size={15} />
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : clientNames.length ? (
                <ul className={tw("client-name-list")}>{clientNames.map((name, index) => <li key={`${name}-${index}`}>{capitalizeFirst(name)}</li>)}</ul>
              ) : (
                <p>No employee names added yet.</p>
              )
            ) : props.loading ? (
              <ul className={tw("today-order-list")} role="status" aria-label="Loading today’s orders">
                {[0, 1, 2].map((item) => (
                  <li key={item}>
                    <div className={tw("today-order-details")}>
                      <Skeleton className="h-4 w-32 max-w-full" />
                      <Skeleton className="h-3 w-16 shrink-0" />
                    </div>
                    <Skeleton className="h-7 w-9 shrink-0 rounded-full" />
                  </li>
                ))}
              </ul>
            ) : props.unavailable ? (
              <p>Today’s orders are unavailable.</p>
            ) : todayOrders.length ? (
              <ul className={tw("today-order-list")}>
                {todayOrders.map((order) => (
                  <li key={order.id}>
                    <div className={tw("today-order-details")}>
                      <strong>{order.customer_name}</strong>
                      <time className={tw("today-order-time")} dateTime={order.created_at}>
                        {formatTime(order.created_at)}
                      </time>
                    </div>
                    {order.quantity !== null && (
                      <span className={tw("today-order-quantity")} aria-label={`Quantity ${order.quantity}`}>
                        × {order.quantity}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No orders recorded today.</p>
            )}
            {activeDialog === 'clients' && customerRenameError && (
              <p className={tw("client-rename-error")} role="alert">{customerRenameError}</p>
            )}
          </div>
        </div>
      </dialog>

      <div className={tw(`dashboard-columns ${props.readOnly ? 'dashboard-columns--read-only' : 'dashboard-columns--admin-entry'}`)}>
        {canManageOrders && props.onCreateCustomer && props.onCreateOrder && props.onAddingEmployeeNameChange && (
          <div className="admin-order-entry">
            <div className="admin-order-entry__tools">
              <span className="admin-order-entry__month" aria-label={`Total quantity so far this month: ${monthQuantity}`}>
                <CalendarDays size={14} aria-hidden="true" />
                <span>So far this month</span>
                <strong>{monthQuantity}</strong>
              </span>
              {props.canDownloadPdf && (
                <div className="admin-order-entry__pdf">
                  <button
                    type="button"
                    className="admin-order-entry__pdf-button"
                    onClick={() => void downloadCurrentMonthPdf()}
                    disabled={downloadingPdf}
                  >
                    <Download size={13} aria-hidden="true" />
                    {downloadingPdf ? 'Preparing…' : pdfGenerated ? 'PDF ready' : 'Get PDF'}
                  </button>
                  {pdfError && <span className="admin-order-entry__pdf-error" role="alert">{pdfError}</span>}
                </div>
              )}
            </div>
            <OrderComposer
              compact
              customers={props.customers}
              submitting={props.submitting ?? false}
              addingCustomer={props.addingEmployeeName ?? false}
              onAddingCustomerChange={props.onAddingEmployeeNameChange}
              onCreateCustomer={props.onCreateCustomer}
              onCreateOrder={props.onCreateOrder}
            />
          </div>
        )}
        {props.readOnly && (
          <section className={tw("panel recent-panel")}>
            <div className={tw("section-title-row")}>
              <div><h2>Recent orders</h2><p>This month&apos;s orders, newest first.</p></div>
              {props.showNavigation !== false && <button className={tw("text-button")} onClick={() => props.onNavigate?.('Order History')}>View all <ArrowRight size={15} /></button>}
            </div>
            {props.loading ? (
              <div className={tw("recent-list")} role="status" aria-label="Loading recent orders">
                {[0, 1, 2].map((item) => (
                  <div className={tw("recent-item")} key={item}>
                    <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <Skeleton className="h-3 w-32 max-w-full" />
                      <Skeleton className="h-3 w-44 max-w-full" />
                    </div>
                    <Skeleton className="h-5 w-8 shrink-0" />
                  </div>
                ))}
              </div>
            ) : props.unavailable ? (
              <div className={tw("empty-recent")}><span>Daily orders are unavailable.</span></div>
            ) : recentOrders.length ? (
              <div className={tw("recent-list")} role="region" aria-label="Recent orders this month" tabIndex={0}>
                {recentOrders.map((order) => (
                  <div className={tw("recent-item")} key={order.id}>
                    <div className={tw("recent-avatar")}>{order.customer_name.slice(0, 1).toUpperCase()}</div>
                    <div className={tw("recent-main")}>
                      <strong>{order.customer_name}</strong>
                      <span>{formatDate(order.created_at)} · {formatTime(order.created_at)}</span>
                    </div>
                    {order.quantity !== null && <span className={tw("quantity-badge")}>× {order.quantity}</span>}
                  </div>
                ))}
              </div>
            ) : (
              <div className={tw("empty-recent")}><ClipboardList size={24} /><span>No orders recorded yet</span><small>Your new orders will appear here.</small></div>
            )}
          </section>
        )}
      </div>
    </section>
  )
}
