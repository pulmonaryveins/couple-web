import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { db, getKV, setKV, type Photo } from './db'
import { buildIcs } from './ics'
import { AI_CASES, score, type AiResult } from './aiTest'

const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

const CHECKS = [
  ['install', 'Installed on the home screen and opens full screen'],
  ['survives', 'Data survives closing and reopening the app'],
  ['qr', 'QR code scans inside the installed app'],
  ['photo', 'Photo taken and saved, still there after reopening'],
  ['calendar', 'Calendar event with alert added (note which button worked)'],
  ['aiWifi', 'AI answers on Wi-Fi'],
  ['aiMobile', 'AI answers on mobile data'],
  ['aiTest', 'AI test passes (no invented facts, 9/10 feelings, always valid)'],
] as const

type Answer = 'yes' | 'no'

export default function App() {
  return (
    <>
      <h1>Milestone 0 checks</h1>
      <p className="muted">Test app only. Use made-up data. Mode: <b>{isStandalone() ? 'installed app' : 'Safari tab'}</b></p>
      {!isStandalone() && (
        <section>
          <h2>Install first</h2>
          <p>In Safari tap Share, then <b>Add to Home Screen</b>. Open it from the home screen and do every check there. Safari and the installed app keep separate data.</p>
        </section>
      )}
      <Results />
      <Storage />
      <Qr />
      <Photos />
      <Calendar />
      <Ai />
      <UpdateToast />
    </>
  )
}

function Results() {
  const [answers, setAnswers] = useState<Record<string, Answer>>({})
  const [notes, setNotes] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    getKV('answers', {}).then(setAnswers)
    getKV('answerNotes', '').then(setNotes)
  }, [])

  const set = (id: string, a: Answer) => {
    const next = { ...answers, [id]: a }
    setAnswers(next)
    setKV('answers', next)
  }
  const copy = async () => {
    const text = CHECKS.map(([id, label]) => `${answers[id] ?? '?'}  ${label}`).join('\n') + (notes ? `\n\nNotes: ${notes}` : '')
    await navigator.clipboard.writeText(text)
    setCopied(true)
  }

  return (
    <section>
      <h2>Results</h2>
      {CHECKS.map(([id, label]) => (
        <div key={id} className="case">
          <div>{label}: <span className={`status ${answers[id] ?? ''}`}>{answers[id] ?? 'not checked'}</span></div>
          <button className={answers[id] === 'yes' ? '' : 'secondary'} onClick={() => set(id, 'yes')}>Yes</button>
          <button className={answers[id] === 'no' ? '' : 'secondary'} onClick={() => set(id, 'no')}>No</button>
        </div>
      ))}
      <label>Notes (what failed, which calendar button worked)</label>
      <textarea value={notes} onChange={(e) => { setNotes(e.target.value); setKV('answerNotes', e.target.value) }} />
      <button onClick={copy}>{copied ? 'Copied' : 'Copy results'}</button>
    </section>
  )
}

let countedThisLoad = false

function Storage() {
  const [opens, setOpens] = useState(0)
  const [first, setFirst] = useState('')
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [usage, setUsage] = useState('')
  const [memo, setMemo] = useState('')

  useEffect(() => {
    (async () => {
      let n = await getKV('opens', 0)
      if (!countedThisLoad) { countedThisLoad = true; n++; await setKV('opens', n) }
      setOpens(n)
      let f = await getKV('firstOpen', '')
      if (!f) { f = new Date().toLocaleString(); await setKV('firstOpen', f) }
      setFirst(f)
      setMemo(await getKV('memo', ''))
      setPersisted(await navigator.storage?.persisted?.() ?? null)
      const est = await navigator.storage?.estimate?.()
      if (est?.usage != null) setUsage(`${(est.usage / 1e6).toFixed(1)} MB used`)
    })()
  }, [])

  const persist = async () => setPersisted(await navigator.storage.persist())

  return (
    <section>
      <h2>1. Data survives reopening</h2>
      <p>Opened <b>{opens}</b> times since {first}. {usage}</p>
      <label>Type anything, then fully close the app (swipe it away) and reopen it</label>
      <input value={memo} onChange={(e) => { setMemo(e.target.value); setKV('memo', e.target.value) }} />
      <p>Persistent storage: <span className={`status ${persisted ? 'yes' : 'no'}`}>{persisted == null ? 'unknown' : persisted ? 'yes' : 'no'}</span></p>
      {!persisted && <button className="secondary" onClick={persist}>Ask for persistent storage</button>}
    </section>
  )
}

