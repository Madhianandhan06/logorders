'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertCircle, Flower2, Plus, Trash2, X } from 'lucide-react'
import AuthView from './components/AuthView'
import DashboardSkeleton from './components/DashboardSkeleton'
import DashboardView from './components/DashboardView'
import OrderHistoryView from './components/OrderHistoryView'
import SiteDateTime from './components/SiteDateTime'
import { ApiError, apiRequest } from './lib/api'
import { capitalizeFirst } from './lib/format'
import type { Customer, GarlandOrder, UserRole } from './types'

import { tw } from './lib/tailwindStyles'
type SessionUser = { id: string; email: string; role: UserRole }
type WorkspaceData = {
  customers: Customer[]
  orders: GarlandOrder[]
}
type EditableOrder = Pick<GarlandOrder, 'customer_id' | 'customer_name' | 'employee_name' | 'quantity' | 'notes'>

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

export default function AdminApp() {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authBusy, setAuthBusy] = useState(false)
  const [authNotice, setAuthNotice] = useState('')
  const [customers, setCustomers] = useState<Customer[]>([])
  const [orders, setOrders] = useState<GarlandOrder[]>([])
  const [addingEmployeeName, setAddingEmployeeName] = useState(false)
  const [dataState, setDataState] = useState<{ userId: string; retry: number; error: string } | null>(null)
  const [retry, setRetry] = useState(0)
  const [actionError, setActionError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [adminView, setAdminView] = useState<'entry' | 'history'>('entry')
  const currentDataState = user && dataState?.userId === user.id && dataState.retry === retry ? dataState : null
  const loadingData = currentDataState === null
  const dataError = currentDataState?.error ?? ''

  useEffect(() => {
    let active = true
    void apiRequest<{ user: SessionUser }>('/api/auth/me')
      .then(({ user: currentUser }) => {
        if (active) setUser(currentUser)
      })
      .catch((error: unknown) => {
        if (active && (!(error instanceof ApiError) || error.status !== 401)) {
          setAuthNotice(errorMessage(error, 'Could not connect to the server.'))
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!user || user.role !== 'admin') return
    let active = true
    let requestPending = false
    const loadWorkspace = async () => {
      if (requestPending) return
      requestPending = true
      try {
        const data = await apiRequest<WorkspaceData>('/api/data', { cache: 'no-store' })
        if (!active) return
        setCustomers(data.customers)
        setOrders(data.orders)
        setDataState({ userId: user.id, retry, error: '' })
      } catch (error: unknown) {
        if (!active) return
        setDataState({ userId: user.id, retry, error: errorMessage(error, 'Unable to load records.') })
      } finally {
        requestPending = false
      }
    }
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void loadWorkspace()
    }

    void loadWorkspace()
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      active = false
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [user, retry])

  const signIn = async (email: string, password: string) => {
    setAuthBusy(true)
    setAuthNotice('')
    try {
      const { user: signedInUser } = await apiRequest<{ user: SessionUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      setUser(signedInUser)
    } catch (error) {
      setAuthNotice(errorMessage(error, 'Could not sign in.'))
    } finally {
      setAuthBusy(false)
    }
  }

  const clearWorkspace = () => {
    setUser(null)
    setCustomers([])
    setOrders([])
    setAddingEmployeeName(false)
    setDataState(null)
    setActionError('')
  }

  const signOut = async () => {
    try {
      await apiRequest<{ success: boolean }>('/api/auth/logout', { method: 'POST' })
      clearWorkspace()
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearWorkspace()
        return
      }
      setActionError(errorMessage(error, 'Could not sign out.'))
    }
  }

  const createCustomer = useCallback(async (name: string): Promise<Customer | null> => {
    setActionError('')
    try {
      const { customer } = await apiRequest<{ customer: Customer }>('/api/customers', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim() }),
      })
      setCustomers((current) => [...current, customer].sort((a, b) => a.name.localeCompare(b.name)))
      return customer
    } catch (error) {
      setActionError(errorMessage(error, 'Could not save this employee name.'))
      return null
    }
  }, [])

  const renameCustomer = useCallback(async (customerId: string, name: string): Promise<boolean> => {
    const normalizedName = capitalizeFirst(name)
    if (!normalizedName) return false
    setActionError('')
    try {
      await apiRequest<{ success: boolean }>(`/api/customers/${customerId}`, {
        method: 'PATCH',
        body: JSON.stringify({ name: normalizedName }),
      })
      setCustomers((current) => current
        .map((customer) => customer.id === customerId ? { ...customer, name: normalizedName } : customer)
        .sort((a, b) => a.name.localeCompare(b.name)))
      setOrders((current) => current.map((order) => order.customer_id === customerId
        ? { ...order, customer_name: normalizedName }
        : order))
      return true
    } catch (error) {
      setActionError(errorMessage(error, 'Could not update this employee name.'))
      return false
    }
  }, [])

  const createOrder = useCallback(async (
    customer: Customer,
    quantity: string,
    orderDate: string,
  ): Promise<boolean> => {
    setSubmitting(true)
    setActionError('')
    try {
      const parsedQuantity = quantity.trim() ? Number(quantity) : null
      if (parsedQuantity !== null && (!Number.isInteger(parsedQuantity) || parsedQuantity < 1)) {
        throw new Error('Quantity must be a whole number greater than zero.')
      }
      const { order } = await apiRequest<{ order: GarlandOrder }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customer_id: customer.id,
          quantity: parsedQuantity,
          order_date: orderDate,
        }),
      })
      setOrders((current) => [order, ...current])
      return true
    } catch (error) {
      setActionError(errorMessage(error, 'Could not save this order.'))
      return false
    } finally {
      setSubmitting(false)
    }
  }, [])

  const updateOrder = useCallback(async (orderId: string, changes: EditableOrder): Promise<boolean> => {
    setActionError('')
    try {
      await apiRequest<{ success: boolean }>(`/api/orders/${orderId}`, {
        method: 'PATCH',
        body: JSON.stringify(changes),
      })
      setOrders((current) => current.map((order) => order.id === orderId ? { ...order, ...changes } : order))
      return true
    } catch (error) {
      setActionError(errorMessage(error, 'Could not update this order.'))
      return false
    }
  }, [])

  const deleteOrder = useCallback(async (order: GarlandOrder): Promise<boolean> => {
    setActionError('')
    try {
      await apiRequest<{ success: boolean }>(`/api/orders/${order.id}`, { method: 'DELETE' })
      setOrders((current) => current.filter((item) => item.id !== order.id))
      return true
    } catch (error) {
      setActionError(errorMessage(error, 'Could not delete this order.'))
      return false
    }
  }, [])

  const deleteOrders = useCallback(async (selectedOrders: GarlandOrder[]): Promise<boolean> => {
    setActionError('')
    try {
      const { deletedIds } = await apiRequest<{ success: boolean; deletedIds: string[] }>('/api/orders', {
        method: 'DELETE',
        body: JSON.stringify({ order_ids: selectedOrders.map((order) => order.id) }),
      })
      const deletedIdSet = new Set(deletedIds)
      setOrders((current) => current.filter((order) => !deletedIdSet.has(order.id)))
      return true
    } catch (error) {
      setActionError(errorMessage(error, 'Could not delete the selected orders.'))
      return false
    }
  }, [])

  if (authLoading) {
    return (
      <main className={tw("auth-page app-shell auth-loading-page")} data-theme="slate">
        <SiteDateTime standalone />
        <section className="auth-loading-state" role="status" aria-label="Checking administrator access">
          <div className="auth-loading-mark" aria-hidden="true"><Flower2 size={28} /></div>
          <p>Checking administrator access</p>
          <div className="auth-loading-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </section>
      </main>
    )
  }

  if (!user) {
    return (
      <AuthView
        busy={authBusy}
        notice={authNotice}
        onSignIn={signIn}
      />
    )
  }

  if (user.role !== 'admin') {
    return (
      <main className={tw("auth-page app-shell")} data-theme="slate">
        <SiteDateTime standalone accountAction={{ label: 'Sign out', onClick: () => void signOut() }} />
        <section className={tw("auth-card")}>
          <h1>Administrator access required</h1>
          <p className={tw("auth-intro")}>This account is not permitted to manage employee names or orders.</p>
          {actionError && <div className={tw("auth-notice")} role="alert">{actionError}</div>}
        </section>
      </main>
    )
  }

  return (
    <div className={tw("app-shell")} data-theme="slate">
      <main className={tw("main-area report-only-main admin-main")}>
        <header className={tw("topbar")}>
          <div className={tw("topbar-left")}>
            <div className={tw("brand-mark")}><Flower2 size={19} /></div>
            <strong>{adminView === 'entry' ? 'Admin order entry' : 'Order history'}</strong>
            {adminView === 'entry' && (
              <button
                type="button"
                className={tw("button button-secondary button-small admin-add-employee-button")}
                aria-expanded={addingEmployeeName}
                aria-controls="order-add-client-form"
                disabled={submitting}
                onClick={() => setAddingEmployeeName((value) => !value)}
              >
                {addingEmployeeName ? <X size={15} /> : <Plus size={15} />}
                {addingEmployeeName ? 'Hide' : 'Add employee'}
              </button>
            )}
          </div>
          <div className={tw("topbar-right")}>
            <div className={tw("admin-header-actions")}>
              <button
                type="button"
                className={tw("button button-secondary button-small")}
                onClick={() => {
                  if (adminView === 'entry') {
                    setAddingEmployeeName(false)
                    setAdminView('history')
                  } else {
                    setAdminView('entry')
                  }
                }}
              >
                {adminView === 'entry' ? <><Trash2 size={15} /> Manage / delete</> : 'Order entry'}
              </button>
              <Link className={tw("button button-secondary button-small")} href="/admin/reports">Reports</Link>
            </div>
            <SiteDateTime accountAction={{ label: 'Sign out', onClick: () => void signOut() }} />
          </div>
        </header>
        <div className={tw("content-area admin-content-area")}>
          {dataError && (
            <div className={tw("error-banner")} role="alert">
              <AlertCircle size={17} /><span>{dataError}</span>
              <button className={tw("button button-small button-secondary")} onClick={() => setRetry((value) => value + 1)}>Retry</button>
            </div>
          )}
          {actionError && <div className={tw("error-banner")} role="alert"><AlertCircle size={17} /><span>{actionError}</span></div>}
          {loadingData ? (
            <DashboardSkeleton />
          ) : !dataError && (adminView === 'entry' ? (
            <DashboardView
              customers={customers}
              orders={orders}
              submitting={submitting}
              canDownloadPdf
              addingEmployeeName={addingEmployeeName}
              onAddingEmployeeNameChange={setAddingEmployeeName}
              onCreateCustomer={createCustomer}
              onRenameCustomer={renameCustomer}
              onCreateOrder={createOrder}
              showNavigation={false}
            />
          ) : (
            <OrderHistoryView
              customers={customers}
              orders={orders}
              onUpdateOrder={updateOrder}
              onDeleteOrder={deleteOrder}
              onDeleteOrders={deleteOrders}
            />
          ))}
        </div>
      </main>
    </div>
  )
}
