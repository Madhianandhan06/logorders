import { useMemo, useState } from 'react'
import { Check, ChevronDown, Flower2, Plus, Search, UserRound, X } from 'lucide-react'
import type { Customer, Employee } from '../types'

type Props = {
  customers: Customer[]
  employees: Employee[]
  submitting: boolean
  onCreateCustomer: (name: string) => Promise<Customer | null>
  onAddEmployee: (customerId: string, name: string) => Promise<Employee | null>
  onCreateOrder: (customer: Customer, employeeName: string, quantity: string, notes: string) => Promise<boolean>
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
  const [quantity, setQuantity] = useState('')
  const [notes, setNotes] = useState('')
  const [customersOpen, setCustomersOpen] = useState(false)
  const [employeesOpen, setEmployeesOpen] = useState(false)
  const [savingCustomer, setSavingCustomer] = useState(false)
  const [savingEmployee, setSavingEmployee] = useState(false)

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

  const chooseCustomer = (customer: Customer) => {
    setSelectedCustomer(customer)
    setCustomerQuery('')
    setSelectedEmployee('')
    setEmployeeQuery('')
    setCustomersOpen(false)
  }

  const clearCustomer = () => {
    setSelectedCustomer(null)
    setSelectedEmployee('')
    setCustomerQuery('')
    setEmployeeQuery('')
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
    if (!await onCreateOrder(selectedCustomer, selectedEmployee, quantity, notes)) return
    clearCustomer()
    setQuantity('')
    setNotes('')
  }

  return (
    <form className={`order-composer ${compact ? 'order-composer--compact' : ''}`} onSubmit={submit}>
      <div className="composer-heading">
        <div className="composer-icon"><Flower2 size={21} /></div>
        <div>
          <h2>Record an order</h2>
          <p>Log a showroom request in a few seconds.</p>
        </div>
      </div>

      <div className="field-group">
        <label htmlFor="order-customer">Showroom <span className="required">*</span></label>
        {selectedCustomer ? (
          <div className="selected-customer">
            <div className="selected-customer__avatar">{selectedCustomer.name.slice(0, 1).toUpperCase()}</div>
            <span>{selectedCustomer.name}</span>
            <span className="selected-badge"><Check size={13} /> Selected</span>
            <button type="button" className="icon-button" aria-label="Change showroom" onClick={clearCustomer}>
              <X size={16} />
            </button>
          </div>
        ) : (
          <div className="autocomplete">
            <Search size={17} className="input-icon" />
            <input
              id="order-customer"
              autoComplete="off"
              placeholder="Search or select a showroom..."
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
            <button type="button" className="input-chevron" onClick={() => setCustomersOpen((open) => !open)} aria-label="Show showrooms">
              <ChevronDown size={17} />
            </button>
            {customersOpen && (
              <div className="suggestion-menu">
                {customerMatches.map((customer) => (
                  <button type="button" key={customer.id} className="suggestion-item" onClick={() => chooseCustomer(customer)}>
                    <span className="suggestion-avatar"><UserRound size={15} /></span>
                    <span>{customer.name}</span>
                  </button>
                ))}
                {customerQuery.trim() && !customers.some((customer) => customer.name.toLocaleLowerCase() === customerQuery.trim().toLocaleLowerCase()) && (
                  <button type="button" className="suggestion-add" onClick={createCustomer} disabled={savingCustomer}>
                    <Plus size={16} /> {savingCustomer ? 'Adding showroom…' : `Add “${customerQuery.trim()}”`}
                  </button>
                )}
                {customerMatches.length === 0 && !customerQuery.trim() && <p className="suggestion-empty">No showrooms saved yet.</p>}
              </div>
            )}
          </div>
        )}
      </div>

      {selectedCustomer && (
        <div className="field-group">
          <label htmlFor="order-employee">Showroom employee <span className="optional">Optional</span></label>
          <div className="autocomplete">
            <UserRound size={17} className="input-icon" />
            <input
              id="order-employee"
              autoComplete="off"
              placeholder="Search showroom employee names..."
              value={employeeQuery || selectedEmployee}
              onFocus={() => setEmployeesOpen(true)}
              onChange={(event) => {
                setEmployeeQuery(event.target.value)
                setSelectedEmployee('')
                setEmployeesOpen(true)
              }}
            />
            <button type="button" className="input-chevron" onClick={() => setEmployeesOpen((open) => !open)} aria-label="Show employee names">
              <ChevronDown size={17} />
            </button>
            {employeesOpen && (
              <div className="suggestion-menu">
                {employeeMatches.map((employee) => (
                  <button
                    type="button"
                    key={employee.id}
                    className="suggestion-item"
                    onClick={() => {
                      setSelectedEmployee(employee.name)
                      setEmployeeQuery('')
                      setEmployeesOpen(false)
                    }}
                  >
                    <span className="suggestion-avatar"><UserRound size={15} /></span>
                    <span>{employee.name}</span>
                  </button>
                ))}
                {employeeQuery.trim() && !employeeMatches.some((employee) => employee.name.toLocaleLowerCase() === employeeQuery.trim().toLocaleLowerCase()) && (
                  <button type="button" className="suggestion-add" onClick={createEmployee} disabled={savingEmployee}>
                    <Plus size={16} /> {savingEmployee ? 'Saving employee…' : `Save “${employeeQuery.trim()}” for ${selectedCustomer.name}`}
                  </button>
                )}
                {employeeMatches.length === 0 && !employeeQuery.trim() && (
                  <p className="suggestion-empty">No employees saved for this showroom. Add names in Customers.</p>
                )}
              </div>
            )}
          </div>
          <span className="field-hint">Saved employee names will be suggested as you type.</span>
        </div>
      )}

      <div className="composer-inline-fields">
        <div className="field-group">
          <label htmlFor="order-quantity">Quantity <span className="optional">Optional</span></label>
          <input
            id="order-quantity"
            className="text-input"
            type="number"
            min="1"
            step="1"
            placeholder="e.g. 4"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </div>
        <div className="field-group">
          <label htmlFor="order-notes">Notes <span className="optional">Optional</span></label>
          <input
            id="order-notes"
            className="text-input"
            maxLength={2000}
            placeholder="Any special details..."
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
      </div>

      <button type="submit" className="button button-primary button-large composer-submit" disabled={!selectedCustomer || submitting}>
        <Check size={18} /> {submitting ? 'Saving order…' : 'Confirm order'}
      </button>
      <p className="timestamp-note">Order date and time are added automatically in India Standard Time.</p>
    </form>
  )
}
