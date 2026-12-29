import { useLiveQuery } from 'dexie-react-hooks'
import { db, getKV, setKV } from '../db'
import { away, daysTo, fromIso, today, whenText } from '../lib/dates'
import { allNotes, QUIZ, useApp } from '../store'
import { HeartHero, Icon } from '../art'
import { Avatar, Btn, Empty, Loading } from '../ui'

export function Home() {
  const { go, openForm, w, me, them, profile, settings, partner, paired } = useApp()
  const notes = useLiveQuery(allNotes, [])
  const plans = useLiveQuery(async () => [...await db.plans.where('date').aboveOrEqual(today()).toArray(), ...await db.partnerPlans.where('date').aboveOrEqual(today()).toArray()], [])
  const follow = useLiveQuery(() => db.follow.orderBy('createdAt').toArray(), [])
  const quizAt = useLiveQuery(() => getKV('quiz', 0), [])
  if (!notes || !plans || !follow || quizAt === undefined) return <main className="screen"><Loading label="Warming up" /></main>

  const next = [...plans].sort((a, b) => (a.date + (a.time ?? '') < b.date + (b.time ?? '') ? -1 : 1))[0]
  const avoid = [...notes.filter((n) => n.feeling === 'no'), ...notes.filter((n) => n.feeling === 'dislike')]
  const loves = notes.filter((n) => n.feeling === 'love')
  const quiz = QUIZ(w)
  const [question, start] = quiz[quizAt % quiz.length]
  const hour = new Date().getHours()
  const verb = w.subj === 'they' ? 'love' : 'loves'
  const open = (id: string) => go({ name: 'note', id, from: 'home' })

  return (
    <main className="screen">
      <header className="row">
        <div style={{ minWidth: 0 }}>
          <p className="on-bg">{hour < 5 || hour >= 18 ? 'Good evening' : hour < 12 ? 'Good morning' : 'Good afternoon'}{profile.name.trim() && `, ${profile.name.trim()}`}</p>
          <h1 className="h1"><em>{w.Name}</em>'s soft spots</h1>
        </div>
        <button aria-label="Profile and settings" onClick={() => go({ name: 'settings' })} style={{ flexShrink: 0 }}>
          <Avatar photoId={profile.photoId} pal={me} size={48} />
        </button>
      </header>

      <div className="hero-wrap">
        <HeartHero loves={loves.length} caption={loves.length ? `${loves.length === 1 ? 'thing' : 'things'} ${w.subj} ${verb}` : 'Add the first'} me={me} them={them} paired={paired} />
        <button className="hero-tap" aria-label={`Add something ${w.subj} ${verb}`} onClick={() => go({ name: 'add', draft: `${w.Subj} ${verb} ` })} />
      </div>
      {partner?.status && (
        <div className="say">
          <Avatar photoId={partner.photoId} pal={them} size={44} />
          <p className="bubble">{partner.status}</p>
        </div>
      )}

      <section className="panel next">
        <div className="stack gap6">
          <h2 className="h2"><Icon name="dates" />{next ? next.title : 'No date planned'}</h2>
          <p>{next ? `${whenText(next.date, next.time)}, ${away(daysTo(fromIso(next.date)))}` : 'Pick a day and the app will help you prepare.'}</p>
        </div>
        {next
          ? <button className="btn" onClick={() => go({ name: 'brief' })}>Get ready for this date</button>
          : <button className="btn" onClick={() => openForm({ kind: 'plan', vals: { date: today(), time: '18:00' }, shared: settings.defaultDateShared })}>Plan a date</button>}
      </section>

      <section className="panel dusk">
        <h2 className="h2"><Icon name="no" />Don't forget to avoid</h2>
        {avoid.length ? (
          <div className="stack divided">
            {avoid.map((n) => (
              <button key={n.id} className="list-row" onClick={() => open(n.id)}>
                <span style={{ fontWeight: 600 }}>{n.text}</span>
                <span className="tiny muted" style={{ flexShrink: 0, display: 'flex', gap: 8, alignItems: 'center' }}><Icon name={n.feeling} size={17} />{n.feeling === 'no' ? 'Hard no' : 'Dislikes'}</span>
              </button>
            ))}
          </div>
        ) : <p className="muted">Nothing noted yet. Add dislikes and hard no's as you learn them.</p>}
      </section>

      <section className="card">
        <h2 className="h2"><Icon name="love" />{w.Name} loves</h2>
        {loves.length ? (
          <div className="wrap">{loves.map((n) => <button key={n.id} className="chip loved" onClick={() => open(n.id)}>{n.text}</button>)}</div>
        ) : <Empty>Nothing yet. Tap Add after you see {w.obj}.</Empty>}
      </section>

      <section className="card" style={{ gap: 6 }}>
        <div className="row">
          <h2 className="h2"><Icon name="notes" />Follow up</h2>
          <button className="link" aria-label="Add a follow-up" onClick={() => openForm({ kind: 'follow', vals: {} })}>Add</button>
        </div>
        <div className="stack divided">
          {follow.map((u) => (
            <label key={u.id} className="check">
              <input type="checkbox" checked={u.done} onChange={() => db.follow.update(u.id, { done: !u.done })} />
              <span>{u.text}</span>
            </label>
          ))}
        </div>
        {!follow.length && <Empty>Things {w.subj} mentioned and promises you made go here.</Empty>}
      </section>

      <section className="card">
        <h2 className="h2"><Icon name="ask" />You don't know this yet</h2>
        <p className="big-text">{question}</p>
        <div className="grid2">
          <Btn onClick={async () => { await setKV('quiz', quizAt + 1); go({ name: 'add', draft: start }) }}>I know now</Btn>
          <button className="btn plain" onClick={() => setKV('quiz', quizAt + 1)}>Another one</button>
        </div>
      </section>
    </main>
  )
}