function Qr() {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [state, setState] = useState<'idle' | 'scanning' | 'done'>('idle')
  const [result, setResult] = useState('')
  const [error, setError] = useState('')

  const stop = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null }
  useEffect(() => stop, [])

  const start = async () => {
    setError(''); setResult('')
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      const v = video.current!
      v.srcObject = stream.current
      await v.play()
      setState('scanning')
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      const tick = () => {
        if (!stream.current) return
        if (v.videoWidth) {
          const scale = Math.min(1, 640 / v.videoWidth)
          canvas.width = v.videoWidth * scale
          canvas.height = v.videoHeight * scale
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
          const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
          if (code?.data) { setResult(code.data); setState('done'); stop(); return }
        }
        requestAnimationFrame(tick)
      }
      tick()
    } catch (e) {
      setError(String(e)); setState('idle'); stop()
    }
  }

  return (
    <section>
      <h2>2. Scan a QR code</h2>
      <p className="muted">Point it at any QR code, for example one shown on a computer screen.</p>
      <video ref={video} playsInline muted hidden={state !== 'scanning'} />
      {state === 'scanning'
        ? <button className="secondary" onClick={() => { stop(); setState('idle') }}>Stop</button>
        : <button onClick={start}>{state === 'done' ? 'Scan again' : 'Start camera'}</button>}
      {result && <p>Read: <b>{result}</b></p>}
      {error && <p className="status no">{error}</p>}
    </section>
  )
}

async function shrink(file: File, max = 1600): Promise<Omit<Photo, 'id' | 'createdAt'>> {
  // Loading through <img> handles HEIC and rotation on iPhone. Re-encoding drops location data.
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('encode failed'))), 'image/jpeg', 0.85))
    return { blob, width: canvas.width, height: canvas.height }
  } finally {
    URL.revokeObjectURL(url)
  }
}

function Photos() {
  const [photos, setPhotos] = useState<(Photo & { url: string })[]>([])
  const [info, setInfo] = useState('')
  const [error, setError] = useState('')

  const load = async () => {
    const rows = await db.photos.orderBy('createdAt').toArray()
    setPhotos((old) => { old.forEach((p) => URL.revokeObjectURL(p.url)); return rows.map((p) => ({ ...p, url: URL.createObjectURL(p.blob) })) })
  }
  useEffect(() => { load() }, [])

  const add = async (file?: File) => {
    if (!file) return
    setError('')
    try {
      const p = await shrink(file)
      await db.photos.add({ ...p, id: crypto.randomUUID(), createdAt: new Date().toISOString() })
      setInfo(`Original ${(file.size / 1e6).toFixed(1)} MB, saved ${(p.blob.size / 1e3).toFixed(0)} KB at ${p.width}x${p.height}`)
      load()
    } catch (e) {
      setError(String(e))
    }
  }

  return (
    <section>
      <h2>3. Take or pick a photo</h2>
      <input type="file" accept="image/*" onChange={(e) => { add(e.target.files?.[0]); e.target.value = '' }} />
      {info && <p className="muted">{info}</p>}
      {error && <p className="status no">{error}</p>}
      <div className="thumbs">
        {photos.map((p) => (
          <figure key={p.id}>
            <img src={p.url} alt="" />
            <button className="secondary" onClick={async () => { await db.photos.delete(p.id); load() }}>Delete</button>
          </figure>
        ))}
      </div>
    </section>
  )
}

function Calendar() {
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  const [title, setTitle] = useState('Test date: ramen place')
  const [date, setDate] = useState(tomorrow)
  const [time, setTime] = useState('19:00')
  const [alert, setAlert] = useState(60)
  const [msg, setMsg] = useState('')

  const ics = () => buildIcs({ uid: crypto.randomUUID() + '@couple-notes', title, date, time: time || undefined, alertMinutesBefore: alert })
  const file = () => new File([ics()], 'date.ics', { type: 'text/calendar' })

  const download = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file())
    a.download = 'date.ics'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  }
  const share = async () => {
    const f = file()
    if (!navigator.canShare?.({ files: [f] })) return setMsg('Sharing files is not supported here')
    try { await navigator.share({ files: [f] }) } catch (e) { setMsg(String(e)) }
  }
  const dataLink = () => { location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics()) }

  return (
    <section>
      <h2>4. Add to iPhone Calendar</h2>
      <label>Title</label>
      <input value={title} onChange={(e) => setTitle(e.target.value)} />
      <div className="row">
        <div><label>Date</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div><label>Time (empty = all day)</label><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>
      </div>
      <label>Alert, minutes before</label>
      <input type="number" inputMode="numeric" value={alert} onChange={(e) => setAlert(Number(e.target.value))} />
      <p className="muted">Try each button. Note which one opens Calendar with the event and alert.</p>
      <button onClick={download}>A. Download file</button>
      <button onClick={share}>B. Share sheet</button>
      <button onClick={dataLink}>C. Open directly</button>
      {msg && <p className="status no">{msg}</p>}
    </section>
  )
}

