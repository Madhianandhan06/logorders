import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Check, ChevronDown, Plus, Search, Trash2, UserRound, X } from 'lucide-react'
import type { Customer, Employee } from '../types'
import { getLocalDateKey } from '../lib/format'

import { tw } from '../lib/tailwindStyles'
type Props = {
  customers: Customer[]
  employees: Employee[]
  submitting: boolean
  onCreateCustomer: (name: string) => Promise<Customer | null>
  onAddEmployee: (customerId: string, name: string) => Promise<Employee | null>
  onCreateOrder: (customer: Customer, employeeName: string, quantity: string, notes: string, orderDate: string) => Promise<boolean>
  compact?: boolean
}

type DraftOrder = {
  id: number
  customer: Customer
  employeeName: string
  quantity: string
  notes: string
}

export default function OrderComposer({
  customers,
  employees,
  submitting,
  onCreateCustomer,
  onAddEmployee,
  onCreateOrder,
  compact = false,
}: Props) {
  const [customerQuery, setCustomerQuery] = useState('')
  const [employeeQuery, setEmployeeQuery] = useState('')
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [selectedEmployee, setSelectedEmployee] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [notes, setNotes] = useState('')
  const [orderDate, setOrderDate] = useState(() => getLocalDateKey(new Date()))
  const [customersOpen, setCustomersOpen] = useState(false)
  const [employeesOpen, setEmployeesOpen] = useState(false)
  const [savingCustomer, setSavingCustomer] = useState(false)
  const [savingEmployee, setSavingEmployee] = useState(false)
  const [addingCustomer, setAddingCustomer] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [draftOrders, setDraftOrders] = useState<DraftOrder[]>([])
  const [draftError, setDraftError] = useState('')
  const [finalizingOrders, setFinalizingOrders] = useState(false)
  const nextDraftId = useRef(0)
  const finalizingOrdersRef = useRef(false)
  const customerAutocompleteRef = useRef<HTMLDivElement>(null)
  const employeeAutocompleteRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const closeMenusOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return
      if (!customerAutocompleteRef.current?.contains(event.target)) setCustomersOpen(false)
      if (!employeeAutocompleteRef.current?.contains(event.target)) setEmployeesOpen(false)
    }

    const closeMenusOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCustomersOpen(false)
        setEmployeesOpen(false)
      }
    }

    document.addEventListener('pointerdown', closeMenusOutside)
    document.addEventListener('keydown', closeMenusOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeMenusOutside)
      document.removeEventListener('keydown', closeMenusOnEscape)
    }
  }, [])

  const customerMatches = useMemo(() => {
    const query = customerQuery.trim().toLocaleLowerCase()
    return customers.filter((customer) => !query || customer.name.toLocaleLowerCase().includes(query))
  }, [customerQuery, customers])

  const employeeMatches = useMemo(() => {
    const query = employeeQuery.trim().toLocaleLowerCase()
    return employees
      .filter((employee) => employee.customer_id === selectedCustomer?.id)
      .filter((employee) => !query || employee.name.toLocaleLowerCase().includes(query))
  }, [employeeQuery, employees, selectedCustomer])
  const duplicateCustomer = customers.some(
    (customer) => customer.name.trim().toLocaleLowerCase() === newCustomerName.trim().toLocaleLowerCase(),
  )

  const chooseCustomer = (customer: Customer) => {
    setSelectedCustomer(customer)
    setCustomerQuery('')
    setSelectedEmployee('')
    setEmployeeQuery('')
    setCustomersOpen(false)
    setEmployeesOpen(false)
  }

  const clearCustomer = () => {
    setSelectedCustomer(null)
    setSelectedEmployee('')
    setCustomerQuery('')
    setEmployeeQuery('')
    setCustomersOpen(false)
    setEmployeesOpen(false)
  }

  const createCustomer = async () => {
    const name = customerQuery.trim()
    if (!name) return
    setSavingCustomer(true)
    try {
      const customer = await onCreateCustomer(name)
      if (customer) chooseCustomer(customer)
    } finally {
      setSavingCustomer(false)
    }
  }

  const saveNewCustomer = async () => {
    const name = newCustomerName.trim()
    if (!name || duplicateCustomer) return
    setSavingCustomer(true)
    try {
      const customer = await onCreateCustomer(name)
      if (customer) {
        setNewCustomerName('')
        setAddingCustomer(false)
      }
    } finally {
      setSavingCustomer(false)
    }
  }

  const createEmployee = async () => {
    if (!selectedCustomer || !employeeQuery.trim()) return
    setSavingEmployee(true)
    try {
      const employee = await onAddEmployee(selectedCustomer.id, employeeQuery.trim())
      if (!employee) return
      setSelectedEmployee(employee.name)
      setEmployeeQuery('')
      setEmployeesOpen(false)
    } finally {
      setSavingEmployee(false)
    }
  }

  const addOrderToDraft = () => {
    if (!selectedCustomer) return
    const parsedQuantity = Number(quantity)
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      setDraftError('Enter a whole-number quantity greater than zero.')
      return
    }
    setDraftError('')
    setDraftOrders((current) => [...current, {
      id: nextDraftId.current++,
      customer: selectedCustomer,
      employeeName: selectedEmployee,
      quantity,
      notes,
    }])
    clearCustomer()
    setQuantity('1')
    setNotes('')
  }

  const finalizeOrders = async () => {
    if (!draftOrders.length || finalizingOrdersRef.current) return
    finalizingOrdersRef.current = true
    setDraftError('')
    setFinalizingOrders(true)
    try {
      for (const draft of draftOrders) {
        const parsedQuantity = Number(draft.quantity)
        if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
          setDraftError(`Enter a whole-number quantity greater than zero for ${draft.customer.name}.`)
          break
        }
        const saved = await onCreateOrder(draft.customer, draft.employeeName, draft.quantity, draft.notes, orderDate)
        if (!saved) break
        setDraftOrders((current) => current.filter((item) => item.id !== draft.id))
      }
    } finally {
      finalizingOrdersRef.current = false
      setFinalizingOrders(false)
    }
  }

  return (
    <form
      className={tw(`order-composer ${compact ? 'order-composer--compact order-composer--with-contact' : ''}`)}
      onSubmit={(event) => event.preventDefault()}
    >
      <div className={tw("field-group")}>
        <div className={tw("field-label-row")}>
          <label htmlFor="order-customer">Employee name <span className={tw("required")}>*</span></label>
          {compact && (
            <button
              type="button"
              className={tw("button button-secondary button-small composer-add-client-button")}
              aria-expanded={addingCustomer}
              aria-controls="order-add-client-form"
              onClick={() => {
                setAddingCustomer((value) => !value)
                setNewCustomerName('')
              }}
            >
              {addingCustomer ? <X size={15} /> : <Plus size={15} />}
              {addingCustomer ? 'Cancel' : 'Add employee name'}
            </button>
          )}
        </div>
        {selectedCustomer ? (
          <div className={tw("selected-customer")}>
            <div className={tw("selected-customer__avatar")}>{selectedCustomer.name.slice(0, 1).toUpperCase()}</div>
            <span>{selectedCustomer.name}</span>
            <span className={tw("selected-badge")}><Check size={13} /> Selected</span>
            <button type="button" className={tw("icon-button")} aria-label="Change employee name" onClick={clearCustomer}>
              <X size={16} />
            </button>
          </div>
        ) : (
          <div className={tw("autocomplete")} ref={customerAutocompleteRef}>
            <Search size={17} className={tw("input-icon")} />
            <input
              id="order-customer"
              autoComplete="off"
              placeholder="Type to see saved employee name suggestions..."
              value={customerQuery}
              disabled={finalizingOrders || submitting}
              onFocus={() => setCustomersOpen(true)}
              onChange={(event) => {
                setCustomerQuery(event.target.value)
                setCustomersOpen(true)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && customerMatches.length === 1) {
                  event.preventDefault()
                  chooseCustomer(customerMatches[0])
                }
              }}
              required={!selectedCustomer}
            />
            <button type="button" className={tw("input-chevron")} onClick={() => setCustomersOpen((open) => !open)} aria-label="Show employee names">
              <ChevronDown size={17} />
            </button>
            {customersOpen && (
              <div className={tw("suggestion-menu")}>
                {customerMatches.map((customer) => (
                  <button type="button" key={customer.id} className={tw("suggestion-item")} onClick={() => chooseCustomer(customer)}>
                    <span className={tw("suggestion-avatar")}><UserRound size={15} /></span>
                    <span>{customer.name}</span>
                  </button>
                ))}
                {customerQuery.trim() && !customers.some((customer) => customer.name.toLocaleLowerCase() === customerQuery.trim().toLocaleLowerCase()) && (
                  <button type="button" className={tw("suggestion-add")} onClick={createCustomer} disabled={savingCustomer}>
                    <Plus size={16} /> {savingCustomer ? 'Adding employee name…' : `Add “${customerQuery.trim()}”`}
                  </button>
                )}
                {customerMatches.length === 0 && !customerQuery.trim() && <p className={tw("suggestion-empty")}>No employee names saved yet.</p>}
              </div>
            )}
          </div>
        )}
        {!compact && <span className={tw("field-hint")}>Saved employee names appear as suggestions. You can also add a new name here.</span>}
      </div>

      {addingCustomer && (
        <div className={tw("composer-add-client-form")} id="order-add-client-form">
          <div className={tw("field-group")}>
            <label htmlFor="order-new-client">Employee name <span className={tw("required")}>*</span></label>
            <input
              id="order-new-client"
              className={tw("text-input")}
              value={newCustomerName}
              disabled={finalizingOrders || submitting}
              onChange={(event) => setNewCustomerName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  void saveNewCustomer()
                }
              }}
              placeholder="Enter an employee name"
              maxLength={160}
            />
            {duplicateCustomer && <span className={tw("field-hint")} role="status">This employee name is already saved.</span>}
          </div>
          <button type="button" className={tw("button button-primary button-small")} onClick={() => void saveNewCustomer()} disabled={savingCustomer || !newCustomerName.trim() || duplicateCustomer}>
            <Check size={15} /> Save employee name
          </button>
        </div>
      )}

      {selectedCustomer && (
        <div className={tw("field-group")}>
          <label htmlFor="order-employee">Employee contact name {!compact && <span className={tw("optional")}>Optional</span>}</label>
          <div className={tw("autocomplete")} ref={employeeAutocompleteRef}>
            <UserRound size={17} className={tw("input-icon")} />
            <input
              id="order-employee"
              autoComplete="off"
              placeholder="Search employee names..."
              value={employeeQuery || selectedEmployee}
              disabled={finalizingOrders || submitting}
              onFocus={() => setEmployeesOpen(true)}
              onChange={(event) => {
                setEmployeeQuery(event.target.value)
                setSelectedEmployee('')
                setEmployeesOpen(true)
              }}
            />
            <button type="button" className={tw("input-chevron")} onClick={() => setEmployeesOpen((open) => !open)} aria-label="Show employee names">
              <ChevronDown size={17} />
            </button>
            {employeesOpen && (
              <div className={tw("suggestion-menu")}>
                {employeeMatches.map((employee) => (
                  <button
                    type="button"
                    key={employee.id}
                    className={tw("suggestion-item")}
                    onClick={() => {
                      setSelectedEmployee(employee.name)
                      setEmployeeQuery('')
                      setEmployeesOpen(false)
                    }}
                  >
                    <span className={tw("suggestion-avatar")}><UserRound size={15} /></span>
                    <span>{employee.name}</span>
                  </button>
                ))}
                {employeeQuery.trim() && !employeeMatches.some((employee) => employee.name.toLocaleLowerCase() === employeeQuery.trim().toLocaleLowerCase()) && (
                  <button type="button" className={tw("suggestion-add")} onClick={createEmployee} disabled={savingEmployee}>
                    <Plus size={16} /> {savingEmployee ? 'Saving employee…' : `Save “${employeeQuery.trim()}” for ${selectedCustomer.name}`}
                  </button>
                )}
                {employeeMatches.length === 0 && !employeeQuery.trim() && (
                  <p className={tw("suggestion-empty")}>No associated employee names saved yet. Add them in the Employee names directory.</p>
                )}
              </div>
            )}
          </div>
          {!compact && <span className={tw("field-hint")}>Saved employee names will be suggested as you type.</span>}
        </div>
      )}

      <div className={tw("composer-inline-fields")}>
        <div className={tw("field-group")}>
          <label htmlFor="order-quantity">Quantity {!compact && <span className={tw("optional")}>Optional</span>}</label>
          <input
            id="order-quantity"
            className={tw("text-input")}
            type="number"
            min="1"
            step="1"
            placeholder="e.g. 4"
            value={quantity}
            required
            disabled={finalizingOrders || submitting}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </div>
        <div className={tw("field-group")}>
          <label htmlFor="order-notes">Notes {!compact && <span className={tw("optional")}>Optional</span>}</label>
          <input
            id="order-notes"
            className={tw("text-input")}
            maxLength={2000}
            placeholder="Any special details..."
            value={notes}
            disabled={finalizingOrders || submitting}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
      </div>

      {compact && (
        <div className={tw("field-group order-date-field")}>
          <label htmlFor="order-date"><CalendarDays size={15} aria-hidden="true" /> Order date</label>
          <input
            id="order-date"
            className={tw("text-input")}
            type="date"
            value={orderDate}
            disabled={finalizingOrders || submitting}
            onChange={(event) => setOrderDate(event.target.value)}
            required
          />
          <span className={tw("field-hint")}>This date applies to every order in the list.</span>
        </div>
      )}

      {draftError && <p className="order-draft-error" role="alert">{draftError}</p>}

      {draftOrders.length > 0 && (
        <div className="order-draft-list" aria-label="Orders ready to save">
          <div className="order-draft-heading" aria-live="polite">
            <strong>{draftOrders.length} {draftOrders.length === 1 ? 'order' : 'orders'} ready</strong>
            <span>{orderDate}</span>
          </div>
          {draftOrders.map((draft) => (
            <div className="order-draft-item" key={draft.id}>
              <span className="order-draft-name" title={draft.customer.name}>{draft.customer.name}</span>
              <label className="order-draft-quantity">
                <span>Qty</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={draft.quantity}
                  disabled={finalizingOrders || submitting}
                  aria-label={`Quantity for ${draft.customer.name}`}
                  onChange={(event) => {
                    setDraftError('')
                    setDraftOrders((current) => current.map((item) =>
                      item.id === draft.id ? { ...item, quantity: event.target.value } : item,
                    ))
                  }}
                />
              </label>
              <button
                type="button"
                className={tw("icon-button icon-button--danger")}
                aria-label={`Remove ${draft.customer.name} from order list`}
                disabled={finalizingOrders || submitting}
                onClick={() => setDraftOrders((current) => current.filter((item) => item.id !== draft.id))}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="order-draft-actions">
        <button
          type="button"
          className={tw("button button-secondary button-large")}
          onClick={addOrderToDraft}
          disabled={!selectedCustomer || finalizingOrders || submitting}
        >
          <Plus size={18} /> Add to order list
        </button>
        <button
          type="button"
          className={tw("button button-primary button-large")}
          onClick={() => void finalizeOrders()}
          disabled={!draftOrders.length || finalizingOrders || submitting}
        >
          <Check size={18} /> {finalizingOrders || submitting ? 'Saving orders…' : `Save ${draftOrders.length || ''} ${draftOrders.length === 1 ? 'order' : 'orders'}`}
        </button>
      </div>
      {!compact && <p className={tw("timestamp-note")}>Order date and time are added automatically in India Standard Time.</p>}
    </form>
  )
}
