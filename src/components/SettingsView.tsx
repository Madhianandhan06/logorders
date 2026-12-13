import { useState } from 'react'
import { Save, Store } from 'lucide-react'
import type { AppSettings } from '../types'

import { tw } from '../lib/tailwindStyles'
type Props = { settings: AppSettings; saving: boolean; onSave: (settings: AppSettings) => Promise<boolean> }

export default function SettingsView({ settings, saving, onSave }: Props) {
  const [draft, setDraft] = useState(settings)
  const update = (key: keyof AppSettings, value: string) => setDraft((current) => ({ ...current, [key]: value }))

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await onSave(draft)
  }

  return (
    <section className={tw("page-section")}>
      <div className={tw("page-heading")}>
        <div><p className={tw("eyebrow")}>YOUR BUSINESS</p><h1>Settings</h1><p className={tw("page-description")}>These details appear on your monthly PDF reports.</p></div>
      </div>
      <form className={tw("panel settings-form")} onSubmit={submit}>
        <div className={tw("settings-section-heading")}><div className={tw("settings-icon")}><Store size={20} /></div><div><h2>Business details</h2><p>Keep your report branding up to date.</p></div></div>
        <div className={tw("settings-fields")}>
          <div className={tw("field-group")}><label htmlFor="business-name">Business name <span className={tw("required")}>*</span></label><input id="business-name" className={tw("text-input")} value={draft.business_name} onChange={(event) => update('business_name', event.target.value)} maxLength={160} required /></div>
          <div className={tw("field-group")}><label htmlFor="report-title">Default PDF report title <span className={tw("required")}>*</span></label><input id="report-title" className={tw("text-input")} value={draft.report_title} onChange={(event) => update('report_title', event.target.value)} maxLength={160} required /></div>
          <div className={tw("field-group")}><label htmlFor="business-address">Business address <span className={tw("optional")}>Optional</span></label><textarea id="business-address" className={tw("text-input textarea")} value={draft.business_address} onChange={(event) => update('business_address', event.target.value)} maxLength={400} rows={3} /></div>
          <div className={tw("field-group")}><label htmlFor="business-phone">Business phone number <span className={tw("optional")}>Optional</span></label><input id="business-phone" className={tw("text-input")} type="tel" value={draft.business_phone} onChange={(event) => update('business_phone', event.target.value)} maxLength={40} /></div>
        </div>
        <div className={tw("settings-footer")}><span className={tw("muted-copy")}>Changes are saved to your account.</span><button className={tw("button button-primary")} type="submit" disabled={saving || !draft.business_name.trim() || !draft.report_title.trim()}><Save size={16} /> {saving ? 'Saving…' : 'Save settings'}</button></div>
      </form>
    </section>
  )
}
