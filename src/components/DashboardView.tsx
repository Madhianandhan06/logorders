import { useMemo, useState } from 'react'
import { ArrowRight, CalendarDays, Check, ClipboardList, Plus, UsersRound, X } from 'lucide-react'
import type { Customer, Employee, GarlandOrder, Page } from '../types'
import { formatDate, formatTime, getLocalDateKey } from '../lib/format'
import OrderComposer from './OrderComposer'

type Props = {
  customers: Customer[]
  employees: Employee[]
  orders: GarlandOrder[]
  submitting: boolean
  onCreateCustomer: (name: string) => Promise<Customer | null>
  onAddEmployee: (customerId: string, name: string) => Promise<Employee | null>
  onCreateOrder: (customer: Customer, employeeName: string, quantity: string, notes: string) => Promise<boolean>
  onNavigate: (page: Extract<Page, 'Order History' | 'Monthly Reports'>) => void
}

export default function DashboardView(props: Props) {
  const [now] = useState(() => new Date())
  const [addingClient, setAddingClient] = useState(false)
  const [clientName, setClientName] = useState('')
  const [savingClient, setSavingClient] = useState(false)
  const { todayCount, monthCount, recentOrders } = useMemo(() => {
    const todayKey = getLocalDateKey(now)
    const monthKey = todayKey.slice(0, 7)
    const recentOrders: GarlandOrder[] = []
    let todayCount = 0
    let monthCount = 0

    for (const order of props.orders) {
      const orderDate = getLocalDateKey(order.created_at)
      if (orderDate === todayKey) todayCount += 1
      if (orderDate.startsWith(monthKey)) monthCount += 1

      const recentIndex = recentOrders.findIndex(
        (recentOrder) => order.created_at.localeCompare(recentOrder.created_at) > 0,
      )
      if (recentIndex === -1) {
        if (recentOrders.length < 5) recentOrders.push(order)
      } else {
        recentOrders.splice(recentIndex, 0, order)
        if (recentOrders.length > 5) recentOrders.pop()
      }
    }

    return {
      todayCount,
      monthCount,
      recentOrders,
    }
  }, [now, props.orders])
  const existingClient = props.customers.some(
    (customer) => customer.name.trim().toLocaleLowerCase() === clientName.trim().toLocaleLowerCase(),
  )

  const addClient = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!clientName.trim() || existingClient) return
    setSavingClient(true)
    try {
      const customer = await props.onCreateCustomer(clientName.trim())
      if (!customer) return
      setClientName('')
      setAddingClient(false)
    } finally {
      setSavingClient(false)
    }
  }

  return (
    <section className="page-section">
      <div className="page-heading dashboard-heading">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Good day<span className="heading-period">.</span></h1>
          <p className="page-description">Here’s how your garland orders are looking today.</p>
        </div>
        <div className="dashboard-actions">
          <button className="button button-primary" onClick={() => setAddingClient((value) => !value)}>
            {addingClient ? <X size={16} /> : <Plus size={16} />} {addingClient ? 'Cancel' : 'Add client'}
          </button>
          <button className="button button-secondary" onClick={() => props.onNavigate('Monthly Reports')}>
            <CalendarDays size={17} /> Monthly report
          </button>
        </div>
      </div>

      {addingClient && (
        <form className="panel add-client-form" onSubmit={(event) => void addClient(event)}>
          <div className="field-group">
            <label htmlFor="dashboard-client-name">Client name <span className="required">*</span></label>
            <input
              id="dashboard-client-name"
              className="text-input"
              value={clientName}
              onChange={(event) => setClientName(event.target.value)}
              placeholder="Enter a client name"
              maxLength={160}
              required
              autoFocus
            />
            <span className="field-hint">
              {existingClient ? 'This client is already saved.' : 'The client will be saved to your account.'}
            </span>
          </div>
          <button type="submit" className="button button-primary" disabled={savingClient || !clientName.trim() || existingClient}>
            <Check size={16} /> {savingClient ? 'Saving…' : 'Save client'}
          </button>
        </form>
      )}

      <div className="stat-grid">
        <article className="panel stat-card">
          <div className="stat-card-top"><span>Orders today</span><span className="stat-icon stat-icon--green"><ClipboardList size={18} /></span></div>
          <strong>{todayCount}</strong>
          <span className="stat-caption">Based on India Standard Time</span>
        </article>
        <article className="panel stat-card">
          <div className="stat-card-top"><span>This month</span><span className="stat-icon stat-icon--orange"><CalendarDays size={18} /></span></div>
          <strong>{monthCount}</strong>
          <span className="stat-caption">Orders recorded this month</span>
        </article>
        <article className="panel stat-card">
          <div className="stat-card-top"><span>Clients</span><span className="stat-icon stat-icon--blue"><UsersRound size={18} /></span></div>
          <strong>{props.customers.length}</strong>
          <span className="stat-caption">Registered clients</span>
        </article>
      </div>

      <div className="dashboard-columns">
        <OrderComposer
          compact
          customers={props.customers}
          employees={props.employees}
          submitting={props.submitting}
          onCreateCustomer={props.onCreateCustomer}
          onAddEmployee={props.onAddEmployee}
          onCreateOrder={props.onCreateOrder}
        />
        <section className="panel recent-panel">
          <div className="section-title-row">
            <div><h2>Recent orders</h2><p>Your latest client requests.</p></div>
            <button className="text-button" onClick={() => props.onNavigate('Order History')}>View all <ArrowRight size={15} /></button>
          </div>
          {recentOrders.length ? (
            <div className="recent-list">
              {recentOrders.map((order) => (
                <div className="recent-item" key={order.id}>
                  <div className="recent-avatar">{order.customer_name.slice(0, 1).toUpperCase()}</div>
                  <div className="recent-main">
                    <strong>{order.customer_name}</strong>
                    <span>{formatDate(order.created_at)} · {formatTime(order.created_at)}</span>
                  </div>
                  {order.quantity !== null && <span className="quantity-badge">× {order.quantity}</span>}
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-recent"><ClipboardList size={24} /><span>No orders recorded yet</span><small>Your new orders will appear here.</small></div>
          )}
        </section>
      </div>
    </section>
  )
}
