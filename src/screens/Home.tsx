import { useLiveQuery } from 'dexie-react-hooks'
import { db, getKV, setKV } from '../db'
import { away, daysTo, fromIso, today, whenText } from '../lib/dates'
import { allNotes, QUIZ, useApp } from '../store'
import { Avatar } from '../ui'

export function Home() {
  const { go, openForm, w, profile, settings, partner } = useApp()
  const notes = useLiveQuery(allNotes, []) ?? []
  const plans = useLiveQuery(async () => [...await db.plans.where('date').aboveOrEqual(today()).toArray(), ...await db.partnerPlans.where('date').aboveOrEqual(today()).toArray()], []) ?? []
  const follow = useLiveQuery(() => db.follow.orderBy('createdAt').toArray(), []) ?? []
  const quizAt = useLiveQuery(() => getKV('quiz', 0), []) ?? 0

  const next = [...plans].sort((a, b) => (a.date + (a.time ?? '') < b.date + (b.time ?? '') ? -1 : 1))[0]
  const avoid = [...notes.filter((n) => n.feeling === 'no'), ...notes.filter((n) => n.feeling === 'dislike')]
  const loves = notes.filter((n) => n.feeling === 'love')
  const quiz = QUIZ(w)
  const [question, start] = quiz[quizAt % quiz.length]
  const open = (id: string) => go({ name: 'note', id, from: 'home' })

  return (
    <main className="screen">
      <header className="row">
        <h1 className="h1 big" style={{ minWidth: 0 }}>{w.Name}</h1>
        <button aria-label="Profile and settings" onClick={() => go({ name: 'settings' })} style={{ flexShrink: 0 }}>
          <Avatar photoId={profile.photoId} name={profile.name} size={48} bg="#1F1833" />
        </button>
      </header>
      {partner?.status && <p className="muted" style={{ marginTop: -18 }}>{partner.status}</p>}

      <section className="panel accent">
        <div>
          <h2 className="h2">{next ? next.title : 'No date planned'}</h2>
          <p style={{ marginTop: 6 }}>{next ? `${whenText(next.date, next.time)}, ${away(daysTo(fromIso(next.date)))}` : 'Pick a day and the app will help you prepare.'}</p>
        </div>
        {next
          ? <button className="btn white" onClick={() => go({ name: 'brief' })}>Get ready for this date</button>
          : <button className="btn white" onClick={() => openForm({ kind: 'plan', vals: { date: today(), time: '18:00' }, shared: settings.defaultDateShared })}>Plan a date</button>}
      </section>

      <section className="panel dark">
        <h2 className="h2">Don't forget to avoid</h2>
        {avoid.length ? (
          <div className="stack divided">
            {avoid.map((n) => (
              <button key={n.id} className="list-row compact" onClick={() => open(n.id)}>
                <span style={{ fontWeight: 500 }}>{n.text}</span>
                <span className="tiny" style={{ flexShrink: 0, color: n.feeling === 'no' ? '#FF9DBF' : '#C9C2DC' }}>{n.feeling === 'no' ? 'Hard no' : 'Dislikes'}</span>
              </button>
            ))}
          </div>
        ) : <p style={{ color: '#C9C2DC' }}>Nothing noted yet. Add dislikes and hard no's as you learn them.</p>}
      </section>

      <section className="stack gap12">
        <h2 className="h2">{w.Name} loves</h2>
        {loves.length ? (
          <div className="wrap">{loves.map((n) => <button key={n.id} className="chip love" onClick={() => open(n.id)}>{n.text}</button>)}</div>
        ) : <p className="muted">Nothing yet. Tap Add after you see {w.obj}.</p>}
      </section>

      <section className="stack">
        <div className="row">
          <h2 className="h2">Follow up</h2>
          <button className="link" style={{ padding: '0 4px' }} onClick={() => openForm({ kind: 'follow', vals: {} })}>Add</button>
        </div>
        <div className="stack divided">
          {follow.map((u) => (
            <label key={u.id} className="check">
              <input type="checkbox" checked={u.done} onChange={() => db.follow.update(u.id, { done: !u.done })} />
              <span style={{ color: u.done ? '#686080' : undefined, textDecoration: u.done ? 'line-through' : 'none' }}>{u.text}</span>
            </label>
          ))}
        </div>
        {!follow.length && <p className="muted">Things {w.subj} mentioned and promises you made go here.</p>}
      </section>

      <section className="card lg" style={{ gap: 10 }}>
        <h2 className="h2">You don't know this yet</h2>
        <p style={{ fontSize: 18 }}>{question}</p>
        <div style={{ display: 'flex', gap: 20 }}>
          <button className="link" onClick={async () => { await setKV('quiz', quizAt + 1); go({ name: 'add', draft: start }) }}>I know now</button>
          <button className="link" onClick={() => setKV('quiz', quizAt + 1)}>Another question</button>
        </div>
      </section>
    </main>
  )
}
