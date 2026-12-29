import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { shortDate } from '../lib/dates'
import { usePhotoUrls } from '../lib/photos'
import { db } from '../db'
import { allNotes, useApp } from '../store'
import { TOPICS, type Note, type SharedNote } from '../types'
import { Empty, FeelingBadge, Loading } from '../ui'

export function Notes() {
  const { w, go, paired } = useApp()
  const notes = useLiveQuery(allNotes, [])
  const theirs = useLiveQuery(() => db.partnerNotes.toArray().then((l) => l.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))), [])
  const [mine, setMine] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const q = search.trim().toLowerCase()
  const match = (n: SharedNote) => (filter === 'All' || n.topic === filter) && n.text.toLowerCase().includes(q)
  const all: (Note | SharedNote)[] | undefined = mine ? notes : theirs
  const shown = all?.filter(match)

  return (
    <main className="split">
      <header>
        <h1 className="h1">Notes</h1>
        <div role="group" aria-label="Whose notes" className="seg">
          <button aria-pressed={mine} onClick={() => setMine(true)}>My notes</button>
          <button aria-pressed={!mine} onClick={() => { setMine(false); setFilter('All'); setSearch('') }}>{paired ? `From ${w.name}` : 'Partner'}</button>
        </div>
        {(mine || paired) && (
          <>
            <input className="field" type="search" aria-label="Search notes" placeholder="Search notes" value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="hscroll" style={{ marginBottom: -8 }}>
              {['All', ...TOPICS].map((t) => <button key={t} className="chip" aria-pressed={filter === t} onClick={() => setFilter(t)}>{t}</button>)}
            </div>
          </>
        )}
      </header>
      <div className="scroll">
        {!mine && !paired ? (
          <div className="card">
            <Empty>Pair your phones to see what your partner shares with you.</Empty>
            <button className="btn" onClick={() => go({ name: 'pair' })}>Pair our phones</button>
          </div>
        ) : !shown ? <Loading label="Fetching notes" /> : (
          <div key={String(mine)} className="card pop" style={{ paddingBlock: 8 }}>
            {shown.length
              ? <div className="stack divided">{shown.map((n) => <NoteRow key={n.id} n={n} theirs={!mine} />)}</div>
              : <Empty>
                  {all!.length ? 'No notes match. Try another word or topic.' : mine ? `Nothing noted here yet. Next time you see ${w.obj}, ask, then add it.` : `${w.Name} hasn't shared any notes yet.`}
                </Empty>}
          </div>
        )}
        {!mine && paired && <button className="link" style={{ marginTop: 12 }} onClick={() => go({ name: 'settings', tab: 'partner' })}>Manage pairing</button>}
      </div>
    </main>
  )
}

function NoteRow({ n, theirs }: { n: Note | SharedNote; theirs?: boolean }) {
  const { go, route, w } = useApp()
  const [thumb] = usePhotoUrls(n.photoIds.slice(0, 1))
  const meta = [n.topic, n.happenedOn && shortDate(n.happenedOn), theirs ? `from ${w.name}` : 'shared' in n && n.shared ? 'shared' : 'only me'].filter(Boolean).join(', ')
  return (
    <button className="list-row" onClick={() => go({ name: 'note', id: n.id, from: route.name, theirs })}>
      <span className="stack" style={{ gap: 2 }}>
        <span style={{ fontWeight: 600 }}>{n.text}</span>
        <span className="small muted">{meta}</span>
      </span>
      {thumb && <img src={thumb.url} alt="" className="thumb mini" style={{ flexShrink: 0 }} />}
      <FeelingBadge feeling={n.feeling} />
    </button>
  )
}
