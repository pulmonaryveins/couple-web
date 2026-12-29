import { useState } from 'react'
import { setKV } from '../db'
import { saveProfile, saveSettings } from '../store'
import type { Pronoun } from '../types'

export function Onboarding() {
  const [step, setStep] = useState<'name' | 'partner' | 'done'>('name')
  const [name, setName] = useState('')
  const [partner, setPartner] = useState('')
  const [pronoun, setPronoun] = useState<Pronoun>('she')
  const [error, setError] = useState('')

  const next = async () => {
    if (step === 'name') {
      if (!name.trim()) return setError('Enter your name so your partner knows it is you.')
      await saveProfile({ name: name.trim() })
      setStep('partner')
    } else if (step === 'partner') {
      if (!partner.trim()) return setError('Enter what you call them.')
      await saveSettings({ partnerName: partner.trim(), pronoun })
      setStep('done')
    } else {
      navigator.storage?.persist?.()
      await setKV('onboarded', true)
    }
    setError('')
  }

  return (
    <main className="screen onboard">
      {step === 'name' && (
        <>
          <h1 className="h1">What's your name?</h1>
          <p className="muted">Your partner sees this when you pair. There's no account or password.</p>
          <input className="field lg" aria-label="Your name" value={name} onChange={(e) => { setName(e.target.value); setError('') }} autoComplete="given-name" />
        </>
      )}
      {step === 'partner' && (
        <>
          <h1 className="h1">Who are the notes about?</h1>
          <p className="muted">Only you see this name. It's used on your screens.</p>
          <input className="field lg" aria-label="Their name" value={partner} onChange={(e) => { setPartner(e.target.value); setError('') }} />
          <div className="stack gap8">
            <span style={{ fontWeight: 500 }}>Words to use for them</span>
            <div className="grid3" style={{ gap: 6 }} role="group" aria-label="Pronouns">
              {(['she', 'he', 'they'] as Pronoun[]).map((p) => (
                <button key={p} type="button" className="pick private" aria-pressed={pronoun === p} onClick={() => setPronoun(p)}>
                  {p === 'she' ? 'she/her' : p === 'he' ? 'he/him' : 'they/them'}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      {step === 'done' && (
        <>
          <h1 className="h1">You're set up</h1>
          <p>You choose what to share. Notes start as Only me, and dates start as Shared.</p>
          <p>Only the person who added something can edit or delete it.</p>
          <p className="muted">Pairing with your partner's phone comes in a later version. Until then, nothing leaves this phone.</p>
        </>
      )}
      {error && <p role="alert" className="alert">{error}</p>}
      <button className="btn" onClick={next}>{step === 'done' ? 'Start' : 'Continue'}</button>
    </main>
  )
}
