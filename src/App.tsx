'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, CalendarDays, Check, ChevronLeft, Flower2, LayoutDashboard, LogOut, Menu, Plus, Settings, ShieldCheck, Users, X } from 'lucide-react'
import AdminView from './components/AdminView'
import AuthView from './components/AuthView'
import CustomersView from './components/CustomersView'
import DashboardView from './components/DashboardView'
import OrderComposer from './components/OrderComposer'
import OrderHistoryView from './components/OrderHistoryView'
import ReportsView from './components/ReportsView'
import SettingsView from './components/SettingsView'
import { ApiError, apiRequest } from './lib/api'
import type { AdminAccount, AppSettings, Customer, Employee, GarlandOrder, Page, UserRole } from './types'

const defaultSettings = (userId: string): AppSettings => ({
  user_id: userId,
  business_name: 'Garland Orders',
  business_address: '',
  business_phone: '',
  report_title: 'Monthly Garland Order Report',
})

type SessionUser = { id: string; email: string; role: UserRole }

const navItems: { page: Page; icon: typeof LayoutDashboard; label: string }[] = [
  { page: 'Dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { page: 'Record Order', icon: Plus, label: 'Record order' },
  { page: 'Customers', icon: Users, label: 'Customers' },
  { page: 'Order History', icon: CalendarDays, label: 'Order history' },
  { page: 'Monthly Reports', icon: CalendarDays, label: 'Monthly reports' },
  { page: 'Settings', icon: Settings, label: 'Settings' },
]

export default function App({ initialAuthError }: { initialAuthError?: string }) {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [activeAccountId, setActiveAccountId] = useState<string | null>(null)
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>([])
  const [authLoading, setAuthLoading] = useState(true)
  const [authBusy, setAuthBusy] = useState(false)
  const [authNotice, setAuthNotice] = useState(() => {
    if (initialAuthError === 'google_not_configured') return 'Google sign-in is not configured on the server yet.'
    if (initialAuthError === 'google') return 'Google sign-in could not be completed. Check the OAuth settings and try again.'
    return ''
  })
  const [loading, setLoading] = useState(false)
  const [dataError, setDataError] = useState('')
  const [page, setPage] = useState<Page>('Dashboard')
  const [pageLoadDate] = useState(() => new Date())
  const [customers, setCustomers] = useState<Customer[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [orders, setOrders] = useState<GarlandOrder[]>([])
  const [settings, setSettings] = useState<AppSettings>(defaultSettings(''))
  const [submitting, setSubmitting] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const submittingRef = useRef(false)
  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setToast({ type, message })
    window.setTimeout(() => setToast((current) => current?.message === message ? null : current), 4500)
  }, [])

  useEffect(() => {
    let active = true
    const initialize = async () => {
      try {
        const [config, auth] = await Promise.all([
          apiRequest<{ googleEnabled: boolean }>('/api/config'),
          apiRequest<{ user: SessionUser }>('/api/auth/me')
            .then(({ user: currentUser }) => currentUser)
            .catch((error: unknown) => {
              if (error instanceof ApiError && error.status === 401) return null
              throw error
            }),
        ])
        if (active) {
          if (config.googleEnabled && initialAuthError === 'google_not_configured') setAuthNotice('')
          setUser(auth)
        }
      } catch (error) {
        if (active) setAuthNotice(error instanceof Error ? error.message : 'Could not connect to the server.')
      } finally {
        if (active) setAuthLoading(false)
      }
    }
    if (initialAuthError) {
      window.history.replaceState({}, '', window.location.pathname)
    }
    void initialize()
    return () => {
      active = false
    }
  }, [initialAuthError])

  const loadData = useCallback(async (currentUser: SessionUser, dataOwnerId?: string) => {
    setLoading(true)
    setDataError('')
    try {
      const data = await apiRequest<{
        customers: Customer[]
        employees: Employee[]
        orders: GarlandOrder[]
        settings: AppSettings | null
      }>(`/api/data${dataOwnerId ? `?ownerId=${encodeURIComponent(dataOwnerId)}` : ''}`)
      setCustomers(data.customers)
      setEmployees(data.employees)
      setOrders(data.orders)
      setSettings(data.settings ?? defaultSettings(dataOwnerId ?? currentUser.id))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to load your records.'
      setDataError(message)
      notify('error', `Could not load records: ${message}`)
    } finally {
      setLoading(false)
    }
  }, [notify])

  useEffect(() => {
    if (user) void Promise.resolve().then(() => loadData(user, user.role === 'admin' ? activeAccountId ?? undefined : undefined))
  }, [user, activeAccountId, loadData])

  const refresh = useCallback(async () => {
    if (user) await loadData(user, user.role === 'admin' ? activeAccountId ?? undefined : undefined)
  }, [loadData, user, activeAccountId])

  const withDataOwner = (path: string) => {
    if (user?.role !== 'admin' || !activeAccountId) return path
    return `${path}${path.includes('?') ? '&' : '?'}ownerId=${encodeURIComponent(activeAccountId)}`
  }

  useEffect(() => {
    if (page !== 'Admin' || user?.role !== 'admin') return
    let active = true
    void Promise.resolve().then(async () => {
      try {
        const { users: accounts } = await apiRequest<{ users: AdminAccount[] }>('/api/admin/users')
        if (active) setAdminAccounts(accounts)
      } catch (error) {
        if (active) notify('error', error instanceof Error ? error.message : 'Could not load accounts.')
      }
    })
    return () => {
      active = false
    }
  }, [page, user, notify])

  const selectAccount = (accountId: string) => {
    setActiveAccountId(accountId === user?.id ? null : accountId)
    setPage('Dashboard')
  }

  const changeAccountRole = async (accountId: string, role: UserRole): Promise<boolean> => {
    try {
      await apiRequest<{ success: boolean }>(`/api/admin/users/${accountId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      })
      setAdminAccounts((current) => current.map((account) => account.id === accountId ? { ...account, role } : account))
      if (accountId === user?.id) {
        const { user: updatedUser } = await apiRequest<{ user: SessionUser }>('/api/auth/me')
        setUser(updatedUser)
        if (role !== 'admin') {
          setActiveAccountId(null)
          setPage('Dashboard')
        }
      }
      notify('success', 'Account role updated.')
      return true
    } catch (error) {
      return withDataError(error, 'Could not update account role.')
    }
  }

  function withDataError(error: unknown, fallback: string) {
    const message = error instanceof Error ? error.message : fallback
    notify('error', message)
    return false
  }

  const createCustomer = async (name: string): Promise<Customer | null> => {
    if (!user) return null
    try {
      const { customer } = await apiRequest<{ customer: Customer }>(withDataOwner('/api/customers'), {
        method: 'POST',
        body: JSON.stringify({ name: name.trim() }),
      })
      setCustomers((current) => [...current, customer].sort((a, b) => a.name.localeCompare(b.name)))
      notify('success', `${customer.name} added to your showrooms.`)
      return customer
    } catch (error) {
      withDataError(error, 'Could not add showroom.')
      return null
    }
  }

  const renameCustomer = async (customerId: string, name: string): Promise<boolean> => {
    try {
      await apiRequest<{ success: boolean }>(withDataOwner(`/api/customers/${customerId}`), {
        method: 'PATCH',
        body: JSON.stringify({ name: name.trim() }),
      })
      await refresh()
      notify('success', 'Showroom name updated.')
      return true
    } catch (error) {
      return withDataError(error, 'Could not update showroom.')
    }
  }

  const deleteCustomer = async (customer: Customer): Promise<boolean> => {
    try {
      await apiRequest<{ success: boolean }>(withDataOwner(`/api/customers/${customer.id}`), { method: 'DELETE' })
      setCustomers((current) => current.filter((item) => item.id !== customer.id))
      setEmployees((current) => current.filter((item) => item.customer_id !== customer.id))
      notify('success', `${customer.name} deleted.`)
      return true
    } catch (error) {
      return withDataError(error, 'Could not delete showroom.')
    }
  }

  const addEmployee = async (customerId: string, name: string): Promise<Employee | null> => {
    if (!user) return null
    try {
      const { employee } = await apiRequest<{ employee: Employee }>(withDataOwner(`/api/customers/${customerId}/employees`), {
        method: 'POST',
        body: JSON.stringify({ name: name.trim() }),
      })
      setEmployees((current) => [...current, employee].sort((a, b) => a.name.localeCompare(b.name)))
      notify('success', `${employee.name} saved for this showroom.`)
      return employee
    } catch (error) {
      withDataError(error, 'Could not save employee name.')
      return null
    }
  }

  const deleteEmployee = async (employee: Employee): Promise<boolean> => {
    try {
      await apiRequest<{ success: boolean }>(withDataOwner(`/api/employees/${employee.id}`), { method: 'DELETE' })
      setEmployees((current) => current.filter((item) => item.id !== employee.id))
      notify('success', `${employee.name} removed from suggestions.`)
      return true
    } catch (error) {
      return withDataError(error, 'Could not remove employee.')
    }
  }

  const createOrder = async (customer: Customer, employeeName: string, quantity: string, notes: string): Promise<boolean> => {
    if (!user || submittingRef.current) return false
    submittingRef.current = true
    setSubmitting(true)
    try {
      const parsedQuantity = quantity.trim() ? Number(quantity) : null
      if (parsedQuantity !== null && (!Number.isInteger(parsedQuantity) || parsedQuantity < 1)) {
        throw new Error('Quantity must be a whole number greater than zero.')
      }
      const { order } = await apiRequest<{ order: GarlandOrder }>(withDataOwner('/api/orders'), {
        method: 'POST',
        body: JSON.stringify({
          customer_id: customer.id,
          employee_name: employeeName.trim() || null,
          quantity: parsedQuantity,
          notes: notes.trim() || null,
        }),
      })
      setOrders((current) => [order, ...current])
      notify('success', `Order recorded for ${customer.name}.`)
      return true
    } catch (error) {
      return withDataError(error, 'Order could not be saved. Your entry is still here—please try again.')
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const updateOrder = async (id: string, changes: Pick<GarlandOrder, 'customer_id' | 'customer_name' | 'employee_name' | 'quantity' | 'notes'>): Promise<boolean> => {
    try {
      await apiRequest<{ success: boolean }>(withDataOwner(`/api/orders/${id}`), {
        method: 'PATCH',
        body: JSON.stringify(changes),
      })
      setOrders((current) => current.map((order) => order.id === id ? { ...order, ...changes } : order))
      notify('success', 'Order correction saved.')
      return true
    } catch (error) {
      return withDataError(error, 'Could not correct order.')
    }
  }

  const deleteOrder = async (order: GarlandOrder): Promise<boolean> => {
    try {
      await apiRequest<{ success: boolean }>(withDataOwner(`/api/orders/${order.id}`), { method: 'DELETE' })
      setOrders((current) => current.filter((item) => item.id !== order.id))
      notify('success', 'Order deleted.')
      return true
    } catch (error) {
      return withDataError(error, 'Could not delete order.')
    }
  }

  const saveSettings = async (draft: AppSettings): Promise<boolean> => {
    if (!user) return false
    setSavingSettings(true)
    try {
      const record = {
        user_id: activeAccountId ?? user.id,
        business_name: draft.business_name.trim(),
        business_address: draft.business_address.trim() || null,
        business_phone: draft.business_phone.trim() || null,
        report_title: draft.report_title.trim(),
      }
      const { settings: savedSettings } = await apiRequest<{ settings: AppSettings }>(withDataOwner('/api/settings'), {
        method: 'PUT',
        body: JSON.stringify(record),
      })
      setSettings(savedSettings)
      notify('success', 'Settings saved.')
      return true
    } catch (error) {
      return withDataError(error, 'Could not save settings.')
    } finally {
      setSavingSettings(false)
    }
  }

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
      setAuthNotice(error instanceof Error ? error.message : 'Could not sign in.')
    } finally {
      setAuthBusy(false)
    }
  }

  const signInWithGoogle = async () => {
    setAuthBusy(true)
    setAuthNotice('')
    window.location.assign('/api/auth/google')
  }

  const signUp = async (email: string, password: string) => {
    setAuthBusy(true)
    setAuthNotice('')
    try {
      const { user: signedUpUser } = await apiRequest<{ user: SessionUser }>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      setUser(signedUpUser)
      notify('success', 'Your account is ready.')
    } catch (error) {
      setAuthNotice(error instanceof Error ? error.message : 'Could not create account.')
    } finally {
      setAuthBusy(false)
    }
  }

  const signOut = async () => {
    try {
      await apiRequest<{ success: boolean }>('/api/auth/logout', { method: 'POST' })
      setUser(null)
      setActiveAccountId(null)
      setCustomers([])
      setEmployees([])
      setOrders([])
      setSettings(defaultSettings(''))
      navigate('Dashboard')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null)
        setActiveAccountId(null)
        setCustomers([])
        setEmployees([])
        setOrders([])
        setSettings(defaultSettings(''))
        return
      }
      withDataError(error, 'Could not sign out.')
    }
  }

  const navigate = (nextPage: Page) => {
    setPage(nextPage)
    setMobileNavOpen(false)
  }

  const customerActions = {
    customers,
    employees,
    onCreateCustomer: createCustomer,
    onRenameCustomer: renameCustomer,
    onDeleteCustomer: deleteCustomer,
    onAddEmployee: addEmployee,
    onDeleteEmployee: deleteEmployee,
  }

  if (authLoading) return <main className="auth-page"><div className="loading-screen"><Flower2 size={24} /><span>Loading your account…</span></div></main>
  if (!user) return <AuthView busy={authBusy} notice={authNotice} onGoogleSignIn={signInWithGoogle} onSignIn={signIn} onSignUp={signUp} />

  const orderComposerProps = {
    customers,
    employees,
    submitting,
    onCreateCustomer: createCustomer,
    onAddEmployee: addEmployee,
    onCreateOrder: createOrder,
  }
  const visibleNavItems = user.role === 'admin'
    ? [...navItems, { page: 'Admin' as const, icon: ShieldCheck, label: 'Admin' }]
    : navItems
  const activeAccount = activeAccountId ? adminAccounts.find((account) => account.id === activeAccountId) : null

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar--open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark"><Flower2 size={20} /></div>
          <div><strong>Garland</strong><span>ORDER REGISTER</span></div>
          <button className="icon-button mobile-close" onClick={() => setMobileNavOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {visibleNavItems.map(({ page: target, icon: Icon, label }) => (
            <button key={target} className={`nav-item ${page === target ? 'nav-item--active' : ''}`} onClick={() => navigate(target)}>
              <Icon size={18} strokeWidth={page === target ? 2.2 : 1.8} /><span>{label}</span>
              {target === 'Record Order' && <span className="nav-shortcut">+</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="account-card"><div className="account-avatar">{user.email.slice(0, 1).toUpperCase()}</div><div className="account-copy"><strong>{user.email}</strong><span>Private workspace</span></div></div>
          <button className="signout-button" onClick={() => void signOut()}><LogOut size={16} /> Sign out</button>
          <div className="privacy-note"><span className="privacy-dot" /> Your data is securely synced</div>
        </div>
      </aside>
      {mobileNavOpen && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left"><button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileNavOpen(true)}><Menu size={20} /></button><span className="breadcrumb-root">Workspace</span><ChevronLeft className="breadcrumb-chevron" size={14} /><span>{page}</span></div>
          <div className="topbar-right">
            {loading && <span className="sync-status"><span className="loading-dot" /> Syncing</span>}
            <span className="today-label">{new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' }).format(pageLoadDate)}</span>
            <div className="topbar-avatar">{user.email.slice(0, 1).toUpperCase()}</div>
          </div>
        </header>
        <div className="content-area">
          {activeAccountId && user.role === 'admin' && (
            <div className="auth-notice" role="status">
              Admin workspace: <strong>{activeAccount?.email ?? activeAccountId}</strong>{' '}
              <button className="text-button" onClick={() => setActiveAccountId(null)}>Return to my workspace</button>
            </div>
          )}
          {dataError && (
            <div className="error-banner"><AlertCircle size={17} /><span>{dataError}</span><button className="button button-small button-secondary" onClick={() => void refresh()}>Retry</button><button className="icon-button" aria-label="Dismiss error" onClick={() => setDataError('')}><X size={16} /></button></div>
          )}
          {page === 'Dashboard' && <DashboardView customers={customers} employees={employees} orders={orders} submitting={submitting} onCreateCustomer={createCustomer} onAddEmployee={addEmployee} onCreateOrder={createOrder} onNavigate={navigate} />}
          {page === 'Record Order' && <section className="page-section"><div className="page-heading"><div><p className="eyebrow">QUICK ENTRY</p><h1>Record an order</h1><p className="page-description">Log the showroom call now. Date and time are captured automatically.</p></div></div><div className="standalone-composer"><OrderComposer {...orderComposerProps} /></div></section>}
          {page === 'Customers' && <CustomersView {...customerActions} />}
          {page === 'Order History' && <OrderHistoryView customers={customers} orders={orders} onUpdateOrder={updateOrder} onDeleteOrder={deleteOrder} />}
          {page === 'Monthly Reports' && <ReportsView orders={orders} settings={settings} />}
          {page === 'Settings' && <SettingsView key={settings.id ?? settings.user_id} settings={settings} saving={savingSettings} onSave={saveSettings} />}
          {page === 'Admin' && user.role === 'admin' && <AdminView accounts={adminAccounts} currentUserId={user.id} activeAccountId={activeAccountId} onSelectAccount={selectAccount} onChangeRole={changeAccountRole} />}
          <footer className="app-footer"><span>Garland Orders</span><span>Order register · All timestamps in IST</span></footer>
        </div>
      </main>
      {toast && <div className={`toast toast--${toast.type}`} role="status"><span className="toast-icon">{toast.type === 'success' ? <Check size={17} /> : <AlertCircle size={17} />}</span><span>{toast.message}</span><button className="icon-button" aria-label="Dismiss notification" onClick={() => setToast(null)}><X size={15} /></button></div>}
    </div>
  )
}
