import { useEffect, useRef, useState, type ReactNode } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { QrScanner } from '../QrScanner'
import { inviteToQr, newInvite, qrToInvite } from '../lib/pairCrypto'
import { channel, createMailbox, joinMailbox, newDeviceId, receive, removeMailbox, savePairing, send, type Channel, type Hello } from '../lib/pairing'
import { setKV } from '../db'
import { readBuddy, sharedBuddy } from '../lib/sync'
import type { SharedProfile } from '../types'
import { saveSettings, useApp } from '../store'
import { Icon, PairScene, type Mood } from '../art'
import { BackButton, Btn, Burst, Dots, Loading } from '../ui'

type Step = 'menu' | 'show' | 'scan' | 'confirm' | 'wait' | 'done'
const POLL_MS = 2000

/** QR pairing (PLAN.md section 8). A shows the code, B scans it and says hello, A confirms and says hello back. */
export function Pair({ onDone, top }: { onDone: (paired: boolean) => void; top?: ReactNode }) {
  const { profile, settings, me, them } = useApp()
  const [step, setStep] = useState<Step>('menu')
  const [qr, setQr] = useState('')
  const [expired, setExpired] = useState(false)
  const [error, setError] = useState('')
  const [hello, setHello] = useState<Hello | null>(null)
  const [scanKey, setScanKey] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [joining, setJoining] = useState(false)
  const ch = useRef<{ c: Channel; secret: string } | null>(null)
  const deviceId = useRef(newDeviceId())

  const to = (s: Step) => { setError(''); setStep(s) }
  const back = () => { if (ch.current && step !== 'done') removeMailbox(ch.current.c); ch.current = null; to('menu') }

  const finish = async (h: Hello, role: 'A' | 'B') => {
    const { c, secret } = ch.current!
    // Before the pairing, so their first sync can only replace this with something newer.
    await setKV('partnerProfile', { name: h.name, buddy: h.buddy } satisfies SharedProfile)
    await savePairing({ mailbox: c.mailbox, secret, role, deviceId: deviceId.current, partnerDeviceId: h.deviceId, partnerName: h.name, pairedAt: new Date().toISOString() })
    if (!settings.partnerName.trim()) await saveSettings({ partnerName: h.name })
    setHello(h)
    to('done')
  }
  const myHello = (): Hello => ({ type: 'hello', name: profile.name.trim(), deviceId: deviceId.current, buddy: sharedBuddy(me) })

  // Poll the relay while waiting for the other phone. 409 means B hasn't joined yet.
  const poll = (role: 'A' | 'B', onHello: (h: Hello) => void) => {
    let stop = false
    const tick = async () => {
      if (stop) return
      try {
        await receive<Hello>(ch.current!.c, (m) => { if (m?.type === 'hello' && typeof m.name === 'string') { stop = true; onHello({ ...m, buddy: readBuddy(m.buddy) }) } })
      } catch (e) {
        const status = (e as { status?: number }).status
        if (status === 404) { stop = true; setError(role === 'B' ? 'Pairing was cancelled on the other phone.' : 'This code stopped working. Show a new one.') }
        else if (status !== 409) setError(e instanceof Error ? e.message : 'Something went wrong.')
      }
      if (!stop) timer = window.setTimeout(tick, POLL_MS)
    }
    let timer = window.setTimeout(tick, POLL_MS)
    return () => { stop = true; clearTimeout(timer) }
  }

  // Phone A: make a mailbox, show its code, wait for B's hello.
  useEffect(() => {
    if (step !== 'show') return
    let cancel = () => {}
    let live = true
    setQr(''); setExpired(false)
    ;(async () => {
      try {
        const inv = newInvite()
        const c = await channel(inv.mailbox, inv.secret, 'A')
        await createMailbox(c)
        if (!live) return removeMailbox(c)
        ch.current = { c, secret: inv.secret }
        setQr(inviteToQr(inv))
        const exp = window.setTimeout(() => setExpired(true), inv.expires - Date.now())
        const stopPoll = poll('A', (h) => { setHello(h); to('confirm') })
        cancel = () => { clearTimeout(exp); stopPoll() }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not make a code.')
      }
    })()
    return () => { live = false; cancel() }
  }, [step, attempt])

  // Phone B: after the scan, wait for A to confirm.
  useEffect(() => {
    if (step !== 'wait') return
    return poll('B', (h) => finish(h, 'B'))
  }, [step])

  const scanned = async (text: string) => {
    setJoining(true)
    try {
      const inv = qrToInvite(text)
      const c = await channel(inv.mailbox, inv.secret, 'B')
      await joinMailbox(c)
      ch.current = { c, secret: inv.secret }
      await send(c, myHello())
      to('wait')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That code did not work.')
      setScanKey((k) => k + 1)   // restart the camera for another try
    } finally { setJoining(false) }
  }

  const accept = async () => {
    try {
      await send(ch.current!.c, myHello())
      await finish(hello!, 'A')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not finish pairing.')
    }
  }

  const err = error && <p role="alert" className="alert">{error}</p>
  const scene = (mood?: Mood) => <PairScene me={me} them={hello?.buddy ?? them} mood={mood} />

  if (step === 'show') return (
    <main className="screen onboard">
      <BackButton onClick={back} />
      <h1 className="h1">Let them scan this</h1>
      <section className="card">
      <p>On the other phone, choose Scan their code.</p>
      <div style={{ background: '#fff', padding: 24, opacity: expired ? 0.25 : 1 }}>
        {qr ? <QRCodeSVG value={qr} size={512} fgColor="#1F1833" level="M" role="img" aria-label="Pairing QR code" style={{ display: 'block', width: '100%', height: 'auto' }} />
          : !error && <div style={{ aspectRatio: '1', color: '#4A2F38', display: 'grid', alignContent: 'center' }}><Loading label="Making your code" now /></div>}
      </div>
      {expired ? <><p className="alert">This code expired.</p><button className="btn" onClick={() => setAttempt((n) => n + 1)}>Show a new code</button></>
        : qr && <p className="small muted">Waiting for the other phone. The code works once, for 10 minutes.</p>}
      {err}
      {error && !qr && <button className="btn" onClick={() => { setError(''); setAttempt((n) => n + 1) }}>Try again</button>}
      </section>
    </main>
  )

  if (step === 'scan') return (
    <main className="screen onboard">
      <BackButton onClick={back} />
      <h1 className="h1">Point at their code</h1>
      <section className="card">
        {joining ? <Loading label="Code found. Connecting" now /> : <QrScanner key={scanKey} onResult={scanned} />}
        {err}
      </section>
    </main>
  )

  if (step === 'confirm') return (
    <main className="screen moment">
      <div className="moment-body">
        {scene()}
        <h1 className="h1">Pair with {hello?.name || 'this phone'}?</h1>
        <p className="on-bg">Only pair with your partner's phone. You can unpair later in Settings.</p>
        {err}
      </div>
      <div className="moment-actions">
        <Btn working="Pairing" onClick={accept}>Pair</Btn>
        <button className="link center" onClick={back}>Cancel</button>
      </div>
    </main>
  )

  if (step === 'wait') return (
    <main className="screen moment">
      <div className="moment-body">
        {scene()}
        <h1 className="h1">Almost there</h1>
        <p role="status" className="on-bg">Tap Pair on the other phone<Dots /></p>
        {err}
      </div>
      <div className="moment-actions"><button className="link center" onClick={back}>Cancel</button></div>
    </main>
  )

  if (step === 'done') return (
    <main className="screen moment">
      <Burst />
      <div className="moment-body">
      {scene('happy')}
      <h1 className="h1">You're paired with {settings.partnerName.trim() || hello?.name}</h1>
      <section className="card">
        <p>You each choose what to share. Notes start as Only me, and dates start as Shared.</p>
        <p>Only the person who added something can edit or delete it.</p>
      </section>
      </div>
      <div className="moment-actions"><button className="btn" onClick={() => onDone(true)}>Start</button></div>
    </main>
  )

  return (
    <main className="screen moment">
      {top}
      <div className="moment-body">
        {scene()}
        <h1 className="h1">Pair with your partner</h1>
        <section className="card">
          <p className="fact"><Icon name="mail" /><span><b>Shared</b> shows on both phones.</span></p>
          <p className="fact"><Icon name="lock" /><span><b>Only me</b> stays on your phone.</span></p>
        </section>
        {!profile.name.trim() && <p className="alert">Add your name in Settings first, so your partner knows it is you.</p>}
      </div>
      <div className="moment-actions">
      <button className="btn" disabled={!profile.name.trim()} onClick={() => to('show')}>Show my QR code</button>
      <button className="btn plain" disabled={!profile.name.trim()} onClick={() => to('scan')}>Scan their code</button>
      <button className="link center" onClick={() => onDone(false)}>Not now</button>
      </div>
    </main>
  )
}
