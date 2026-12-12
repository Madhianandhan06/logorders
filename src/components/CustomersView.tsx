import { useMemo, useState } from 'react'
import { Check, Plus, Search, Trash2, UserRound, Users, X } from 'lucide-react'
import type { Customer, Employee } from '../types'

type Props = {
  customers: Customer[]
  employees: Employee[]
  onCreateCustomer: (name: string) => Promise<Customer | null>
  onRenameCustomer: (customerId: string, name: string) => Promise<boolean>
  onDeleteCustomer: (customer: Customer) => Promise<boolean>
  onAddEmployee: (customerId: string, name: string) => Promise<Employee | null>
  onDeleteEmployee: (employee: Employee) => Promise<boolean>
}

export default function CustomersView(props: Props) {
  const [query, setQuery] = useState('')
  const [newName, setNewName] = useState('')
  const [employeeNames, setEmployeeNames] = useState('')
  const [adding, setAdding] = useState(false)
  const [editId, setEditId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [employeeInputs, setEmployeeInputs] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const matches = useMemo(
    () => props.customers.filter((customer) => customer.name.toLowerCase().includes(query.trim().toLowerCase())),
    [props.customers, query],
  )

  const createCustomer = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    try {
      const customer = await props.onCreateCustomer(newName.trim())
      if (!customer) return
      const names = employeeNames.split(',').map((name) => name.trim()).filter(Boolean)
      for (const name of names) {
        const employee = await props.onAddEmployee(customer.id, name)
        if (!employee) return
      }
      setNewName('')
      setEmployeeNames('')
      setAdding(false)
    } finally {
      setSaving(false)
    }
  }

  const addEmployee = async (customerId: string) => {
    const name = employeeInputs[customerId]?.trim()
    if (!name) return
    const employee = await props.onAddEmployee(customerId, name)
    if (!employee) return
    setEmployeeInputs((current) => ({ ...current, [customerId]: '' }))
  }

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <p className="eyebrow">CUSTOMER DIRECTORY</p>
          <h1>Showrooms & employees</h1>
          <p className="page-description">Manage your showroom contacts and the employees who place orders.</p>
        </div>
        <button className="button button-primary" onClick={() => setAdding((value) => !value)}>
          {adding ? <X size={17} /> : <Plus size={17} />} {adding ? 'Cancel' : 'Add client'}
        </button>
      </div>

      {adding && (
        <form className="panel add-customer-form" onSubmit={createCustomer}>
          <h2>Add a showroom</h2>
          <div className="form-grid form-grid--customer">
            <div className="field-group">
              <label htmlFor="new-customer">Showroom name <span className="required">*</span></label>
              <input id="new-customer" className="text-input" value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="e.g. Sunrise Motors" maxLength={160} required />
            </div>
            <div className="field-group">
              <label htmlFor="new-employees">Employee names <span className="optional">Optional</span></label>
              <input id="new-employees" className="text-input" value={employeeNames} onChange={(event) => setEmployeeNames(event.target.value)} placeholder="Separate names with commas" />
              <span className="field-hint">You can also add more employees after creating the showroom.</span>
            </div>
          </div>
          <button type="submit" className="button button-primary" disabled={saving || !newName.trim()}>
            <Check size={16} /> {saving ? 'Saving…' : 'Save client'}
          </button>
        </form>
      )}

      <div className="toolbar">
        <div className="search-field">
          <Search size={17} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search showrooms..." aria-label="Search showrooms" />
        </div>
        <span className="muted-copy">{props.customers.length} {props.customers.length === 1 ? 'showroom' : 'showrooms'}</span>
      </div>

      {matches.length === 0 ? (
        <div className="empty-state panel">
          <div className="empty-icon"><Users size={22} /></div>
          <h3>{query ? 'No matching showrooms' : 'No clients added yet'}</h3>
          <p>{query ? 'Try another showroom name.' : 'Add your first showroom to start recording garland orders.'}</p>
          {!query && <button className="button button-secondary" onClick={() => setAdding(true)}><Plus size={16} /> Add client</button>}
        </div>
      ) : (
        <div className="customer-grid">
          {matches.map((customer) => {
            const customerEmployees = props.employees.filter((employee) => employee.customer_id === customer.id)
            const editing = editId === customer.id
            return (
              <article className="panel customer-card" key={customer.id}>
                <div className="customer-card-top">
                  <div className="customer-avatar">{customer.name.slice(0, 1).toUpperCase()}</div>
                  <div className="customer-card-title">
                    {editing ? (
                      <form
                        className="inline-edit"
                        onSubmit={async (event) => {
                          event.preventDefault()
                          if (await props.onRenameCustomer(customer.id, editName.trim())) setEditId(null)
                        }}
                      >
                        <input className="text-input" value={editName} onChange={(event) => setEditName(event.target.value)} maxLength={160} autoFocus required />
                        <button className="icon-button icon-button--green" aria-label="Save showroom name"><Check size={16} /></button>
                        <button type="button" className="icon-button" aria-label="Cancel edit" onClick={() => setEditId(null)}><X size={16} /></button>
                      </form>
                    ) : (
                      <>
                        <h3>{customer.name}</h3>
                        <span className="muted-copy">{customerEmployees.length} {customerEmployees.length === 1 ? 'employee' : 'employees'}</span>
                      </>
                    )}
                  </div>
                  {!editing && (
                    <div className="card-actions">
                      <button className="icon-button" title="Edit showroom name" aria-label={`Edit ${customer.name}`} onClick={() => { setEditId(customer.id); setEditName(customer.name) }}>✎</button>
                      <button className="icon-button icon-button--danger" title="Delete showroom" aria-label={`Delete ${customer.name}`} onClick={() => {
                        if (window.confirm(`Delete “${customer.name}”? This cannot be undone. Showrooms with order history cannot be deleted.`)) void props.onDeleteCustomer(customer)
                      }}><Trash2 size={15} /></button>
                    </div>
                  )}
                </div>
                <div className="employee-section">
                  <div className="employee-list">
                    {customerEmployees.map((employee) => (
                      <span className="employee-chip" key={employee.id}>
                        <UserRound size={13} /> {employee.name}
                        <button type="button" aria-label={`Remove employee ${employee.name}`} onClick={() => {
                          if (window.confirm(`Remove ${employee.name} from ${customer.name}?`)) void props.onDeleteEmployee(employee)
                        }}><X size={12} /></button>
                      </span>
                    ))}
                    {customerEmployees.length === 0 && <span className="muted-copy">No employees added yet</span>}
                  </div>
                  <div className="employee-add-row">
                    <input
                      className="text-input text-input--small"
                      placeholder="Employee name..."
                      value={employeeInputs[customer.id] ?? ''}
                      onChange={(event) => setEmployeeInputs((current) => ({ ...current, [customer.id]: event.target.value }))}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          void addEmployee(customer.id)
                        }
                      }}
                    />
                    <button className="button button-quiet button-small" disabled={!employeeInputs[customer.id]?.trim()} onClick={() => void addEmployee(customer.id)}>
                      <Plus size={15} /> Add employee
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
