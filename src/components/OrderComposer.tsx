import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, Check, Minus, Plus, Trash2 } from 'lucide-react'
import type { Customer } from '../types'
import { getLocalDateKey } from '../lib/format'

import { tw } from '../lib/tailwindStyles'

type Props = {
  customers: Customer[]
  submitting: boolean
  addingCustomer: boolean
  onAddingCustomerChange: (adding: boolean) => void
  onCreateCustomer: (name: string) => Promise<Customer | null>
  onCreateOrder: (customer: Customer, quantity: string, orderDate: string) => Promise<boolean>
  compact?: boolean
}

type DraftOrder = {
  customer: Customer
  quantity: string
  orderDate: string
}

export default function OrderComposer({
  customers,
  submitting,
  addingCustomer,
  onAddingCustomerChange,
  onCreateCustomer,
  onCreateOrder,
  compact = false,
}: Props) {
  const [savingCustomer, setSavingCustomer] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [draftOrders, setDraftOrders] = useState<DraftOrder[]>([])
  const [draftError, setDraftError] = useState('')
  const [finalizingOrders, setFinalizingOrders] = useState(false)
  const finalizingOrdersRef = useRef(false)
  const newCustomerInputRef = useRef<HTMLInputElement>(null)

  const sortedCustomers = useMemo(
    () => [...customers].sort((a, b) => a.name.localeCompare(b.name)),
    [customers],
  )
  const duplicateCustomer = customers.some(
    (customer) => customer.name.trim().toLocaleLowerCase() === newCustomerName.trim().toLocaleLowerCase(),
  )
  const locked = finalizingOrders || submitting

  useEffect(() => {
    if (!addingCustomer) return
    newCustomerInputRef.current?.focus()
    newCustomerInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [addingCustomer])

  const saveNewCustomer = async () => {
    const name = newCustomerName.trim()
    if (!name || duplicateCustomer) return
    setSavingCustomer(true)
    try {
      const customer = await onCreateCustomer(name)
      if (customer) {
        setNewCustomerName('')
        onAddingCustomerChange(false)
      }
    } finally {
      setSavingCustomer(false)
    }
  }

  const addCustomerToDraft = (customer: Customer) => {
    setDraftError('')
    setDraftOrders((current) => current.some((draft) => draft.customer.id === customer.id)
      ? current
      : [...current, {
        customer,
        quantity: '1',
        orderDate: getLocalDateKey(new Date()),
      }])
  }

  const updateDraft = (customerId: string, update: (draft: DraftOrder) => DraftOrder) => {
    setDraftOrders((current) => current.map((draft) =>
      draft.customer.id === customerId ? update(draft) : draft,
    ))
    setDraftError('')
  }

  const adjustQuantity = (draft: DraftOrder, amount: number) => {
    updateDraft(draft.customer.id, (current) => {
      const quantity = Number(current.quantity)
      const validQuantity = Number.isInteger(quantity) && quantity > 0 ? quantity : 1
      return { ...current, quantity: String(Math.max(1, validQuantity + amount)) }
    })
  }

  const finalizeOrders = async () => {
    if (!draftOrders.length || finalizingOrdersRef.current) return

    const invalidDraft = draftOrders.find((draft) => {
      const quantity = Number(draft.quantity)
      return !Number.isInteger(quantity) || quantity < 1
    })
    if (invalidDraft) {
      setDraftError(`Enter a whole-number quantity greater than zero for ${invalidDraft.customer.name}.`)
      return
    }

    finalizingOrdersRef.current = true
    setDraftError('')
    setFinalizingOrders(true)
    try {
      for (const draft of draftOrders) {
        const orderDate = draft.orderDate || getLocalDateKey(new Date())
        const saved = await onCreateOrder(draft.customer, draft.quantity, orderDate)
        if (!saved) break
        setDraftOrders((current) => current.filter((item) => item.customer.id !== draft.customer.id))
      }
    } finally {
      finalizingOrdersRef.current = false
      setFinalizingOrders(false)
    }
  }

  return (
    <form
      className={tw(`order-composer ${compact ? 'order-composer--compact order-composer--batch' : ''}`)}
      onSubmit={(event) => event.preventDefault()}
    >
      <div className={tw("field-group")}>
        <div className="order-name-picker" role="group" aria-label="Choose employee names">
          {sortedCustomers.map((customer) => {
            const selected = draftOrders.some((draft) => draft.customer.id === customer.id)
            return (
              <button
                type="button"
                key={customer.id}
                className={`order-name-option${selected ? ' order-name-option--selected' : ''}`}
                aria-pressed={selected}
                disabled={selected || locked}
                onClick={() => addCustomerToDraft(customer)}
              >
                {selected && <Check size={12} aria-hidden="true" />}
                <span>{customer.name}</span>
              </button>
            )
          })}
          {sortedCustomers.length === 0 && (
            <p className="order-name-empty">No employee names saved yet. Add a name to get started.</p>
          )}
        </div>
      </div>

      {addingCustomer && (
        <div className={tw("composer-add-client-form")} id="order-add-client-form">
          <div className={tw("field-group")}>
            <label htmlFor="order-new-client">Employee name <span className={tw("required")}>*</span></label>
            <input
              id="order-new-client"
              ref={newCustomerInputRef}
              className={tw("text-input")}
              value={newCustomerName}
              disabled={locked || savingCustomer}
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
          <button
            type="button"
            className={tw("button button-primary button-small")}
            onClick={() => void saveNewCustomer()}
            disabled={locked || savingCustomer || !newCustomerName.trim() || duplicateCustomer}
          >
            <Check size={15} /> {savingCustomer ? 'Saving name…' : 'Save employee name'}
          </button>
        </div>
      )}

      <div className="order-draft-list" aria-label="Orders awaiting confirmation">
        <div className="order-draft-heading" aria-live="polite">
          <strong>Batch draft · {draftOrders.length} {draftOrders.length === 1 ? 'order' : 'orders'}</strong>
          <button
            type="button"
            className="order-draft-clear"
            disabled={!draftOrders.length || locked}
            onClick={() => {
              setDraftOrders([])
              setDraftError('')
            }}
          >
            Clear batch
          </button>
        </div>
        {draftOrders.length > 0 ? (
          <div className="order-draft-grid">
            {draftOrders.map((draft) => (
              <div className="order-draft-item" key={draft.customer.id}>
                <div className="order-draft-item-heading">
                  <strong className="order-draft-name" title={draft.customer.name}>{draft.customer.name}</strong>
                  <button
                    type="button"
                    className={tw("icon-button icon-button--danger")}
                    aria-label={`Remove ${draft.customer.name} from batch`}
                    disabled={locked}
                    onClick={() => {
                      setDraftOrders((current) => current.filter((item) => item.customer.id !== draft.customer.id))
                      setDraftError('')
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="order-draft-fields">
                  <label className="order-draft-quantity">
                    <span>Quantity</span>
                    <span className="order-quantity-stepper">
                      <button
                        type="button"
                        aria-label={`Decrease quantity for ${draft.customer.name}`}
                        disabled={locked || Number(draft.quantity) <= 1}
                        onClick={() => adjustQuantity(draft, -1)}
                      >
                        <Minus size={14} />
                      </button>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={draft.quantity}
                        disabled={locked}
                        aria-label={`Quantity for ${draft.customer.name}`}
                        onChange={(event) => updateDraft(draft.customer.id, (current) => ({ ...current, quantity: event.target.value }))}
                      />
                      <button
                        type="button"
                        aria-label={`Increase quantity for ${draft.customer.name}`}
                        disabled={locked}
                        onClick={() => adjustQuantity(draft, 1)}
                      >
                        <Plus size={14} />
                      </button>
                    </span>
                  </label>
                  <label className="order-draft-date">
                    <span><CalendarDays size={14} aria-hidden="true" /> Order date</span>
                    <input
                      type="date"
                      value={draft.orderDate}
                      disabled={locked}
                      required
                      aria-label={`Order date for ${draft.customer.name}`}
                      onChange={(event) => updateDraft(draft.customer.id, (current) => ({
                        ...current,
                        orderDate: event.target.value || getLocalDateKey(new Date()),
                      }))}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="order-draft-empty">Choose names above, set each quantity and date, then confirm to save the batch.</p>
        )}
      </div>

      {draftError && <p className="order-draft-error" role="alert">{draftError}</p>}

      <div className="order-draft-actions order-draft-actions--confirm">
        <button
          type="button"
          className={tw("button button-primary button-large")}
          onClick={() => void finalizeOrders()}
          disabled={!draftOrders.length || locked}
        >
          <Check size={18} /> {locked ? 'Saving batch…' : `Confirm & save batch (${draftOrders.length})`}
        </button>
      </div>
      {!compact && <p className={tw("timestamp-note")}>Order date and time are added automatically in India Standard Time.</p>}
    </form>
  )
}
