import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { shortDate } from '../lib/dates'
import { usePhotoUrls } from '../lib/photos'
import { allNotes, useApp } from '../store'
import { TOPICS, type Note } from '../types'
import { FeelingBadge } from '../ui'

export function Notes() {
  const { w, say } = useApp()
  const notes = useLiveQuery(allNotes, []) ?? []
  const [mine, setMine] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const q = search.trim().toLowerCase()
  const shown = notes.filter((n) => (filter === 'All' || n.topic === filter) && n.text.toLowerCase().includes(q))

  return (
    <main className="split">
      <header>
        <h1 className="h1">Notes</h1>
        <div role="group" aria-label="Whose notes" className="seg">
          <button aria-pressed={mine} onClick={() => setMine(true)}>My notes</button>
          <button aria-pressed={!mine} onClick={() => setMine(false)}>From {w.name}</button>
        </div>
        {mine && (
          <>
            <input className="field" aria-label="Search notes" placeholder="Search notes" value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="hscroll">
              {['All', ...TOPICS].map((t) => <button key={t} className="chip filter" aria-pressed={filter === t} onClick={() => setFilter(t)}>{t}</button>)}
            </div>
          </>
        )}
      </header>
      <div className="scroll">
        {mine ? (
          <>
            <div className="stack divided">{shown.map((n) => <NoteRow key={n.id} n={n} />)}</div>
            {!shown.length && (
              <p className="muted" style={{ margin: '24px 0' }}>
                {notes.length ? 'No notes match.' : `Nothing noted here yet. Next time you see ${w.obj}, ask, then add it.`}
              </p>
            )}
          </>
        ) : (
          <div className="stack gap16" style={{ paddingTop: 8 }}>
            <p className="muted">Pair your phones to see what {w.name} shares with you.</p>
            <button className="btn" onClick={() => say('Pairing comes in the next version.')}>Pair our phones</button>
          </div>
        )}
      </div>
    </main>
  )
}

function NoteRow({ n }: { n: Note }) {
  const { go, route } = useApp()
  const [thumb] = usePhotoUrls(n.photoIds.slice(0, 1))
  const meta = [n.topic, n.happenedOn && shortDate(n.happenedOn), n.shared ? 'shared' : 'only me'].filter(Boolean).join(', ')
  return (
    <button className="list-row" onClick={() => go({ name: 'note', id: n.id, from: route.name })}>
      <span className="stack" style={{ gap: 2 }}>
        <span style={{ fontWeight: 600 }}>{n.text}</span>
        <span className="small muted">{meta}</span>
      </span>
      {thumb && <img src={thumb.url} alt="" style={{ flexShrink: 0, marginLeft: 'auto', width: 44, height: 44, objectFit: 'cover', borderRadius: 10 }} />}
      <FeelingBadge feeling={n.feeling} />
    </button>
  )
}
