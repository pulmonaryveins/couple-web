import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { eraseAll, makeBackup, restoreBackup, saveFile } from '../lib/backup'
import { deletePhotos, savePhotos } from '../lib/photos'
import { unpair } from '../lib/sync'
import { saveProfile, saveSettings, useApp, usePairing } from '../store'
import type { Pronoun } from '../types'
import { Avatar, Confirm, Switch } from '../ui'

export function Settings() {
  const { go, say, profile, settings, partner, w } = useApp()
  const pairing = usePairing()
  const count = useLiveQuery(async () => (await Promise.all([db.notes.count(), db.plans.count(), db.days.count(), db.logs.count()])).reduce((a, b) => a + b, 0), []) ?? 0
  const [ask, setAsk] = useState<'' | 'ai' | 'erase' | 'restore' | 'unpair'>('')
  const [backupPw, setBackupPw] = useState<{ a: string; b: string } | null>(null)
  const [restore, setRestore] = useState<{ file: File; pw: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const changePhoto = async (f?: File) => {
    if (!f) return
    const { ids } = await savePhotos([f])
    if (!ids.length) return say("That photo couldn't be opened. Try another one.")
    if (profile.photoId) await deletePhotos([profile.photoId])
    await saveProfile({ photoId: ids[0] })
  }

  const doBackup = async () => {
    if (!backupPw || backupPw.a.length < 8) return say('Use a password of at least 8 characters.')
    if (backupPw.a !== backupPw.b) return say("The passwords don't match.")
    setBusy(true)
    try {
      const ok = await saveFile(await makeBackup(backupPw.a))
      if (ok) { setBackupPw(null); say('Backup saved. Keep the password somewhere safe.') }
    } finally { setBusy(false) }
  }

  const doRestore = async () => {
    setBusy(true)
    try {
      const n = await restoreBackup(restore!.file, restore!.pw)
      setRestore(null); setAsk('')
      say(`Backup restored: ${n} notes.`)
    } catch (e) {
      say(e instanceof Error ? e.message : 'Restore failed.')
    } finally { setBusy(false) }
  }

  const pair = (val: boolean, current: boolean, set: (v: boolean) => void, label: string) => (
    <div className="stack gap8">
      <span style={{ fontWeight: 500 }}>{label}</span>
      <div className="grid2" style={{ gap: 6 }} role="group" aria-label={label}>
        <button type="button" className="pick private" aria-pressed={!current} onClick={() => set(false)}>Only me</button>
        <button type="button" className="pick share" aria-pressed={current} onClick={() => set(val)}>Shared</button>
      </div>
    </div>
  )

  return (
    <main className="screen" style={{ gap: 32, paddingTop: 'calc(env(safe-area-inset-top) + 32px)' }}>
      <div className="stack" style={{ alignItems: 'flex-start', gap: 6 }}>
        <button className="back" onClick={() => go({ name: 'home' })}>Back</button>
        <h1 className="h1">Settings</h1>
      </div>

      <section className="stack gap16">
        <h2 className="h2">Your profile</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Avatar photoId={profile.photoId} name={profile.name} size={72} bg="#1F1833" />
          <div className="stack" style={{ alignItems: 'flex-start' }}>
            <label className="link photo-pick" style={{ border: 0, minHeight: 44, justifyContent: 'flex-start' }}>Change photo
              <input type="file" accept="image/*" onChange={(e) => { changePhoto(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            {profile.photoId && <button className="link" onClick={async () => { await deletePhotos([profile.photoId!]); await saveProfile({ photoId: undefined }) }}>Remove photo</button>}
          </div>
        </div>
        <label className="lbl">Name<input className="field" value={profile.name} placeholder="Your name" onChange={(e) => saveProfile({ name: e.target.value })} /></label>
        <div className="stack gap8">
          <label className="lbl">Status<input className="field" value={profile.status ?? ''} maxLength={60} placeholder="How are you today?" onChange={(e) => saveProfile({ status: e.target.value })} /></label>
          <div className="wrap" style={{ gap: 6 }}>
            {['Busy today', 'Free tonight', 'Thinking of you'].map((t) => <button key={t} className="chip idea" onClick={() => saveProfile({ status: t })}>{t}</button>)}
          </div>
          <p className="small muted">{pairing ? `${w.Name} sees your name, photo and status.` : 'Your partner sees your name, photo and status after you pair.'}</p>
        </div>
      </section>

      <section className="stack gap16">
        <h2 className="h2">Your partner</h2>
        {pairing && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <Avatar photoId={partner?.photoId} name={partner?.name ?? pairing.partnerName} size={56} bg="#14788A" />
            <span className="stack" style={{ gap: 2, minWidth: 0 }}>
              <span style={{ fontWeight: 600, fontSize: 18, overflowWrap: 'anywhere' }}>{partner?.name ?? pairing.partnerName}</span>
              <span className="small muted">Paired{partner?.status ? `. ${partner.status}` : ''}</span>
            </span>
          </div>
        )}
        <label className="lbl">{pairing ? 'Nickname' : 'What you call them'}<input className="field" value={settings.partnerName} placeholder={partner?.name ?? pairing?.partnerName} onChange={(e) => saveSettings({ partnerName: e.target.value })} /></label>
        <div className="grid3" style={{ gap: 6 }} role="group" aria-label="Pronouns">
          {(['she', 'he', 'they'] as Pronoun[]).map((p) => (
            <button key={p} className="pick private" aria-pressed={settings.pronoun === p} onClick={() => saveSettings({ pronoun: p })}>{p === 'she' ? 'she/her' : p === 'he' ? 'he/him' : 'they/them'}</button>
          ))}
        </div>
        <p className="small muted" style={{ marginTop: -8 }}>{pairing ? 'Only you see the nickname and pronouns.' : 'Only you see this.'}</p>
        {pairing ? (ask === 'unpair'
          ? <Confirm yes="Unpair" onNo={() => setAsk('')} onYes={async () => { await unpair(); setAsk(''); say('Unpaired') }}
              text="You will no longer see each other's shared notes and dates. You each keep what you added." />
          : <button className="btn md outline" onClick={() => setAsk('unpair')}>Unpair phones</button>
        ) : <>
          <p className="muted">Not paired. Nothing you add leaves this phone.</p>
          <button className="btn md" onClick={() => go({ name: 'pair' })}>Pair our phones</button>
        </>}
      </section>

      <section className="stack gap18">
        <h2 className="h2">Preferences</h2>
        {pair(true, settings.defaultNoteShared, (v) => saveSettings({ defaultNoteShared: v }), 'New notes start as')}
        {pair(true, settings.defaultDateShared, (v) => saveSettings({ defaultDateShared: v }), 'New dates start as')}
        <label className="lbl">Remind me before a date
          <select className="field" value={settings.reminderMinutesBefore ?? ''} onChange={(e) => saveSettings({ reminderMinutesBefore: e.target.value ? Number(e.target.value) : null })}>
            <option value="">No reminder</option><option value="60">1 hour before</option><option value="1440">1 day before</option><option value="2880">2 days before</option>
          </select>
        </label>
        <div className="stack divided">
          <div className="row" style={{ padding: '12px 0', gap: 16 }}>
            <span className="stack" style={{ gap: 2 }}>
              <span style={{ fontWeight: 600 }}>Clean up notes with AI</span>
              <span className="small muted">{settings.aiEnabled ? 'Uses Gemini to tidy notes, answer questions and give advice.' : 'Off. Notes use basic clean-up on this phone.'}</span>
            </span>
            <Switch on={settings.aiEnabled} label="Clean up notes with AI" onToggle={() => (settings.aiEnabled ? saveSettings({ aiEnabled: false }) : setAsk('ai'))} />
          </div>
        </div>
        {ask === 'ai' && (
          <Confirm yes="Turn on AI" onNo={() => setAsk('')} onYes={() => { saveSettings({ aiEnabled: true }); setAsk('') }}
            text={<>
              <p>AI only runs when you tap Improve or ask something in Ask. Then this is sent to Google's Gemini:</p>
              <ul style={{ margin: '8px 0', paddingLeft: 20 }}>
                <li>Improve: the text you just wrote.</li>
                <li>Ask: your question, the last few messages of that chat, and up to 60 of your notes (text, feeling, topic, and whether it is a guess), plus the pronoun you chose.</li>
              </ul>
              <p>Never sent: your stories, photos, dates, follow-ups, the names you saved, or {w.name}'s shared notes.</p>
              <p style={{ marginTop: 8 }}>On the free tier Google may keep what is sent, and people may read it to improve their products. Advice in Ask is general, not professional help.</p>
            </>} />
        )}
        {settings.aiEnabled && (
          <label className="lbl">AI access code
            <input className="field" type="password" autoComplete="off" value={settings.aiAccessCode ?? ''} onChange={(e) => saveSettings({ aiAccessCode: e.target.value })} />
            <span className="small muted" style={{ fontWeight: 400 }}>{settings.aiAccessCode ? 'Saved on this phone.' : 'Needed before AI works. It is the APP_ACCESS_CODE set in Vercel.'}</span>
          </label>
        )}
      </section>

      <section className="stack gap14">
        <h2 className="h2">Your data</h2>
        <p className="muted">{count} {count === 1 ? 'item' : 'items'} added by you. {pairing ? 'Shared ones are on both phones.' : 'All kept on this phone.'} Deleting the app deletes them, so save backups.</p>
        {!backupPw ? (
          <button className="btn md outline" onClick={() => setBackupPw({ a: '', b: '' })}>Save a backup</button>
        ) : (
          <div className="card">
            <p>Choose a password for this backup. Without it the backup can't be opened.</p>
            <input className="field" type="password" placeholder="Password" autoComplete="new-password" value={backupPw.a} onChange={(e) => setBackupPw({ ...backupPw, a: e.target.value })} />
            <input className="field" type="password" placeholder="Repeat password" autoComplete="new-password" value={backupPw.b} onChange={(e) => setBackupPw({ ...backupPw, b: e.target.value })} />
            <div className="grid2">
              <button className="btn md outline" onClick={() => setBackupPw(null)}>Cancel</button>
              <button className="btn md" disabled={busy} onClick={doBackup}>{busy ? 'Saving…' : 'Save backup'}</button>
            </div>
          </div>
        )}
        {!restore ? (
          <label className="btn md outline photo-pick" style={{ borderRadius: 24 }}>Restore a backup
            <input type="file" accept="application/json,.json" onChange={(e) => { const f = e.target.files?.[0]; if (f) setRestore({ file: f, pw: '' }); e.target.value = '' }} />
          </label>
        ) : (
          <div className="card">
            <p>Restoring replaces everything on this phone with <b>{restore.file.name}</b>.</p>
            <input className="field" type="password" placeholder="Backup password" value={restore.pw} onChange={(e) => setRestore({ ...restore, pw: e.target.value })} />
            <div className="grid2">
              <button className="btn md outline" onClick={() => setRestore(null)}>Cancel</button>
              <button className="btn md" disabled={busy || !restore.pw} onClick={doRestore}>{busy ? 'Restoring…' : 'Restore'}</button>
            </div>
          </div>
        )}
        {ask === 'erase'
          ? <Confirm yes="Erase" onNo={() => setAsk('')} onYes={async () => { await eraseAll(); setAsk(''); say('Everything you added was erased') }}
              text={`This deletes your notes, dates, follow-ups and photos${pairing ? ', and removes what you shared from the other phone' : ''}. It can't be undone without a backup.`} />
          : <button className="link center" onClick={() => setAsk('erase')}>Erase everything I added</button>}
      </section>

      <section className="stack gap10">
        <h2 className="h2">Device checks</h2>
        <p className="muted">Tests for the iPhone: storage, camera, QR, Calendar and AI.</p>
        <button className="btn md outline" onClick={() => go({ name: 'checks' })}>Open device checks</button>
      </section>
    </main>
  )
}
