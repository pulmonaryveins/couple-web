import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { away, daysTo, fromIso, longDate, nextYearly, today, whenText } from '../lib/dates'
import { aiReady, callAi } from '../lib/improve'
import { answer, type Answer } from '../lib/rules'
import { allNotes, useApp } from '../store'
import type { Note } from '../types'
import { Icon } from '../ui'

interface Msg { who: 'me' | 'ai'; lines: string[]; noteIds: string[]; advice?: string[] }
let kept: Msg[] | null = null   // keeps the chat between tab switches

/** Send only notes the question needs (PLAN.md section 9): matching ones first, at most 60. */
function relevant(q: string, notes: Note[]) {
  const words = q.toLowerCase().split(/[^a-zé&]+/).filter((x) => x.length > 3)
  const hit = (n: Note) => words.some((x) => n.text.toLowerCase().includes(x) || n.topic.toLowerCase().includes(x))
  return [...notes.filter(hit), ...notes.filter((n) => !hit(n))].slice(0, 60)
}

export function Ask() {
  const { go, settings, w } = useApp()
  const notes = useLiveQuery(allNotes, []) ?? []
  const [chat, setChat] = useState<Msg[]>(() => kept ?? [{ who: 'ai', lines: [`Ask me what ${w.subj} likes, what to avoid, or for a date idea. With AI on, you can also ask for relationship advice.`], noteIds: [] }])
  const [question, setQuestion] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    kept = chat
    const mine = box.current?.querySelectorAll('[data-who="me"]')
    const el = mine?.[mine.length - 1] as HTMLElement | undefined
    if (el && box.current) box.current.scrollTop += el.getBoundingClientRect().top - box.current.getBoundingClientRect().top - 12
  }, [chat])

  const rules = async (q: string): Promise<Answer> => {
    const [plans, days, follow, lastLog] = await Promise.all([
      db.plans.where('date').aboveOrEqual(today()).sortBy('date'), db.days.toArray(), db.follow.toArray(), db.logs.orderBy('date').reverse().first(),
    ])
    return answer(q, notes, {
      obj: w.obj, follow, lastLog,
      plans: plans.map((p) => ({ title: p.title, when: whenText(p.date, p.time), away: away(daysTo(fromIso(p.date))) })),
      days: days.map((d) => { const at = nextYearly(d.month, d.day); return { title: d.title, when: longDate(at), away: away(daysTo(at)) } }),
    })
  }

  const ask = async (text: string) => {
    const q = text.trim()
    if (!q || busy) return
    setQuestion('')
    const withMe = [...chat, { who: 'me' as const, lines: [q], noteIds: [] }]
    setChat(withMe)
    let a: Answer & { advice?: string[] }
    if (aiReady(settings)) {
      setBusy(true)
      try {
        a = await callAi<Answer & { advice: string[] }>(settings.aiAccessCode!, {
          mode: 'ask', question: q,
          notes: relevant(q, notes).map((n) => ({ id: n.id, text: n.text.slice(0, 300), feeling: n.feeling, topic: n.topic, source: n.source })),
          pronoun: settings.pronoun,
          // The last few turns, so follow-up questions make sense. Only this chat's text, never stories.
          history: chat.slice(1).slice(-6).map((m) => ({ who: m.who, text: [...m.lines, ...(m.advice ?? [])].join(' ').slice(0, 600) })),
        })
      } catch (e) {
        a = await rules(q)
        a.lines.push(`(AI unavailable: ${e instanceof Error ? e.message : 'failed'}. Answered from basic rules.)`)
      }
      setBusy(false)
    } else {
      a = await rules(q)
    }
    setChat([...withMe, { who: 'ai', ...a }])
  }

  const prompts = [`Summarize ${w.obj}`, 'What should I avoid?', 'Plan a date', 'Gift ideas', 'What should I bring up?',
    ...(settings.aiEnabled ? [`How can I show ${w.obj} I care?`, 'How do I make up after a fight?'] : [])]
  return (
    <main className="split">
      <header style={{ paddingBottom: 12, gap: 6 }}>
        <h1 className="h1">Ask about {w.name}</h1>
        <p className="small muted">{settings.aiEnabled ? `Facts about ${w.obj} come only from your notes. Advice is general.` : 'Answers come only from your notes. AI is off, so answers use basic rules.'}</p>
      </header>
      <div ref={box} aria-live="polite" className="scroll stack gap14" style={{ padding: '12px 20px' }}>
        {chat.map((m, i) => (
          <div key={i} data-who={m.who} className={`bubble${m.who === 'me' ? ' me' : ''}`} style={{ flexShrink: 0 }}>
            {m.lines.map((l, j) => <p key={j}>{l}</p>)}
            {!!m.advice?.length && (
              <div className="cites">
                <span className="tiny muted">Advice</span>
                {m.advice.map((l, j) => <p key={j}>{l}</p>)}
              </div>
            )}
            {m.noteIds.length > 0 && (
              <div className="cites">
                <span className="tiny muted">From your notes</span>
                {m.noteIds.map((id) => notes.find((n) => n.id === id)).filter((n): n is Note => !!n).map((n) => (
                  <button key={n.id} className="link small" onClick={() => go({ name: 'note', id: n.id, from: 'ask' })}>{n.text}</button>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="bubble muted" style={{ flexShrink: 0 }}>Thinking…</div>}
      </div>
      <div className="hscroll" style={{ margin: 0, padding: '8px 20px' }}>
        {prompts.map((p) => <button key={p} className="chip soft" style={{ padding: '0 16px' }} onClick={() => ask(p)}>{p}</button>)}
      </div>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); ask(question) }} style={{ margin: 0, display: 'flex', gap: 8, padding: '6px 20px 14px' }}>
        <input className="field" style={{ flex: 1, borderRadius: 24, padding: '0 18px' }} aria-label="Your question" placeholder={`Does ${w.subj} like sushi?`} value={question} onChange={(e) => setQuestion(e.target.value)} />
        <button type="submit" aria-label="Send" disabled={busy} style={{ width: 48, height: 48, borderRadius: 24, background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{Icon.send}</button>
      </form>
    </main>
  )
}
