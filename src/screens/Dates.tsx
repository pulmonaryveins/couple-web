import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { addToCalendar } from '../lib/calendar'
import { away, clock, daysTo, fromIso, inYear, isoOf, longDate, nextYearly, today } from '../lib/dates'
import { useApp } from '../store'
import type { DateLog, ImportantDay, PlannedDate, SharedDate, SharedDay } from '../types'
import { Icon, PhotoGrid } from '../ui'

const DOT = { plan: '#C4205E', theirs: '#14788A', day: '#1F1833', theirDay: '#1F1833', past: '#8C84A3' }

// theirs / theirDay: the partner's shared items, shown read only.
type Ev = { kind: 'plan'; item: PlannedDate } | { kind: 'day'; item: ImportantDay } | { kind: 'theirs'; item: SharedDate } | { kind: 'theirDay'; item: SharedDay } | { kind: 'past'; item: DateLog }

export function Dates() {
  const { go, openForm, say, settings, w } = useApp()
  const plans = useLiveQuery(() => db.plans.toArray(), []) ?? []
  const days = useLiveQuery(() => db.days.toArray(), []) ?? []
  const logs = useLiveQuery(() => db.logs.orderBy('date').reverse().toArray(), []) ?? []
  const theirPlans = useLiveQuery(() => db.partnerPlans.toArray(), []) ?? []
  const theirDays = useLiveQuery(() => db.partnerDays.toArray(), []) ?? []
  const now = today()
  const next = [...plans, ...theirPlans].filter((p) => p.date >= now).sort((a, b) => (a.date + (a.time ?? '') < b.date + (b.time ?? '') ? -1 : 1))[0]
  const [picked, setDay] = useState<string | null>(null)
  const [pickedMonth, setMonth] = useState<string | null>(null)
  const day = picked ?? next?.date ?? now
  const month = pickedMonth ?? day.slice(0, 7)
  const [cy, cm] = month.split('-').map(Number)

  const onDay = (iso: string): Ev[] => {
    const y = Number(iso.slice(0, 4))
    return [
      ...plans.filter((p) => p.date === iso).map((item) => ({ kind: 'plan' as const, item })),
      ...theirPlans.filter((p) => p.date === iso).map((item) => ({ kind: 'theirs' as const, item })),
      ...days.filter((d) => isoOf(inYear(y, d.month, d.day)) === iso).map((item) => ({ kind: 'day' as const, item })),
      ...theirDays.filter((d) => isoOf(inYear(y, d.month, d.day)) === iso).map((item) => ({ kind: 'theirDay' as const, item })),
      ...logs.filter((l) => l.date === iso).map((item) => ({ kind: 'past' as const, item })),
    ]
  }
  const moveMonth = (n: number) => setMonth(isoOf(new Date(cy, cm - 1 + n, 1, 12)).slice(0, 7))
  const firstWeekday = new Date(cy, cm - 1, 1).getDay()
  const cells = Array.from({ length: new Date(cy, cm, 0).getDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)
  const events = onDay(day)
  const future = day >= now
  const remind = settings.reminderMinutesBefore ?? undefined
  const remindText = remind ? `reminder ${remind >= 1440 ? `${remind / 1440} day${remind > 1440 ? 's' : ''}` : `${remind / 60} hour${remind > 60 ? 's' : ''}`} before` : ''

  const toCalendar = async (e: Ev) => {
    const r = e.kind === 'plan' || e.kind === 'theirs'
      ? await addToCalendar({ uid: `${e.item.id}@couple-notes`, title: e.item.title, date: e.item.date, time: e.item.time, alertMinutesBefore: remind })
      : e.kind === 'day' || e.kind === 'theirDay'
        ? await addToCalendar({ uid: `${e.item.id}@couple-notes`, title: e.item.title, date: isoOf(nextYearly(e.item.month, e.item.day)), yearly: true, alertMinutesBefore: remind })
        : 'cancelled'
    if (r === 'downloaded') say('Calendar file saved. Open it to add the event.')
  }

  return (
    <main className="screen">
      <h1 className="h1">Dates</h1>

      <section className="stack gap8">
        <div className="row">
          <h2 className="h2">{new Date(cy, cm - 1, 1, 12).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2>
          <div style={{ display: 'flex' }}>
            <button className="icon-btn" aria-label="Previous month" onClick={() => moveMonth(-1)}>{Icon.prev}</button>
            <button className="icon-btn" aria-label="Next month" onClick={() => moveMonth(1)}>{Icon.next}</button>
          </div>
        </div>
        <div className="cal-head" aria-hidden="true">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <span key={d}>{d}</span>)}</div>
        <div className="cal">
          {cells.map((iso, i) => {
            const ev = onDay(iso)
            const on = iso === day
            return (
              <button key={iso} aria-pressed={on} className={iso === now ? 'today' : undefined} onClick={() => { setDay(iso); setMonth(month) }}
                aria-label={longDate(fromIso(iso)) + (ev.length ? ', ' + ev.map((e) => ('title' in e.item ? e.item.title : e.item.place)).join(', ') : '')}
                style={i === 0 ? { gridColumnStart: firstWeekday + 1 } : undefined}>
                {i + 1}<span className="dot" style={{ background: ev.length ? (on ? '#fff' : DOT[ev[0].kind]) : 'transparent' }} />
              </button>
            )
          })}
        </div>
        <div className="legend">
          <span><span className="dot" style={{ background: DOT.plan }} />{theirPlans.length ? 'Yours' : 'Planned'}</span>
          {!!theirPlans.length && <span><span className="dot" style={{ background: DOT.theirs }} />{w.Name}'s</span>}
          <span><span className="dot" style={{ background: DOT.day }} />Important</span>
          <span><span className="dot" style={{ background: DOT.past }} />Past</span>
        </div>
      </section>

      <section className="card lg" style={{ padding: 18 }}>
        <h2 className="h2 sm">{longDate(fromIso(day))}</h2>
        {events.map((e) => (
          <div key={e.item.id} className="stack gap8" style={{ paddingTop: 8, borderTop: '1px solid var(--line)' }}>
            <div className="row">
              <span className="stack" style={{ gap: 2 }}>
                <span style={{ fontWeight: 600 }}>{'title' in e.item ? e.item.title : e.item.place}</span>
                <span className="small muted">
                  {e.kind === 'plan' && [clock(e.item.time), e.item.shared ? 'shared' : 'only me', e.item.date >= now && remindText].filter(Boolean).join(', ')}
                  {e.kind === 'theirs' && [clock(e.item.time), `added by ${w.name}`, e.item.date >= now && remindText].filter(Boolean).join(', ')}
                  {e.kind === 'day' && `Every year, ${e.item.shared ? 'shared' : 'only me'}`}
                  {e.kind === 'theirDay' && `Every year, added by ${w.name}`}
                  {e.kind === 'past' && (e.item.enjoyed ? `${w.Subj} enjoyed: ${e.item.enjoyed}` : 'You went on this date')}
                </span>
              </span>
              {(e.kind === 'plan' || e.kind === 'day') && (
                <button className="link" style={{ padding: '0 4px' }} aria-label={`Edit ${e.item.title}`}
                  onClick={() => openForm(e.kind === 'plan'
                    ? { kind: 'plan', id: e.item.id, vals: { a: e.item.title, date: e.item.date, time: e.item.time ?? '' }, shared: e.item.shared, photoIds: e.item.photoIds }
                    : { kind: 'day', id: e.item.id, vals: { a: e.item.title, date: day }, shared: e.item.shared, photoIds: e.item.photoIds })}>Edit</button>
              )}
            </div>
            {e.kind !== 'past' && (e.kind === 'day' || e.kind === 'theirDay' || e.item.date >= now) && (
              <button className="btn md outline" onClick={() => toCalendar(e)}>Add to iPhone Calendar</button>
            )}
          </div>
        ))}
        <PhotoGrid ids={events.flatMap((e) => e.item.photoIds)} />
        {!events.length && <p className="muted">Nothing on this day.</p>}
        {next && next.date === day && <button className="btn md" onClick={() => go({ name: 'brief' })}>Get ready</button>}
        <div className="grid2">
          <button className="btn md outline" onClick={() => (future
            ? openForm({ kind: 'plan', vals: { date: day, time: '18:00' }, shared: settings.defaultDateShared })
            : openForm({ kind: 'log', vals: { date: day } }))}>{future ? 'Plan a date' : 'Log a date'}</button>
          <button className="btn md outline" onClick={() => openForm({ kind: 'day', vals: { date: day }, shared: settings.defaultDateShared })}>Important day</button>
        </div>
      </section>

      <section className="stack gap10">
        <h2 className="h2">Important days</h2>
        <div className="stack divided">
          {[...days, ...theirDays].map((d) => ({ d, at: nextYearly(d.month, d.day) })).sort((a, b) => a.at.getTime() - b.at.getTime()).map(({ d, at }) => (
            <div key={d.id} className="row" style={{ padding: '12px 0' }}>
              <span className="stack" style={{ gap: 2 }}><span style={{ fontWeight: 600 }}>{d.title}</span><span className="small muted">{longDate(at)}{'shared' in d ? '' : `, added by ${w.name}`}</span></span>
              <span style={{ flexShrink: 0, fontWeight: 600 }}>{away(daysTo(at))}</span>
            </div>
          ))}
        </div>
        {!days.length && !theirDays.length && <p className="muted">Birthdays, anniversaries, the day you met.</p>}
      </section>

      <section className="stack">
        <div className="row">
          <h2 className="h2">How dates went</h2>
          <button className="link" style={{ padding: '0 4px' }} onClick={() => openForm({ kind: 'log', vals: { date: day <= now ? day : now } })}>Log a date</button>
        </div>
        <p className="small muted" style={{ margin: '0 0 12px' }}>Only you see these.</p>
        <div className="stack divided">
          {logs.map((l) => (
            <div key={l.id} className="stack gap6" style={{ padding: '14px 0' }}>
              <span className="stack" style={{ gap: 2 }}><span style={{ fontWeight: 600 }}>{l.place}</span><span className="small muted">{longDate(fromIso(l.date))}</span></span>
              {l.enjoyed && <span>{w.Subj} enjoyed: {l.enjoyed}</span>}
              {l.lesson && <span className="muted">Next time: {l.lesson}</span>}
              <PhotoGrid ids={l.photoIds} />
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}
