import { useMemo, useState } from 'react'
import { Check, Plus, Search, Trash2, UserRound, Users, X } from 'lucide-react'
import type { Customer, Employee } from '../types'

import { tw } from '../lib/tailwindStyles'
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
  const existingClient = props.customers.find(
    (customer) => customer.name.trim().toLocaleLowerCase() === newName.trim().toLocaleLowerCase(),
  )

  const createCustomer = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!newName.trim() || existingClient) return
    setSaving(true)
    try {
      const customer = await props.onCreateCustomer(newName.trim())
      if (!customer) return
      setNewName('')
      setEmployeeNames('')
      setAdding(false)
      const names = employeeNames.split(',').map((name) => name.trim()).filter(Boolean)
      for (const name of names) {
        const employee = await props.onAddEmployee(customer.id, name)
        if (!employee) return
      }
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
    <section className={tw("page-section")}>
      <div className={tw("page-heading")}>
        <div>
          <p className={tw("eyebrow")}>EMPLOYEE NAME DIRECTORY</p>
          <h1>Employee names & contacts</h1>
          <p className={tw("page-description")}>Manage the names used for orders and their associated employee contacts.</p>
        </div>
        <button className={tw("button button-primary")} onClick={() => setAdding((value) => !value)}>
          {adding ? <X size={17} /> : <Plus size={17} />} {adding ? 'Cancel' : 'Add employee name'}
        </button>
      </div>

      {adding && (
        <form className={tw("panel add-customer-form")} onSubmit={createCustomer}>
          <h2>Add an employee name</h2>
          <div className={tw("form-grid form-grid--customer")}>
            <div className={tw("field-group")}>
              <label htmlFor="new-customer">Employee name <span className={tw("required")}>*</span></label>
              <input id="new-customer" className={tw("text-input")} list="client-name-suggestions" value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="Start typing an employee name..." maxLength={160} required />
              <datalist id="client-name-suggestions">
                {props.customers.map((customer) => <option key={customer.id} value={customer.name} />)}
              </datalist>
              <span className={tw("field-hint")}>
                {existingClient ? 'This employee name is already saved.' : 'Existing employee names will be suggested as you type.'}
              </span>
            </div>
            <div className={tw("field-group")}>
              <label htmlFor="new-employees">Contact names <span className={tw("optional")}>Optional</span></label>
              <input id="new-employees" className={tw("text-input")} value={employeeNames} onChange={(event) => setEmployeeNames(event.target.value)} placeholder="Separate names with commas" />
              <span className={tw("field-hint")}>You can add more contacts after saving this employee name.</span>
            </div>
          </div>
          <button type="submit" className={tw("button button-primary")} disabled={saving || !newName.trim() || Boolean(existingClient)}>
            <Check size={16} /> {saving ? 'Saving…' : 'Save employee name'}
          </button>
        </form>
      )}

      <div className={tw("toolbar")}>
        <div className={tw("search-field")}>
          <Search size={17} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search employee names..." aria-label="Search employee names" />
        </div>
        <span className={tw("muted-copy")}>{props.customers.length} {props.customers.length === 1 ? 'employee name' : 'employee names'}</span>
      </div>

      {matches.length === 0 ? (
        <div className={tw("empty-state panel")}>
          <div className={tw("empty-icon")}><Users size={22} /></div>
          <h3>{query ? 'No matching employee names' : 'No employee names added yet'}</h3>
          <p>{query ? 'Try another employee name.' : 'Add your first employee name to start recording orders.'}</p>
          {!query && <button className={tw("button button-secondary")} onClick={() => setAdding(true)}><Plus size={16} /> Add employee name</button>}
        </div>
      ) : (
        <div className={tw("customer-grid")}>
          {matches.map((customer) => {
            const customerEmployees = props.employees.filter((employee) => employee.customer_id === customer.id)
            const editing = editId === customer.id
            return (
              <article className={tw("panel customer-card")} key={customer.id}>
                <div className={tw("customer-card-top")}>
                  <div className={tw("customer-avatar")}>{customer.name.slice(0, 1).toUpperCase()}</div>
                  <div className={tw("customer-card-title")}>
                    {editing ? (
                      <form
                        className={tw("inline-edit")}
                        onSubmit={async (event) => {
                          event.preventDefault()
                          if (await props.onRenameCustomer(customer.id, editName.trim())) setEditId(null)
                        }}
                      >
                        <input className={tw("text-input")} value={editName} onChange={(event) => setEditName(event.target.value)} maxLength={160} autoFocus required />
                        <button className={tw("icon-button icon-button--green")} aria-label="Save employee name"><Check size={16} /></button>
                        <button type="button" className={tw("icon-button")} aria-label="Cancel edit" onClick={() => setEditId(null)}><X size={16} /></button>
                      </form>
                    ) : (
                      <>
                        <h3>{customer.name}</h3>
                        <span className={tw("muted-copy")}>{customerEmployees.length} {customerEmployees.length === 1 ? 'employee' : 'employees'}</span>
                      </>
                    )}
                  </div>
                  {!editing && (
                    <div className={tw("card-actions")}>
                      <button className={tw("icon-button")} title="Edit employee name" aria-label={`Edit ${customer.name}`} onClick={() => { setEditId(customer.id); setEditName(customer.name) }}>✎</button>
                      <button className={tw("icon-button icon-button--danger")} title="Delete employee name" aria-label={`Delete ${customer.name}`} onClick={() => {
                        if (window.confirm(`Delete “${customer.name}”? This cannot be undone. Employee names with order history cannot be deleted.`)) void props.onDeleteCustomer(customer)
                      }}><Trash2 size={15} /></button>
                    </div>
                  )}
                </div>
                <div className={tw("employee-section")}>
                  <div className={tw("employee-list")}>
                    {customerEmployees.map((employee) => (
                      <span className={tw("employee-chip")} key={employee.id}>
                        <UserRound size={13} /> {employee.name}
                        <button type="button" aria-label={`Remove employee ${employee.name}`} onClick={() => {
                          if (window.confirm(`Remove ${employee.name} from ${customer.name}?`)) void props.onDeleteEmployee(employee)
                        }}><X size={12} /></button>
                      </span>
                    ))}
                    {customerEmployees.length === 0 && <span className={tw("muted-copy")}>No employees added yet</span>}
                  </div>
                  <div className={tw("employee-add-row")}>
                    <input
                      className={tw("text-input text-input--small")}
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
                    <button className={tw("button button-quiet button-small")} disabled={!employeeInputs[customer.id]?.trim()} onClick={() => void addEmployee(customer.id)}>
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
