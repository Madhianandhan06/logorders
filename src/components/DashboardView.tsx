import { useState } from 'react'
import { ArrowRight, CalendarDays, ClipboardList, UsersRound } from 'lucide-react'
import type { Customer, Employee, GarlandOrder } from '../types'
import { formatDate, formatTime, getLocalDateKey, getLocalMonthKey } from '../lib/format'
import OrderComposer from './OrderComposer'

type Props = {
  customers: Customer[]
  employees: Employee[]
  orders: GarlandOrder[]
  submitting: boolean
  onCreateCustomer: (name: string) => Promise<Customer | null>
  onAddEmployee: (customerId: string, name: string) => Promise<Employee | null>
  onCreateOrder: (customer: Customer, employeeName: string, quantity: string, notes: string) => Promise<boolean>
  onNavigate: (page: 'Customers' | 'Order History' | 'Monthly Reports' | 'Settings') => void
}

export default function DashboardView(props: Props) {
  const [now] = useState(() => new Date())
  const todayCount = props.orders.filter((order) => getLocalDateKey(order.created_at) === getLocalDateKey(now)).length
  const monthCount = props.orders.filter((order) => getLocalMonthKey(order.created_at) === getLocalMonthKey(now)).length
  const recentOrders = [...props.orders].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5)

  return (
    <section className="page-section">
      <div className="page-heading dashboard-heading">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Good day<span className="heading-period">.</span></h1>
          <p className="page-description">Here’s how your garland orders are looking today.</p>
        </div>
        <button className="button button-secondary" onClick={() => props.onNavigate('Monthly Reports')}>
          <CalendarDays size={17} /> Monthly report
        </button>
      </div>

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
          <div className="stat-card-top"><span>Showrooms</span><span className="stat-icon stat-icon--blue"><UsersRound size={18} /></span></div>
          <strong>{props.customers.length}</strong>
          <span className="stat-caption">Registered customers</span>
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
            <div><h2>Recent orders</h2><p>Your latest showroom requests.</p></div>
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
