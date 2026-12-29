import { useLiveQuery } from 'dexie-react-hooks'
import { db, getKV } from '../db'
import { today, whenText } from '../lib/dates'
import { cap } from '../lib/rules'
import { allNotes, QUIZ, useApp } from '../store'
import type { Note } from '../types'
import { Icon, type IconName } from '../art'
import { BackButton, Loading } from '../ui'

/** Get ready: works offline and without AI (PLAN.md section 5). Guesses are marked. */
export function Brief() {
  const { go, w } = useApp()
  const loaded = useLiveQuery(allNotes, [])
  const notes = loaded ?? []
  const next = useLiveQuery(async () => [...await db.plans.where('date').aboveOrEqual(today()).toArray(), ...await db.partnerPlans.where('date').aboveOrEqual(today()).toArray()]
    .sort((a, b) => (a.date + (a.time ?? '') < b.date + (b.time ?? '') ? -1 : 1))[0], [])
  const follow = useLiveQuery(() => db.follow.filter((f) => !f.done).toArray(), []) ?? []
  const last = useLiveQuery(() => db.logs.orderBy('date').reverse().first(), [])
  const quizAt = useLiveQuery(() => getKV('quiz', 0), []) ?? 0
  const quiz = QUIZ(w)

  const label = (n: Note) => (n.source === 'guess' ? `${n.text} (your guess)` : n.text)
  const avoid = [...notes.filter((n) => n.feeling === 'no'), ...notes.filter((n) => n.feeling === 'dislike')].slice(0, 4)
  const all: { title: string; sprite: IconName; items: string[]; dark?: boolean }[] = [
    { title: 'Steer clear of', sprite: 'no', items: avoid.map(label), dark: true },
    { title: 'Follow up on', sprite: 'notes', items: follow.map((f) => f.text) },
    { title: 'From last time', sprite: 'dates', items: last?.lesson ? [cap(last.lesson)] : [] },
    { title: `Ask ${w.obj}`, sprite: 'ask', items: [quiz[quizAt % quiz.length][0]] },
    { title: `${w.Name} loves`, sprite: 'love', items: notes.filter((n) => n.feeling === 'love').slice(0, 3).map(label) },
  ]
  const sections = all.filter((s) => s.items.length)

  if (!loaded) return <main className="screen tight"><Loading label="Packing for your date" /></main>
  return (
    <main className="screen tight">
      <BackButton onClick={() => go({ name: 'dates' })}>Back to dates</BackButton>
      <header style={{ marginBottom: 6 }}>
        <h1 className="h1">Before you see {w.name}</h1>
        {next && <p className="on-bg" style={{ marginTop: 10 }}>{next.title}, {whenText(next.date, next.time)}</p>}
      </header>
      {sections.map((s) => (
        <section key={s.title} className={s.dark ? 'panel dusk' : 'card'} style={{ gap: 10 }}>
          <h2 className="h2 sm"><Icon name={s.sprite} />{s.title}</h2>
          {s.items.map((t, i) => <p key={i}>{t}</p>)}
        </section>
      ))}
    </main>
  )
}
