import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { QrScanner } from '../QrScanner'
import { inviteToQr, newInvite, qrToInvite } from '../lib/pairCrypto'
import { channel, createMailbox, joinMailbox, newDeviceId, receive, removeMailbox, savePairing, send, type Channel, type Hello } from '../lib/pairing'
import { saveSettings, useApp } from '../store'

type Step = 'menu' | 'show' | 'scan' | 'confirm' | 'wait' | 'done'
const POLL_MS = 2000

/** QR pairing (PLAN.md section 8). A shows the code, B scans it and says hello, A confirms and says hello back. */
export function Pair({ onDone }: { onDone: (paired: boolean) => void }) {
  const { profile, settings } = useApp()
  const [step, setStep] = useState<Step>('menu')
  const [qr, setQr] = useState('')
  const [expired, setExpired] = useState(false)
  const [error, setError] = useState('')
  const [hello, setHello] = useState<Hello | null>(null)
  const [scanKey, setScanKey] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const ch = useRef<{ c: Channel; secret: string } | null>(null)
  const deviceId = useRef(newDeviceId())

  const to = (s: Step) => { setError(''); setStep(s) }
  const back = () => { if (ch.current && step !== 'done') removeMailbox(ch.current.c); ch.current = null; to('menu') }

  const finish = async (h: Hello, role: 'A' | 'B') => {
    const { c, secret } = ch.current!
    await savePairing({ mailbox: c.mailbox, secret, role, deviceId: deviceId.current, partnerDeviceId: h.deviceId, partnerName: h.name, pairedAt: new Date().toISOString() })
    if (!settings.partnerName.trim()) await saveSettings({ partnerName: h.name })
    setHello(h)
    to('done')
  }
  const myHello = (): Hello => ({ type: 'hello', name: profile.name.trim(), deviceId: deviceId.current })

  // Poll the relay while waiting for the other phone. 409 means B hasn't joined yet.
  const poll = (role: 'A' | 'B', onHello: (h: Hello) => void) => {
    let stop = false
    const tick = async () => {
      if (stop) return
      try {
        await receive<Hello>(ch.current!.c, (m) => { if (m?.type === 'hello' && typeof m.name === 'string') { stop = true; onHello(m) } })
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
    }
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

  if (step === 'show') return (
    <main className="screen onboard" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 80px)' }}>
      <h1 className="h1">Let them scan this</h1>
      <p className="muted">On the other phone, choose Scan their code.</p>
      <div style={{ background: '#fff', borderRadius: 28, padding: 32, opacity: expired ? 0.25 : 1 }}>
        {qr ? <QRCodeSVG value={qr} size={512} fgColor="#1F1833" level="M" role="img" aria-label="Pairing QR code" style={{ display: 'block', width: '100%', height: 'auto' }} />
          : <div style={{ aspectRatio: '1' }} />}
      </div>
      {expired ? <><p className="alert">This code expired.</p><button className="btn" onClick={() => setAttempt((n) => n + 1)}>Show a new code</button></>
        : <p className="small muted">The code works once, for 10 minutes.</p>}
      {err}
      <button className="link center" onClick={back}>Back</button>
    </main>
  )

  if (step === 'scan') return (
    <main className="screen onboard" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 80px)', background: '#1F1833', color: '#fff' }}>
      <h1 className="h1">Point at their code</h1>
      <QrScanner key={scanKey} onResult={scanned} />
      {error && <p role="alert" style={{ fontWeight: 500, color: '#FF9DBF' }}>{error}</p>}
      <button className="link center" style={{ color: '#fff' }} onClick={back}>Back</button>
    </main>
  )

  if (step === 'confirm') return (
    <main className="screen onboard">
      <h1 className="h1">Pair with {hello?.name || 'this phone'}?</h1>
      <p className="muted">Only pair with your partner's phone. You can unpair later in Settings.</p>
      {err}
      <button className="btn" onClick={accept}>Pair</button>
      <button className="link center" onClick={back}>Cancel</button>
    </main>
  )

  if (step === 'wait') return (
    <main className="screen onboard">
      <h1 className="h1">Almost there</h1>
      <p className="muted">Tap Pair on the other phone.</p>
      {err}
      <button className="link center" onClick={back}>Cancel</button>
    </main>
  )

  if (step === 'done') return (
    <main className="screen onboard" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 120px)' }}>
      <h1 className="h1">You're paired with {settings.partnerName.trim() || hello?.name}</h1>
      <p>You each choose what to share. Notes start as Only me, and dates start as Shared.</p>
      <p>Only the person who added something can edit or delete it.</p>
      <button className="btn" onClick={() => onDone(true)}>Start</button>
    </main>
  )

  return (
    <main className="screen onboard" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 120px)' }}>
      <h1 className="h1">Pair with your partner</h1>
      <p className="muted">What you mark as Shared shows on both phones. Everything else stays on yours.</p>
      {!profile.name.trim() && <p className="alert">Add your name in Settings first, so your partner knows it is you.</p>}
      <button className="btn" disabled={!profile.name.trim()} onClick={() => to('show')}>Show my QR code</button>
      <button className="btn outline" disabled={!profile.name.trim()} onClick={() => to('scan')}>Scan their code</button>
      <button className="link center" onClick={() => onDone(false)}>Not now</button>
    </main>
  )
}
