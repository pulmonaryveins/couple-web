// Local-date helpers. Dates are stored as YYYY-MM-DD in the phone's local time.
const DAY = 86400000
export const noon = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)
export const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const fromIso = (s: string) => new Date(s + 'T12:00:00')
export const today = () => isoOf(new Date())
export const shift = (n: number, from = new Date()) => { const d = noon(from); d.setDate(d.getDate() + n); return isoOf(d) }
export const daysTo = (d: Date, from = new Date()) => Math.round((noon(d).getTime() - noon(from).getTime()) / DAY)
export const away = (n: number) => (n < 0 ? 'already passed' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`)
export const longDate = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
export const shortDate = (iso: string) => fromIso(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
export const nowTime = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
export const clock = (t?: string) => {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}
export const whenText = (date?: string, time?: string) => [date && longDate(fromIso(date)), clock(time)].filter(Boolean).join(', ')

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0

/** Date of a yearly day in a given year. 29 February falls on 28 February in other years. */
export function inYear(year: number, month: number, day: number) {
  const d = month === 2 && day === 29 && !isLeap(year) ? 28 : day
  return new Date(year, month - 1, d, 12)
}

/** Next time a yearly day comes round, today included. month is 1-12. */
export function nextYearly(month: number, day: number, from = new Date()) {
  const now = noon(from)
  const x = inYear(now.getFullYear(), month, day)
  return x < now ? inYear(now.getFullYear() + 1, month, day) : x
}