async function callAi(code: string, text: string): Promise<{ ok: true; result: AiResult; ms: number } | { ok: false; error: string; ms: number }> {
  const t = performance.now()
  try {
    const res = await fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-access-code': code }, body: JSON.stringify({ text }) })
    const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))
    const ms = Math.round(performance.now() - t)
    return res.ok ? { ok: true, result: body, ms } : { ok: false, error: body.error ?? `HTTP ${res.status}`, ms }
  } catch (e) {
    return { ok: false, error: navigator.onLine ? String(e) : 'Offline', ms: Math.round(performance.now() - t) }
  }
}

type Run = { text: string; out: Awaited<ReturnType<typeof callAi>>; score?: ReturnType<typeof score> }

function Ai() {
  const [code, setCode] = useState('')
  const [text, setText] = useState(AI_CASES[0].text)
  const [one, setOne] = useState<Run | null>(null)
  const [runs, setRuns] = useState<Run[]>([])
  const [busy, setBusy] = useState(false)
  useEffect(() => { getKV('aiCode', '').then(setCode) }, [])

  const improve = async () => {
    setBusy(true); setOne(null)
    setOne({ text, out: await callAi(code, text) })
    setBusy(false)
  }
  const runTest = async () => {
    setBusy(true); setRuns([])
    const done: Run[] = []
    for (const c of AI_CASES) {
      const out = await callAi(code, c.text)
      done.push({ text: c.text, out, score: out.ok ? score(c, out.result) : undefined })
      setRuns([...done])
    }
    setBusy(false)
  }

  const valid = runs.filter((r) => r.out.ok).length
  const fOk = runs.reduce((s, r) => s + (r.score?.feelingsOk ?? 0), 0)
  const fAll = AI_CASES.reduce((s, c) => s + c.expect.length, 0)

  return (
    <section>
      <h2>5. AI (Gemini through /api/ai)</h2>
      <p className="muted">Test notes only. On the free tier Google may keep and read what is sent.</p>
      <label>Access code (same as APP_ACCESS_CODE in Vercel)</label>
      <input type="password" value={code} onChange={(e) => { setCode(e.target.value); setKV('aiCode', e.target.value) }} />
      <label>Note</label>
      <textarea value={text} onChange={(e) => setText(e.target.value)} />
      <button disabled={busy || !code} onClick={improve}>Improve my note</button>
      <button className="secondary" disabled={busy || !code} onClick={runTest}>Run AI test ({AI_CASES.length} notes)</button>
      {one && <RunView run={one} />}
      {runs.length > 0 && (
        <>
          <p><b>Valid output: {valid}/{runs.length}. Feelings right: {fOk}/{fAll}.</b> Also read each "cleaned" line for invented details.</p>
          {runs.map((r, i) => <RunView key={i} run={r} />)}
        </>
      )}
    </section>
  )
}

function RunView({ run }: { run: Run }) {
  const { out, score: s } = run
  return (
    <div className="case">
      <div className="muted">{run.text}</div>
      {out.ok ? (
        <>
          <div>Cleaned: {out.result.cleaned}</div>
          <div>Notes: {out.result.notes.map((n) => `${n.text} (${n.feeling}, ${n.topic}, ${n.source})`).join('; ') || 'none'}</div>
          <div>Reaction: {out.result.breakdown.reaction.join('; ') || 'not mentioned'}</div>
          <div className="muted">{out.ms} ms</div>
          {s && (s.problems.length
            ? <div className="status no">{s.problems.join('; ')}</div>
            : <div className="status yes">OK</div>)}
        </>
      ) : <div className="status no">{out.error} ({out.ms} ms)</div>}
    </div>
  )
}

function UpdateToast() {
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW()
  if (!needRefresh) return null
  return (
    <div className="toast">
      <span>New version ready</span>
      <button onClick={() => updateServiceWorker(true)}>Reload</button>
    </div>
  )
}
