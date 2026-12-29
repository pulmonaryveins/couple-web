import { useLiveQuery } from 'dexie-react-hooks'
import { db, getKV } from '../db'
import { today, whenText } from '../lib/dates'
import { cap } from '../lib/rules'
import { allNotes, QUIZ, useApp } from '../store'
import type { Note } from '../types'

/** Get ready: works offline and without AI (PLAN.md section 5). Guesses are marked. */
export function Brief() {
  const { go, w } = useApp()
  const notes = useLiveQuery(allNotes, []) ?? []
  const next = useLiveQuery(async () => [...await db.plans.where('date').aboveOrEqual(today()).toArray(), ...await db.partnerPlans.where('date').aboveOrEqual(today()).toArray()]
    .sort((a, b) => (a.date + (a.time ?? '') < b.date + (b.time ?? '') ? -1 : 1))[0], [])
  const follow = useLiveQuery(() => db.follow.filter((f) => !f.done).toArray(), []) ?? []
  const last = useLiveQuery(() => db.logs.orderBy('date').reverse().first(), [])
  const quizAt = useLiveQuery(() => getKV('quiz', 0), []) ?? 0
  const quiz = QUIZ(w)

  const label = (n: Note) => (n.source === 'guess' ? `${n.text} (your guess)` : n.text)
  const avoid = [...notes.filter((n) => n.feeling === 'no'), ...notes.filter((n) => n.feeling === 'dislike')].slice(0, 4)
  const sections: { title: string; items: string[]; dark?: boolean }[] = [
    { title: 'Steer clear of', items: avoid.map(label), dark: true },
    { title: 'Follow up on', items: follow.map((f) => f.text) },
    { title: 'From last time', items: last?.lesson ? [cap(last.lesson)] : [] },
    { title: `Ask ${w.obj}`, items: [quiz[quizAt % quiz.length][0]] },
    { title: `${w.Name} loves`, items: notes.filter((n) => n.feeling === 'love').slice(0, 3).map(label) },
  ].filter((s) => s.items.length)

  return (
    <main className="screen tight" style={{ gap: 14 }}>
      <button className="back" onClick={() => go({ name: 'dates' })}>Back to dates</button>
      <header style={{ marginBottom: 6 }}>
        <h1 className="h1">Before you see {w.name}</h1>
        {next && <p className="muted" style={{ marginTop: 6 }}>{next.title}, {whenText(next.date, next.time)}</p>}
      </header>
      {sections.map((s) => (
        <section key={s.title} className="stack gap8" style={{ borderRadius: 20, padding: '16px 18px', background: s.dark ? '#1F1833' : '#fff', color: s.dark ? '#fff' : undefined }}>
          <h2 className="h2 sm">{s.title}</h2>
          {s.items.map((t, i) => <p key={i}>{t}</p>)}
        </section>
      ))}
    </main>
  )
}
