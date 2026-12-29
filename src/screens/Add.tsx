import { useEffect, useState } from 'react'
import { db, newId, nowIso, stamp } from '../db'
import { nowTime, today, whenText } from '../lib/dates'
import { improve, type Improved } from '../lib/improve'
import type { Learned } from '../lib/rules'
import { DateField, SelectField, TimeField } from '../pickers'
import { useApp } from '../store'
import { TOPICS, type Source } from '../types'
import { Icon } from '../art'
import { BreakdownView, Btn, FeelingPicker, Loading, PhotoGrid, PhotoPicker, ShareToggle } from '../ui'

const TOPIC_OPTIONS = TOPICS.map((t) => [t, t] as const)

type Pending = Learned & { shared: boolean }
interface Draft { draft: string; date: string; time: string; photoIds: string[]; review: (Improved & { raw: string; own: boolean }) | null; pending: Pending[] | null }

// Kept between tab switches, like the prototype. ponytail: lost if the app is closed mid-draft; persist to kv if that bites.
let kept: Draft | null = null
const fresh = (): Draft => ({ draft: '', date: today(), time: nowTime(), photoIds: [], review: null, pending: null })

export function Add({ prefill, prefillDate }: { prefill?: string; prefillDate?: string }) {
  const { go, say, w, settings } = useApp()
  const [d, setD] = useState<Draft>(() => (prefill !== undefined ? { ...fresh(), draft: prefill, date: prefillDate ?? today(), time: prefillDate ? '' : nowTime() } : kept ?? fresh()))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  useEffect(() => { kept = d }, [d])
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }))

  const run = async () => {
    const raw = d.draft.trim()
    if (!raw) return setError(true)
    setBusy(true)
    const r = await improve(raw, settings)
    setBusy(false)
    if (r.aiError) say(`AI unavailable (${r.aiError}). Used basic clean-up.`, 'bad')
    set({ review: { ...r, raw, own: !r.usedAi && !settings.aiEnabled }, pending: r.notes.map((n) => ({ ...n, shared: settings.defaultNoteShared })) })
  }

  const edit = (i: number, p: Partial<Pending>) => set({ pending: d.pending!.map((x, j) => (j === i ? { ...x, ...p } : x)) })

  const save = async () => {
    const rv = d.review!
    const list = d.pending!.filter((p) => p.text.trim())
    const entryId = newId()
    await db.transaction('rw', db.entries, db.notes, async () => {
      await db.entries.add({ id: entryId, original: rv.raw, cleaned: rv.cleaned, useOriginal: rv.own, breakdown: rv.breakdown, aiState: rv.usedAi ? 'ready' : 'none', createdAt: nowIso() })
      await db.notes.bulkAdd(list.map((p) => ({
        id: newId(), ...stamp(), text: p.text.trim(), feeling: p.feeling, topic: p.topic, source: p.source, shared: p.shared,
        happenedOn: d.date || undefined, happenedAt: d.time || undefined, entryId, photoIds: d.photoIds,
      })))
    })
    kept = null
    say(list.length === 1 ? '1 note saved' : `${list.length} notes saved`, 'ok', 'note')
    go({ name: 'notes' })
  }

  const rv = d.review
  const pending = d.pending
  return (
    <main className="screen tight">
      <h1 className="h1">What did you learn?</h1>
      {busy ? (
        <div className="card pop"><Loading label={settings.aiEnabled ? 'Reading your note' : 'Tidying your note'} now scene="write" /><p className="small muted" style={{ textAlign: 'center' }}>Your words are safe. This can take a few seconds.</p></div>
      ) : !pending || !rv ? (
        <div className="card">
          <label htmlFor="learned">
            Write it however it comes out. {settings.aiEnabled ? 'AI' : 'The app'} cleans it up and breaks it down, and you check it before it saves.
          </label>
          <textarea id="learned" className="field" value={d.draft} onChange={(e) => { set({ draft: e.target.value }); setError(false) }}
            placeholder={`${w.subj} got annoyed cuz i was late, but ${w.subj} loved the ramen`} />
          <fieldset style={{ margin: 0, padding: 0, border: 0, minWidth: 0 }}>
            <legend className="label" style={{ padding: '0 0 8px' }}>When did it happen?</legend>
            <div className="grid2">
              <DateField label="Date" optional value={d.date} onChange={(date) => set({ date })} />
              <TimeField label="Time" value={d.time} onChange={(time) => set({ time })} />
            </div>
          </fieldset>
          <PhotoPicker ids={d.photoIds} onChange={(photoIds) => set({ photoIds })} />
          <button className="btn" onClick={run}><Icon name="sparkle" />Improve my note</button>
          <button className="link center" onClick={() => { set({ draft: `we went to a small resto and ${w.subj} loved the ramen, but ${w.subj} got annoyed cuz i was 20 mins late` }); setError(false) }}>Try an example</button>
          {error && <p role="alert" className="alert">Write something about {w.obj} first.</p>}
        </div>
      ) : (
        <div className="stack gap18 pop">
          <section className="card">
            <div className="stack" style={{ gap: 4 }}>
              <h2 className="h2 sm">{rv.own ? 'Your words' : rv.usedAi ? 'Cleaned up by AI' : 'Cleaned up'}</h2>
              <span className="small muted">{whenText(d.date, d.time) || 'No date added'}</span>
            </div>
            <p className="big-text">{rv.own ? rv.raw : rv.cleaned}</p>
            <PhotoGrid ids={d.photoIds} />
            <button className="link" onClick={() => set({ review: { ...rv, own: !rv.own } })}>{rv.own ? 'Use the cleaned up version' : 'Keep my own words'}</button>
            <BreakdownView b={rv.breakdown} />
          </section>
          <h2 className="h2 on-bg" style={{ marginTop: 8 }}>{pending.length === 1 ? `Save this about ${w.obj}?` : `Save these about ${w.obj}?`}</h2>
          <p className="small on-bg" style={{ marginTop: -6 }}>Only what you mark as Shared goes to {w.name}, after you pair.</p>
          {pending.map((p, i) => (
            <div key={i} className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input className="field" aria-label="Note" value={p.text} onChange={(e) => edit(i, { text: e.target.value })} />
                <button className="icon-btn" aria-label="Remove this note" onClick={() => { const left = pending.filter((_, j) => j !== i); set(left.length ? { pending: left } : { pending: null, review: null }) }}><Icon name="x" /></button>
              </div>
              <FeelingPicker value={p.feeling} onPick={(feeling) => edit(i, { feeling })} />
              <div className="grid2 fields">
                <SelectField bare label="Topic" value={p.topic} options={TOPIC_OPTIONS} onChange={(topic) => edit(i, { topic })} />
                <SelectField<Source> bare label="How you know" value={p.source} options={[['said', `${w.Subj} said it`], ['guess', 'My guess']]} onChange={(source) => edit(i, { source })} />
              </div>
              <ShareToggle kind="note" shared={p.shared} onChange={(shared) => edit(i, { shared })} />
            </div>
          ))}
          <Btn working="Saving" onClick={save}>{pending.length === 1 ? 'Save 1 note' : `Save ${pending.length} notes`}</Btn>
          <button className="link center" onClick={() => set({ pending: null, review: null })}>Edit what I wrote</button>
        </div>
      )}
    </main>
  )
}
