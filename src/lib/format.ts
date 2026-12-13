export const timeZone = 'Asia/Kolkata'

export function capitalizeFirst(value: string): string {
  const [first, ...rest] = value.trim()
  return first ? `${first.toLocaleUpperCase()}${rest.join('')}` : ''
}

const dateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})
const timeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone,
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
})
const monthFormatter = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })

export function getLocalDateKey(value: string | Date): string {
  const parts = dateKeyFormatter.formatToParts(value instanceof Date ? value : new Date(value))
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return `${read('year')}-${read('month')}-${read('day')}`
}

export function getLocalMonthKey(value: string | Date): string {
  return getLocalDateKey(value).slice(0, 7)
}

export function formatDate(value: string): string {
  return dateFormatter.format(new Date(value))
}

export function formatTime(value: string): string {
  return timeFormatter.format(new Date(value))
}

export function formatDateTime(value: string): string {
  return `${formatDate(value)} · ${formatTime(value)}`
}

export function monthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number)
  return monthFormatter.format(new Date(Date.UTC(year, month - 1, 1, 12)))
}
