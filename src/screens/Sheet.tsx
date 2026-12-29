import { useState, type FormEvent } from 'react'
import { bump, db, newId, nowIso, stamp } from '../db'
import { deletePhotos } from '../lib/photos'
import { fromIso } from '../lib/dates'
import { useApp, type FormState } from '../store'
import { PhotoPicker, ShareToggle } from '../ui'

type Field = [key: string, label: string, type: 'text' | 'date' | 'time']

export function Sheet({ form, onClose }: { form: FormState; onClose: () => void }) {
  const { say, go, w } = useApp()
  const [vals, setVals] = useState(form.vals)
  const [shared, setShared] = useState(!!form.shared)
  const [photoIds, setPhotoIds] = useState(form.photoIds ?? [])
  const [kind, setKind] = useState<'mentioned' | 'promise'>('mentioned')
  const [error, setError] = useState('')
  const [initial] = useState(form.photoIds ?? [])

  const def: Record<FormState['kind'], { title: string; fields: Field[]; need: string[]; error: string }> = {
    follow: { title: 'Add a follow-up', fields: [['a', `What did ${w.subj} mention, or what did you promise?`, 'text']], need: ['a'], error: 'Write what to follow up on.' },
    plan: { title: form.id ? 'Edit this date' : 'Plan a date', fields: [['a', 'What are you doing?', 'text'], ['date', 'Date', 'date'], ['time', 'Time', 'time']], need: ['a', 'date'], error: 'Add what you are doing and a date.' },
    day: { title: form.id ? 'Edit this day' : 'Add an important day', fields: [['a', 'What day is it?', 'text'], ['date', 'Date', 'date']], need: ['a', 'date'], error: 'Add a name and a date.' },
    log: { title: 'Log a date', fields: [['a', 'Where did you go?', 'text'], ['date', 'Date', 'date'], ['b', `What did ${w.subj} enjoy?`, 'text'], ['c', 'What would you do differently?', 'text']], need: ['a', 'date'], error: 'Add where you went and the date.' },
  }
  const d = def[form.kind]
  const v = (k: string) => (vals[k] ?? '').trim()

  const close = async (saved: boolean) => {
    // Drop photos that were added and not kept, or removed from a saved item.
    await deletePhotos(saved ? initial.filter((x) => !photoIds.includes(x)) : photoIds.filter((x) => !initial.includes(x)))
    onClose()
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (d.need.some((k) => !v(k))) return setError(d.error)
    if (form.kind === 'follow') {
      await db.follow.add({ id: newId(), text: v('a'), done: false, kind, createdAt: nowIso() })
      say('Follow-up added')
    }
    if (form.kind === 'plan') {
      const patch = { title: v('a'), date: v('date'), time: v('time') || undefined, shared, photoIds }
      const old = form.id ? await db.plans.get(form.id) : undefined
      await db.plans.put(old ? bump(old, patch) : { id: newId(), ...stamp(), ...patch })
      say('Date saved')
    }
    if (form.kind === 'day') {
      const dt = fromIso(v('date'))
      const patch = { title: v('a'), month: dt.getMonth() + 1, day: dt.getDate(), shared, photoIds }
      const old = form.id ? await db.days.get(form.id) : undefined
      await db.days.put(old ? bump(old, patch) : { id: newId(), ...stamp(), ...patch })
      say('Day saved')
    }
    if (form.kind === 'log') {
      await db.logs.add({ id: newId(), place: v('a'), date: v('date'), enjoyed: v('b') || undefined, lesson: v('c') || undefined, photoIds })
      if (v('b')) {
        await close(true)
        say('Date saved. Now check what you learned.')
        return go({ name: 'add', draft: `We went to ${v('a')}. ${w.Subj} enjoyed ${v('b')}.`, date: v('date') })
      }
      say('Date saved')
    }
    await close(true)
  }

  const remove = async () => {
    const table = form.kind === 'day' ? db.days : db.plans
    await table.delete(form.id!)
    await deletePhotos([...new Set([...initial, ...photoIds])])
    onClose()
    say(form.kind === 'day' ? 'Day deleted' : 'Date deleted')
  }

  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && close(false)}>
      <form className="sheet" role="dialog" aria-modal="true" aria-label={d.title} onSubmit={save}>
        <h2 className="h2">{d.title}</h2>
        {d.fields.map(([k, label, type]) => (
          <label key={k} className="lbl">{label}
            <input className="field" type={type} value={vals[k] ?? ''} onChange={(e) => { setVals({ ...vals, [k]: e.target.value }); setError('') }} />
          </label>
        ))}
        {form.kind === 'follow' && (
          <div className="grid2" style={{ gap: 6 }} role="group" aria-label="What kind of follow-up">
            <button type="button" className="pick private" aria-pressed={kind === 'mentioned'} onClick={() => setKind('mentioned')}>{w.Subj} mentioned it</button>
            <button type="button" className="pick private" aria-pressed={kind === 'promise'} onClick={() => setKind('promise')}>I promised</button>
          </div>
        )}
        {form.kind !== 'follow' && <PhotoPicker ids={photoIds} onChange={setPhotoIds} />}
        {(form.kind === 'plan' || form.kind === 'day') && <ShareToggle shared={shared} onChange={setShared} kind="date" />}
        {form.kind === 'log' && <p className="small muted">Only you see how dates went.</p>}
        {error && <p role="alert" className="alert">{error}</p>}
        {form.id && <button type="button" className="link center" onClick={remove}>{form.kind === 'day' ? 'Remove this day' : 'Remove this date'}</button>}
        <div className="grid2">
          <button type="button" className="btn outline" onClick={() => close(false)}>Cancel</button>
          <button type="submit" className="btn">Save</button>
        </div>
      </form>
    </div>
  )
}
