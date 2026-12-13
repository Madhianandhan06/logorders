import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Check, ChevronDown, Plus, Search, UserRound, X } from 'lucide-react'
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

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedCustomer) return
    if (!await onCreateOrder(selectedCustomer, selectedEmployee, quantity, notes, orderDate)) return
    clearCustomer()
    setQuantity('1')
    setNotes('')
    setOrderDate(getLocalDateKey(new Date()))
  }

  return (
    <form className={tw(`order-composer ${compact ? 'order-composer--compact' : ''} ${compact && selectedCustomer ? 'order-composer--with-contact' : ''}`)} onSubmit={submit}>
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
            onChange={(event) => setOrderDate(event.target.value)}
            required
          />
          <span className={tw("field-hint")}>Defaults to today. Change it if this order belongs to another date.</span>
        </div>
      )}

      <button type="submit" className={tw("button button-primary button-large composer-submit")} disabled={!selectedCustomer || submitting}>
        <Check size={18} /> {submitting ? 'Saving order…' : 'Confirm order'}
      </button>
      {!compact && <p className={tw("timestamp-note")}>Order date and time are added automatically in India Standard Time.</p>}
    </form>
  )
}
