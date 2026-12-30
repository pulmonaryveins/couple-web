import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { eraseAll, makeBackup, restoreBackup, saveFile } from '../lib/backup'
import { deletePhotos, savePhotos } from '../lib/photos'
import { unpair } from '../lib/sync'
import { THEMES } from '../look'
import { saveProfile, saveSettings, useApp, usePairing, type SettingsTab } from '../store'
import type { Pronoun } from '../types'
import { Buddy, Icon, type IconName } from '../art'
import { SelectField } from '../pickers'
import { BuddyField } from '../wardrobe'
import { Avatar, BackButton, Btn, Choice, Confirm, Loading, ShareChoice, Switch } from '../ui'

const TABS: [SettingsTab, string, IconName | 'me'][] = [['profile', 'Profile', 'me'], ['prefs', 'Preferences', 'gear'], ['partner', 'Partner', 'love'], ['data', 'Data', 'chest']]

export const PRONOUNS: [Pronoun, string][] = [['she', 'she/her'], ['he', 'he/him'], ['they', 'they/them']]

export function Settings({ tab: first = 'profile' }: { tab?: SettingsTab }) {
  const { go, me } = useApp()
  const [tab, setTab] = useState<SettingsTab>(first)
  return (
    <main className="split">
      <header>
        <BackButton onClick={() => go({ name: 'home' })} />
        <h1 className="h1">Settings</h1>
        <div role="group" aria-label="Settings sections" className="seg icons">
          {TABS.map(([id, label, sprite]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{sprite === 'me' ? <Buddy {...me} size={24} /> : <Icon name={sprite} size={24} />}{label}</button>)}
        </div>
      </header>
      <div key={tab} className="scroll stack gap18 pop">
        {tab === 'profile' && <ProfileTab />}
        {tab === 'prefs' && <PreferencesTab />}
        {tab === 'partner' && <PartnerTab />}
        {tab === 'data' && <DataTab />}
      </div>
    </main>
  )
}

function ProfileTab() {
  const { say, profile, settings, w, me } = useApp()
  const pairing = usePairing()
  const [busy, setBusy] = useState(false)

  const changePhoto = async (f?: File) => {
    if (!f) return
    setBusy(true)
    try {
      const { ids } = await savePhotos([f])
      if (!ids.length) return say("That photo couldn't be opened. Try another one.", 'bad')
      if (profile.photoId) await deletePhotos([profile.photoId])
      await saveProfile({ photoId: ids[0] })
      say('Photo changed', 'ok', 'look')
    } finally { setBusy(false) }
  }

  return (
    <>
      <section className="card">
        {busy ? <Loading label="Developing your photo" now /> : (
          <div className="start">
            <Avatar photoId={profile.photoId} pal={me} size={84} />
            <div className="stack gap8" style={{ flex: 1 }}>
              <label className="photo-pick"><Icon name="picture" />{profile.photoId ? 'Change photo' : 'Add a photo'}
                <input type="file" accept="image/*" onChange={(e) => { changePhoto(e.target.files?.[0]); e.target.value = '' }} />
              </label>
              {profile.photoId && <button className="link" onClick={async () => { await deletePhotos([profile.photoId!]); await saveProfile({ photoId: undefined }) }}>Remove photo</button>}
            </div>
          </div>
        )}
        <label className="lbl">Name<input className="field" value={profile.name} maxLength={80} placeholder="Your name" onChange={(e) => saveProfile({ name: e.target.value })} /></label>
        <label className="lbl">Status<input className="field" value={profile.status ?? ''} maxLength={60} placeholder="How are you today?" onChange={(e) => saveProfile({ status: e.target.value })} /></label>
        <div className="wrap">
          {['Busy today', 'Free tonight', 'Thinking of you'].map((t) => <button key={t} className="chip" aria-pressed={profile.status === t} onClick={() => saveProfile({ status: t })}>{t}</button>)}
        </div>
        <p className="small muted">{pairing ? `${w.Name} sees your name, photo and status.` : 'Your partner sees your name, photo and status after you pair.'}</p>
      </section>
      <section className="card">
        <BuddyField who="me" />
        <p className="small muted">{pairing ? `${w.Name} sees this buddy too, with everything it wears.` : 'Your partner sees this buddy too after you pair.'}</p>
      </section>
    </>
  )
}

function PreferencesTab() {
  const { settings, w } = useApp()
  const [askAi, setAskAi] = useState(false)
  return (
    <>
      <section className="card">
        <h2 className="h2"><Icon name="sparkle" />Look</h2>
        <div className="grid4" role="group" aria-label="Theme">
          {THEMES.map((t) => (
            <button key={t.id} type="button" className="pick tall" aria-pressed={settings.theme === t.id} onClick={() => saveSettings({ theme: t.id })}>
              <span className="swatch" style={{ background: `linear-gradient(${t.sky}, ${t.bg})` }}><i style={{ background: t.primary }} /></span>{t.name}
            </button>
          ))}
        </div>
        <Choice label="Text size" value={settings.textSize} onPick={(textSize) => saveSettings({ textSize })} options={[['normal', 'Normal'], ['large', 'Large']]} />
      </section>

      <section className="card">
        <h2 className="h2"><Icon name="gear" />Motion and sound</h2>
        <div className="stack divided">
          <Switch on={settings.animations} label="Animations" help="Always off when Reduce Motion is on in iPhone Settings." onToggle={() => saveSettings({ animations: !settings.animations })} />
          <Switch on={settings.sounds} label="Sounds" help="Small blips when you tap and save." onToggle={() => saveSettings({ sounds: !settings.sounds })} />
        </div>
      </section>

      <section className="card">
        <h2 className="h2"><Icon name="notes" />New notes and dates</h2>
        <ShareChoice label="New notes start as" shared={settings.defaultNoteShared} onChange={(v) => saveSettings({ defaultNoteShared: v })} />
        <ShareChoice label="New dates start as" shared={settings.defaultDateShared} onChange={(v) => saveSettings({ defaultDateShared: v })} />
        <SelectField<number | null> label="Remind me before a date" value={settings.reminderMinutesBefore} options={[[null, 'No reminder'], [60, '1 hour before'], [1440, '1 day before'], [2880, '2 days before']]}
          onChange={(reminderMinutesBefore) => saveSettings({ reminderMinutesBefore })} />
      </section>

      <section className="card">
        <h2 className="h2"><Icon name="ask" />AI help</h2>
        <Switch on={settings.aiEnabled} label="Clean up notes with AI" help={settings.aiEnabled ? 'Uses Gemini to tidy notes, answer questions and give advice.' : 'Off. Notes use basic clean-up on this phone.'}
          onToggle={() => (settings.aiEnabled ? saveSettings({ aiEnabled: false }) : setAskAi(true))} />
        {askAi && !settings.aiEnabled && (
          <Confirm yes="Turn on AI" onNo={() => setAskAi(false)} onYes={() => { saveSettings({ aiEnabled: true }); setAskAi(false) }}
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
    </>
  )
}

function PartnerTab() {
  const { go, say, work, settings, partner, w, them } = useApp()
  const pairing = usePairing()
  const [asking, setAsking] = useState(false)
  const theirName = partner?.name ?? pairing?.partnerName
  return (
    <>
      <section className="card">
        {pairing && (
          <div className="start">
            <Avatar photoId={partner?.photoId} pal={them} size={60} />
            <span className="stack" style={{ gap: 2 }}>
              <span className="label big-text" style={{ overflowWrap: 'anywhere' }}>{theirName}</span>
              <span className="small muted">Paired{partner?.status ? `. ${partner.status}` : ''}</span>
            </span>
          </div>
        )}
        <label className="lbl">{pairing ? 'Nickname' : 'What you call them'}<input className="field" value={settings.partnerName} placeholder={theirName} onChange={(e) => saveSettings({ partnerName: e.target.value })} /></label>
        <Choice label="Words to use for them" value={settings.pronoun} options={PRONOUNS} onPick={(pronoun) => saveSettings({ pronoun })} />
        <p className="small muted">Only you see these choices.</p>
        <BuddyField who="them" />
      </section>
      <section className="card">
        <h2 className="h2"><Icon name="mail" />Pairing</h2>
        {pairing ? (asking
          ? <Confirm yes="Unpair" onNo={() => setAsking(false)} onYes={async () => { await work('Unpairing', unpair); setAsking(false); say('Unpaired') }}
              text="You will no longer see each other's shared notes and dates. You each keep what you added." />
          : <>
              <p>Shared notes and dates go to {w.name} on their own.</p>
              <button className="btn plain" onClick={() => setAsking(true)}>Unpair phones</button>
            </>
        ) : <>
          <p>Not paired. Nothing you add leaves this phone.</p>
          <button className="btn" onClick={() => go({ name: 'pair' })}>Pair our phones</button>
        </>}
      </section>
    </>
  )
}

function DataTab() {
  const { go, say, work } = useApp()
  const pairing = usePairing()
  const count = useLiveQuery(async () => (await Promise.all([db.notes.count(), db.plans.count(), db.days.count(), db.logs.count()])).reduce((a, b) => a + b, 0), []) ?? 0
  const [erasing, setErasing] = useState(false)
  const [backupPw, setBackupPw] = useState<{ a: string; b: string } | null>(null)
  const [restore, setRestore] = useState<{ file: File; pw: string } | null>(null)

  const doBackup = async () => {
    if (!backupPw || backupPw.a.length < 8) return say('Use a password of at least 8 characters.', 'bad')
    if (backupPw.a !== backupPw.b) return say("The passwords don't match.", 'bad')
    try {
      const file = await work('Packing your backup', () => makeBackup(backupPw.a))
      if (await saveFile(file)) { setBackupPw(null); say('Backup saved. Keep the password somewhere safe.', 'ok') }
    } catch { say("The backup couldn't be made. Try again.", 'bad') }
  }

  const doRestore = async () => {
    try {
      const n = await work('Unpacking your backup', () => restoreBackup(restore!.file, restore!.pw))
      setRestore(null)
      say(`Backup restored: ${n} notes.`, 'ok')
    } catch (e) {
      say(e instanceof Error ? e.message : 'Restore failed.', 'bad')
    }
  }

  return (
    <>
      <section className="card">
        <h2 className="h2"><Icon name="chest" />Backups</h2>
        <p>{count} {count === 1 ? 'item' : 'items'} added by you. {pairing ? 'Shared ones are on both phones.' : 'All kept on this phone.'} Deleting the app deletes them, so save backups.</p>
        {!backupPw ? (
          <button className="btn" onClick={() => setBackupPw({ a: '', b: '' })}>Save a backup</button>
        ) : (
          <form className="stack gap14" onSubmit={(e) => { e.preventDefault(); doBackup() }}>
            <p>Choose a password for this backup. Without it the backup can't be opened.</p>
            <input className="field" type="password" aria-label="Password" placeholder="Password" autoComplete="new-password" value={backupPw.a} onChange={(e) => setBackupPw({ ...backupPw, a: e.target.value })} />
            <input className="field" type="password" aria-label="Repeat password" placeholder="Repeat password" autoComplete="new-password" value={backupPw.b} onChange={(e) => setBackupPw({ ...backupPw, b: e.target.value })} />
            <div className="grid2">
              <button type="button" className="btn plain" onClick={() => setBackupPw(null)}>Cancel</button>
              <button type="submit" className="btn">Save backup</button>
            </div>
          </form>
        )}
        {!restore ? (
          <label className="photo-pick">Restore a backup
            <input type="file" accept="application/json,.json" onChange={(e) => { const f = e.target.files?.[0]; if (f) setRestore({ file: f, pw: '' }); e.target.value = '' }} />
          </label>
        ) : (
          <form className="stack gap14" onSubmit={(e) => { e.preventDefault(); doRestore() }}>
            <p>Restoring replaces everything on this phone with <b>{restore.file.name}</b>.</p>
            <input className="field" type="password" aria-label="Backup password" placeholder="Backup password" value={restore.pw} onChange={(e) => setRestore({ ...restore, pw: e.target.value })} />
            <div className="grid2">
              <button type="button" className="btn plain" onClick={() => setRestore(null)}>Cancel</button>
              <button type="submit" className="btn" disabled={!restore.pw}>Restore</button>
            </div>
          </form>
        )}
      </section>

      <section className="card">
        <h2 className="h2"><Icon name="gear" />Device checks</h2>
        <p>Tests for the iPhone: storage, camera, QR, Calendar and AI.</p>
        <button className="btn plain" onClick={() => go({ name: 'checks' })}>Open device checks</button>
      </section>

      <section className="card">
        <h2 className="h2"><Icon name="no" />Erase</h2>
        {erasing
          ? <Confirm yes="Erase" onNo={() => setErasing(false)} onYes={async () => { await work('Erasing', eraseAll); setErasing(false); say('Everything you added was erased') }}
              text={`This deletes your notes, dates, follow-ups and photos${pairing ? ', and removes what you shared from the other phone' : ''}. It can't be undone without a backup.`} />
          : <button className="btn plain" onClick={() => setErasing(true)}>Erase everything I added</button>}
      </section>
    </>
  )
}
