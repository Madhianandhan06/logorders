import { useMemo, useState } from 'react'
import { ArrowDownWideNarrow, ArrowUpWideNarrow, CalendarDays, Eye, Search, Trash2, X } from 'lucide-react'
import type { Customer, GarlandOrder } from '../types'
import { formatDate, formatTime, getLocalDateKey, getLocalMonthKey } from '../lib/format'

import { tw } from '../lib/tailwindStyles'
type EditableOrder = Pick<GarlandOrder, 'customer_id' | 'customer_name' | 'employee_name' | 'quantity' | 'notes'>
const pageSize = 50

type Props = {
  customers: Customer[]
  orders: GarlandOrder[]
  onUpdateOrder: (id: string, changes: EditableOrder) => Promise<boolean>
  onDeleteOrder: (order: GarlandOrder) => Promise<boolean>
  onDeleteOrders: (orders: GarlandOrder[]) => Promise<boolean>
}

export default function OrderHistoryView({ customers, orders, onUpdateOrder, onDeleteOrder, onDeleteOrders }: Props) {
  const [query, setQuery] = useState('')
  const [date, setDate] = useState('')
  const [month, setMonth] = useState('')
  const [customerId, setCustomerId] = useState('')
  const [newestFirst, setNewestFirst] = useState(true)
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<GarlandOrder | null>(null)
  const [editing, setEditing] = useState(false)
  const [customerDraft, setCustomerDraft] = useState('')
  const [employeeDraft, setEmployeeDraft] = useState('')
  const [quantityDraft, setQuantityDraft] = useState('')
  const [notesDraft, setNotesDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([])
  const [deleting, setDeleting] = useState(false)

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    return orders.filter((order) => {
      if (normalizedQuery && !order.customer_name.toLocaleLowerCase().includes(normalizedQuery)) return false
      if (date && getLocalDateKey(order.created_at) !== date) return false
      if (month && getLocalMonthKey(order.created_at) !== month) return false
      if (customerId && order.customer_id !== customerId) return false
      return true
    }).sort((a, b) => newestFirst ? b.created_at.localeCompare(a.created_at) : a.created_at.localeCompare(b.created_at))
  }, [orders, query, date, month, customerId, newestFirst])
  const pageCount = Math.ceil(filtered.length / pageSize)
  const visiblePage = Math.min(page, Math.max(pageCount - 1, 0))
  const visibleOrders = filtered.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize)
  const availableIds = new Set(orders.map((order) => order.id))
  const activeSelectedIds = selectedOrderIds.filter((id) => availableIds.has(id))
  const selectedOrders = orders.filter((order) => activeSelectedIds.includes(order.id))
  const allVisibleSelected = visibleOrders.length > 0 && visibleOrders.every((order) => activeSelectedIds.includes(order.id))

  const toggleVisibleOrders = (checked: boolean) => {
    const visibleIds = visibleOrders.map((order) => order.id)
    setSelectedOrderIds((current) => {
      const next = new Set(current.filter((id) => availableIds.has(id)))
      for (const id of visibleIds) {
        if (checked) next.add(id)
        else next.delete(id)
      }
      return [...next]
    })
  }

  const deleteSelectedOrders = async () => {
    if (!selectedOrders.length || deleting) return
    const confirmation = selectedOrders.length === 1
      ? 'Delete this order permanently? This cannot be undone.'
      : `Delete these ${selectedOrders.length} orders permanently? This cannot be undone.`
    if (!window.confirm(confirmation)) return

    setDeleting(true)
    try {
      if (await onDeleteOrders(selectedOrders)) setSelectedOrderIds([])
    } finally {
      setDeleting(false)
    }
  }

  const deleteSingleOrder = async (order: GarlandOrder) => {
    if (deleting || !window.confirm(`Delete the order for ${order.customer_name} on ${formatDate(order.created_at)}? This cannot be undone.`)) return
    setDeleting(true)
    try {
      if (await onDeleteOrder(order)) {
        setSelectedOrderIds((current) => current.filter((id) => id !== order.id))
        if (selected?.id === order.id) setSelected(null)
      }
    } finally {
      setDeleting(false)
    }
  }

  const startEditing = () => {
    if (!selected) return
    setCustomerDraft(selected.customer_id)
    setEmployeeDraft(selected.employee_name ?? '')
    setQuantityDraft(selected.quantity?.toString() ?? '')
    setNotesDraft(selected.notes ?? '')
    setEditing(true)
  }

  const saveEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selected) return
    const customer = customers.find((item) => item.id === customerDraft)
    if (!customer) return
    setSaving(true)
    try {
      const updated = await onUpdateOrder(selected.id, {
        customer_id: customer.id,
        customer_name: customer.name,
        employee_name: employeeDraft.trim() || null,
        quantity: quantityDraft ? Number(quantityDraft) : null,
        notes: notesDraft.trim() || null,
      })
      if (!updated) return
      setSelected({
        ...selected,
        customer_id: customer.id,
        customer_name: customer.name,
        employee_name: employeeDraft.trim() || null,
        quantity: quantityDraft ? Number(quantityDraft) : null,
        notes: notesDraft.trim() || null,
      })
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  const clearFilters = () => {
    setQuery('')
    setDate('')
    setMonth('')
    setCustomerId('')
    setPage(0)
  }
  const hasFilters = Boolean(query || date || month || customerId)

  return (
    <section className={tw("page-section")}>
      <div className={tw("page-heading")}>
        <div><p className={tw("eyebrow")}>PERMANENT REGISTER</p><h1>Order history</h1><p className={tw("page-description")}>Search and review orders. Select one or more orders below, then delete them here.</p></div>
        <div className={tw("record-count")}><strong>{filtered.length}</strong><span>orders shown</span></div>
      </div>

      <div className={tw("panel filters-panel")}>
        <div className={tw("search-field history-search")}>
          <Search size={17} />
          <input value={query} onChange={(event) => { setQuery(event.target.value); setPage(0) }} placeholder="Search employee name..." aria-label="Search order history by employee name" />
        </div>
        <div className={tw("filter-field")}>
          <CalendarDays size={16} />
          <input type="date" value={date} onChange={(event) => { setDate(event.target.value); setPage(0) }} aria-label="Filter by date" />
        </div>
        <div className={tw("filter-field")}>
          <CalendarDays size={16} />
          <input type="month" value={month} onChange={(event) => { setMonth(event.target.value); setPage(0) }} aria-label="Filter by month" />
        </div>
        <select className={tw("select-input")} value={customerId} onChange={(event) => { setCustomerId(event.target.value); setPage(0) }} aria-label="Filter by employee name">
          <option value="">All employee names</option>
          {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
        </select>
        {hasFilters && <button className={tw("text-button clear-filter")} onClick={clearFilters}><X size={14} /> Clear</button>}
        <button className={tw("button button-quiet button-small sort-button")} onClick={() => { setNewestFirst((current) => !current); setPage(0) }}>
          {newestFirst ? <ArrowDownWideNarrow size={16} /> : <ArrowUpWideNarrow size={16} />}
          {newestFirst ? 'Newest first' : 'Oldest first'}
        </button>
      </div>

      <div className={tw("panel table-panel")}>
        <div className="order-bulk-toolbar">
          <span>{selectedOrders.length > 0
            ? `${selectedOrders.length} ${selectedOrders.length === 1 ? 'order selected' : 'orders selected'}`
            : 'Select orders below to delete one or more orders.'}</span>
          <div>
            {selectedOrders.length > 0 && (
              <button type="button" className={tw("button button-quiet button-small")} onClick={() => setSelectedOrderIds([])} disabled={deleting}>Clear selection</button>
            )}
            <button type="button" className={tw("button button-secondary button-small")} onClick={() => void deleteSelectedOrders()} disabled={deleting || selectedOrders.length === 0}>
              <Trash2 size={15} /> {deleting ? 'Deleting…' : 'Delete selected'}
            </button>
          </div>
        </div>
        {filtered.length ? (
          <div className={tw("table-scroll")}>
            <table className={tw("data-table")}>
              <thead>
                <tr>
                  <th className="order-selection-cell">
                    <input
                      className="order-selection-checkbox"
                      type="checkbox"
                      aria-label="Select visible orders"
                      checked={allVisibleSelected}
                      onChange={(event) => toggleVisibleOrders(event.target.checked)}
                    />
                  </th>
                  <th>Employee Name</th><th>Date (IST)</th><th>Time</th><th>Contact</th><th>Quantity</th><th className={tw("table-actions-head")}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleOrders.map((order) => (
                  <tr key={order.id}>
                    <td className="order-selection-cell">
                      <input
                        className="order-selection-checkbox"
                        type="checkbox"
                        aria-label={`Select order for ${order.customer_name} on ${formatDate(order.created_at)}`}
                        checked={selectedOrderIds.includes(order.id)}
                        onChange={(event) => {
                          setSelectedOrderIds((current) => event.target.checked
                            ? [...new Set([...current, order.id])]
                            : current.filter((id) => id !== order.id))
                        }}
                      />
                    </td>
                    <td><div className={tw("table-customer")}><span className={tw("table-avatar")}>{order.customer_name.slice(0, 1).toUpperCase()}</span><strong>{order.customer_name}</strong></div></td>
                    <td>{formatDate(order.created_at)}</td>
                    <td>{formatTime(order.created_at)}</td>
                    <td>{order.employee_name || <span className={tw("muted-copy")}>—</span>}</td>
                    <td>{order.quantity ?? <span className={tw("muted-copy")}>—</span>}</td>
                    <td className={tw("table-actions-cell")}>
                      <button className={tw("icon-button")} title="View order" aria-label="View order details" onClick={() => { setSelected(order); setEditing(false) }}><Eye size={16} /></button>
                      <button className={tw("icon-button icon-button--danger")} title="Delete order" aria-label="Delete order" disabled={deleting} onClick={() => void deleteSingleOrder(order)}><Trash2 size={15} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={tw("empty-state table-empty")}>
            <div className={tw("empty-icon")}><Search size={21} /></div>
            <h3>{orders.length ? 'No orders match these filters' : 'Your register is ready'}</h3>
            <p>{orders.length ? 'Adjust your search or clear the filters to see more orders.' : 'Orders you record will show up here permanently.'}</p>
            {hasFilters && <button className={tw("button button-secondary")} onClick={clearFilters}>Clear filters</button>}
          </div>
        )}
        {filtered.length > pageSize && (
          <div className={tw("history-pagination")} aria-label="Order history pages">
            <span>Showing {visiblePage * pageSize + 1}–{Math.min((visiblePage + 1) * pageSize, filtered.length)} of {filtered.length}</span>
            <div>
              <button className={tw("button button-secondary button-small")} disabled={visiblePage === 0} onClick={() => setPage(visiblePage - 1)}>Previous</button>
              <span>Page {visiblePage + 1} of {pageCount}</span>
              <button className={tw("button button-secondary button-small")} disabled={visiblePage >= pageCount - 1} onClick={() => setPage(visiblePage + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>

      {selected && (
        <div className={tw("modal-backdrop")} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setSelected(null); setEditing(false) } }}>
          <section className={tw("modal-card")} role="dialog" aria-modal="true" aria-labelledby="order-detail-title">
            <div className={tw("modal-header")}>
              <div><p className={tw("eyebrow")}>{editing ? 'CORRECT ORDER' : 'ORDER DETAILS'}</p><h2 id="order-detail-title">{editing ? 'Edit order' : selected.customer_name}</h2></div>
              <button className={tw("icon-button")} aria-label="Close dialog" onClick={() => { setSelected(null); setEditing(false) }}><X size={18} /></button>
            </div>
            {editing ? (
              <form className={tw("modal-form")} onSubmit={saveEdit}>
                <div className={tw("field-group")}><label htmlFor="edit-customer">Employee name</label><select id="edit-customer" className={tw("select-input select-input--full")} value={customerDraft} onChange={(event) => setCustomerDraft(event.target.value)}>{customers.map((customer) => <option value={customer.id} key={customer.id}>{customer.name}</option>)}</select></div>
                <div className={tw("field-group")}><label htmlFor="edit-employee">Contact</label><input id="edit-employee" className={tw("text-input")} value={employeeDraft} onChange={(event) => setEmployeeDraft(event.target.value)} maxLength={120} /></div>
                <div className={tw("field-group")}><label htmlFor="edit-quantity">Quantity</label><input id="edit-quantity" className={tw("text-input")} type="number" min="1" value={quantityDraft} onChange={(event) => setQuantityDraft(event.target.value)} /></div>
                <div className={tw("field-group")}><label htmlFor="edit-notes">Notes</label><textarea id="edit-notes" className={tw("text-input textarea")} value={notesDraft} onChange={(event) => setNotesDraft(event.target.value)} maxLength={2000} /></div>
                <p className={tw("warning-note")}>Corrections update this order record. Its original date and time will remain unchanged.</p>
                <div className={tw("modal-actions")}><button type="button" className={tw("button button-secondary")} onClick={() => setEditing(false)}>Cancel</button><button className={tw("button button-primary")} disabled={saving}>{saving ? 'Saving…' : 'Save correction'}</button></div>
              </form>
            ) : (
              <>
                <div className={tw("detail-grid")}>
                  <div><span>Employee name</span><strong>{selected.customer_name}</strong></div>
                  <div><span>Recorded on (IST)</span><strong>{formatDate(selected.created_at)}</strong></div>
                  <div><span>Time</span><strong>{formatTime(selected.created_at)}</strong></div>
                  <div><span>Contact</span><strong>{selected.employee_name || 'Not recorded'}</strong></div>
                  <div><span>Quantity</span><strong>{selected.quantity ?? 'Not recorded'}</strong></div>
                  <div className={tw("detail-full")}><span>Notes</span><strong>{selected.notes || 'No notes added'}</strong></div>
                </div>
                <div className={tw("modal-actions")}><button className={tw("button button-secondary")} onClick={startEditing}>Correct order</button><button className={tw("button button-primary")} onClick={() => setSelected(null)}>Done</button></div>
              </>
            )}
          </section>
        </div>
      )}
    </section>
  )
}
