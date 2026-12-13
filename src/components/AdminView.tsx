import { useState } from 'react'
import { ShieldCheck, UserRound } from 'lucide-react'
import type { AdminAccount, UserRole } from '../types'

import { tw } from '../lib/tailwindStyles'
type Props = {
  accounts: AdminAccount[]
  currentUserId: string
  activeAccountId: string | null
  onSelectAccount: (accountId: string) => void
  onChangeRole: (accountId: string, role: UserRole) => Promise<boolean>
}

function AccountRow({
  account,
  active,
  onSelectAccount,
  onChangeRole,
}: {
  account: AdminAccount
  active: boolean
  onSelectAccount: (accountId: string) => void
  onChangeRole: (accountId: string, role: UserRole) => Promise<boolean>
}) {
  const [role, setRole] = useState<UserRole>(account.role)
  const [saving, setSaving] = useState(false)

  const saveRole = async () => {
    setSaving(true)
    try {
      if (!await onChangeRole(account.id, role)) setRole(account.role)
    } finally {
      setSaving(false)
    }
  }

  return (
    <tr>
      <td><div className={tw("table-customer")}><span className={tw("table-avatar")}><UserRound size={15} /></span><strong>{account.email}</strong></div></td>
      <td>{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date(account.created_at))}</td>
      <td>
        <div className={tw("admin-role-control")}>
          <select className={tw("select-input")} aria-label={`Role for ${account.email}`} value={role} onChange={(event) => setRole(event.target.value as UserRole)}>
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
          <button className={tw("button button-secondary button-small")} disabled={saving || role === account.role} onClick={() => void saveRole()}>
            {saving ? 'Saving…' : 'Save role'}
          </button>
        </div>
      </td>
      <td>
        <button className={tw("button button-quiet button-small")} onClick={() => onSelectAccount(account.id)}>
          {active ? 'Current workspace' : 'Open workspace'}
        </button>
      </td>
    </tr>
  )
}

export default function AdminView({ accounts, currentUserId, activeAccountId, onSelectAccount, onChangeRole }: Props) {
  return (
    <section className={tw("page-section")}>
      <div className={tw("page-heading")}>
        <div>
          <p className={tw("eyebrow")}>ACCESS CONTROL</p>
          <h1>Admin</h1>
          <p className={tw("page-description")}>Manage account roles or open an account workspace to review and manage its records.</p>
        </div>
        <div className={tw("record-count")}><strong>{accounts.length}</strong><span>accounts</span></div>
      </div>
      <div className={tw("panel table-panel")}>
        <div className={tw("settings-section-heading")}>
          <div className={tw("settings-icon")}><ShieldCheck size={20} /></div>
          <div><h2>Accounts</h2><p>Users can access only their own data. Admins can access every account workspace.</p></div>
        </div>
        {accounts.length ? (
          <div className={tw("table-scroll")}>
            <table className={tw("data-table")}>
              <thead><tr><th>Account</th><th>Created</th><th>Role</th><th>Workspace</th></tr></thead>
              <tbody>
                {accounts.map((account) => (
                  <AccountRow
                    key={account.id}
                    account={account}
                    active={activeAccountId === account.id || (!activeAccountId && currentUserId === account.id)}
                    onSelectAccount={onSelectAccount}
                    onChangeRole={onChangeRole}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={tw("empty-state table-empty")}><h3>No accounts found</h3><p>Accounts will appear here after they sign up.</p></div>
        )}
      </div>
    </section>
  )
}
