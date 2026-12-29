import { useState, type FormEvent } from 'react'
import { setKV } from '../db'
import { Icon, PairScene } from '../art'
import { saveProfile, saveSettings, useApp } from '../store'
import type { Pronoun } from '../types'
import { BackButton, Btn, Choice } from '../ui'
import { BuddyField } from '../wardrobe'
import { Pair } from './Pair'
import { PRONOUNS } from './Settings'

type Step = 'welcome' | 'name' | 'partner' | 'pair' | 'done'
const STEPS: Step[] = ['name', 'partner', 'pair']

function Progress({ step, onBack }: { step: Step; onBack: () => void }) {
  const at = STEPS.indexOf(step) + 1
  return (
    <div className="progress">
      <BackButton onClick={onBack} />
      <div className="progress-bars" role="img" aria-label={`Step ${at} of ${STEPS.length}`}>{STEPS.map((s, i) => <i key={s} className={i < at ? 'on' : undefined} />)}</div>
    </div>
  )
}

export function Onboarding() {
  const { settings, profile, me: pal, them } = useApp()
  const [step, setStep] = useState<Step>('welcome')
  const [typedName, setName] = useState<string | null>(null)
  const [typedPartner, setPartner] = useState<string | null>(null)
  const name = typedName ?? profile.name, partner = typedPartner ?? settings.partnerName   // keeps answers when the app is closed halfway
  const [error, setError] = useState('')
  const to = (s: Step) => { setError(''); setStep(s) }

  const next = async (e: FormEvent) => {
    e.preventDefault()
    if (step === 'name') {
      if (!name.trim()) return setError('Enter your name so your partner knows it is you.')
      await saveProfile({ name: name.trim() })
      to('partner')
    } else {
      if (!partner.trim()) return setError('Enter what you call them.')
      await saveSettings({ partnerName: partner.trim() })
      to('pair')
    }
  }
  const finish = () => { navigator.storage?.persist?.(); return setKV('onboarded', true) }

  if (step === 'pair') return <Pair top={<Progress step={step} onBack={() => to('partner')} />} onDone={(paired) => (paired ? finish() : to('done'))} />

  if (step === 'welcome') return (
    <main className="screen moment">
      <div className="moment-body">
        <PairScene me={pal} them={them} mood="happy" />
        <div className="brand"><img className="logo" src="/logo.svg" alt="" /><h1 className="h1 big">Softspot</h1></div>
        <p className="on-bg big-text">Remember what makes them melt.</p>
        <section className="card">
          <p className="fact"><Icon name="love" /><span>Note what they love, and what to avoid.</span></p>
          <p className="fact"><Icon name="dates" /><span>Get a quick reminder before every date.</span></p>
          <p className="fact"><Icon name="lock" /><span>No account. You choose what to share.</span></p>
        </section>
      </div>
      <div className="moment-actions"><button className="btn" onClick={() => to('name')}>Get started</button></div>
    </main>
  )

  if (step === 'done') return (
    <main className="screen moment">
      <div className="moment-body">
        <PairScene me={pal} them={them} mood="happy" />
        <h1 className="h1">You're all set{profile.name && `, ${profile.name}`}</h1>
        <section className="card">
          <p className="fact"><Icon name="lock" /><span>New notes start as <b>Only me</b>.</span></p>
          <p className="fact"><Icon name="mail" /><span>New dates start as <b>Shared</b>, once you pair.</span></p>
          <p className="fact"><Icon name="gear" /><span>Pair or change this any time in Settings.</span></p>
        </section>
      </div>
      <div className="moment-actions"><Btn working="Opening" onClick={finish}>Start</Btn></div>
    </main>
  )

  const me = step === 'name'
  return (
    <main className="screen moment">
      <Progress step={step} onBack={() => to(me ? 'welcome' : 'name')} />
      <form key={step} className="moment-form pop" onSubmit={next}>
        <div className="moment-body top">
          <PairScene me={pal} them={them} only={me ? 'me' : undefined} />
          <h1 className="h1">{me ? (name.trim() ? `Hi, ${name.trim()}!` : "What's your name?") : 'Who are your notes about?'}</h1>
          <p className="on-bg">{me ? 'Your partner sees this once you pair.' : 'Only you see what you pick here.'}</p>
          <section className="card">
            {me ? (
              <>
                <label className="lbl">Your name<input className="field" value={name} maxLength={80} autoComplete="given-name" enterKeyHint="next" onChange={(e) => { setName(e.target.value); setError('') }} /></label>
                {error && <p role="alert" className="alert">{error}</p>}
                <BuddyField who="me" />
              </>
            ) : (
              <>
                <label className="lbl">What you call them<input className="field" value={partner} enterKeyHint="next" onChange={(e) => { setPartner(e.target.value); setError('') }} /></label>
                {error && <p role="alert" className="alert">{error}</p>}
                <Choice<Pronoun> label="Words to use for them" value={settings.pronoun} options={PRONOUNS} onPick={(pronoun) => saveSettings({ pronoun })} />
                <BuddyField who="them" />
              </>
            )}
          </section>
        </div>
        <div className="moment-actions"><button type="submit" className="btn">Continue</button></div>
      </form>
    </main>
  )
}
