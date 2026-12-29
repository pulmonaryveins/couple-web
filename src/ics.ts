export interface IcsEvent {
  uid: string
  title: string
  date: string            // YYYY-MM-DD, local
  time?: string           // HH:MM, local. Missing = all-day
  durationMinutes?: number
  alertMinutesBefore?: number
  yearly?: boolean
  now?: Date             // for DTSTAMP, injectable for tests
}

const esc = (s: string) => s.replace(/[\\;,]/g, (c) => '\\' + c).replace(/\r?\n/g, '\\n')
const compact = (d: string) => d.replaceAll('-', '')
const pad = (n: number) => String(n).padStart(2, '0')

function addDays(date: string, days: number) {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

// Floating local times (no Z, no TZID): the event stays at 19:00 wherever the phone is.
function localStamp(date: string, minutesFromMidnight: number) {
  const day = addDays(date, Math.floor(minutesFromMidnight / 1440))
  const m = ((minutesFromMidnight % 1440) + 1440) % 1440
  return `${compact(day)}T${pad(Math.floor(m / 60))}${pad(m % 60)}00`
}

export function buildIcs(e: IcsEvent): string {
  const stamp = (e.now ?? new Date()).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//couple-notes//EN', 'BEGIN:VEVENT',
    `UID:${e.uid}`, `DTSTAMP:${stamp}`, `SUMMARY:${esc(e.title)}`]

  if (e.time) {
    const [h, m] = e.time.split(':').map(Number)
    const start = h * 60 + m
    lines.push(`DTSTART:${localStamp(e.date, start)}`, `DTEND:${localStamp(e.date, start + (e.durationMinutes ?? 120))}`)
  } else {
    lines.push(`DTSTART;VALUE=DATE:${compact(e.date)}`, `DTEND;VALUE=DATE:${compact(addDays(e.date, 1))}`)
  }

  if (e.yearly) lines.push('RRULE:FREQ=YEARLY')
  if (e.alertMinutesBefore != null) {
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`,
      `TRIGGER:-PT${e.alertMinutesBefore}M`, 'END:VALARM')
  }
  lines.push('END:VEVENT', 'END:VCALENDAR')
  return lines.join('\r\n') + '\r\n'
}
