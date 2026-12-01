import { useEffect, useState } from 'react'
import * as C from '../cloud'
import type { State } from '../sim/types'
import { importSave } from '../store'
import { money } from './format'
import { Icon } from './icons'
import { ask } from './ask'

const SLOT_NAME: Record<C.CloudSlot, string> = { auto: 'Auto-sync', 0: 'Cloud 1', 1: 'Cloud 2', 2: 'Cloud 3' }
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago` }

function useCloudSaves(key: string | null) {
  const [saves, setSaves] = useState<C.CloudSave[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const refresh = () => {
    if (!key) return
    setError(null)
    C.listCloud().then(setSaves, e => setError((e as Error).message))
  }
  useEffect(refresh, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return { saves, error, refresh }
}

function LinkKey({ onLinked }: { onLinked: (k: string) => void }) {
  const [input, setInput] = useState('')
  const ok = C.isValidKey(input)
  return (
    <div className="row">
      <input className="grow" placeholder="Paste a sync key from another device" value={input} onChange={e => setInput(e.target.value)} aria-label="Sync key" />
      <button disabled={!ok} onClick={() => { C.linkKey(input); onLinked(input.trim()) }}>Link</button>
    </div>
  )
}

export function CloudPanel({ s }: { s: State }) {
  const [key, setKey] = useState(C.syncKey)
  const [show, setShow] = useState(false)
  const [auto, setAuto] = useState(C.autoSyncOn)
  const [msg, setMsg] = useState<string | null>(null)
  const { saves, error, refresh } = useCloudSaves(key)
  const st = C.cloudStatus()

  const run = async (label: string, fn: () => Promise<unknown>) => {
    setMsg(`${label}…`)
    try { await fn(); setMsg(`${label} — done.`); refresh() } catch (e) { setMsg((e as Error).message) }
  }

  if (!key) return (
    <div className="card">
      <b><Icon name="cloud" /> Cloud sync</b>
      <p className="muted">Keep your studio safe and play on any device. No account needed: you get a secret sync key — enter it on another device to link them. Anyone with the key can read and overwrite your cloud saves, so keep it private.</p>
      <div className="row wrap">
        <button className="primary" onClick={() => { setKey(C.createKey()); C.setAutoSync(true); setAuto(true) }}>Turn on cloud sync</button>
      </div>
      <LinkKey onLinked={setKey} />
    </div>
  )

  return (
    <div className="card">
      <div className="row between">
        <b><Icon name="cloud" /> Cloud sync</b>
        <button className="ghost small" onClick={refresh}>Refresh</button>
      </div>
      <div className="row wrap">
        <span className="muted">Sync key:</span>
        <code className="key">{show ? key : '•'.repeat(12) + key.slice(-4)}</code>
        <button className="ghost small" onClick={() => setShow(x => !x)}>{show ? 'Hide' : 'Show'}</button>
        <button className="ghost small" onClick={() => navigator.clipboard?.writeText(key).then(() => setMsg('Sync key copied. Paste it on your other device.'), () => setShow(true))}>Copy</button>
      </div>
      <label className="toggle">
        <input type="checkbox" checked={auto} onChange={e => { C.setAutoSync(e.target.checked); setAuto(e.target.checked) }} />
        Auto-sync this game <small className="muted">uploads to the Auto-sync slot at most once a minute while playing
          {st.lastSync ? ` · last ${ago(st.lastSync)}` : ''}</small>{st.error && <small className="error"> <Icon name="warning" size={14} /> {st.error}</small>}
      </label>
      {error && <p className="error">{error}</p>}
      <div className="research-grid">
        {C.CLOUD_SLOTS.map(slot => {
          const save = saves?.find(x => x.slot === slot)
          return (
            <div key={slot} className={`card research ${save ? '' : 'locked'}`}>
              <b>{SLOT_NAME[slot]}</b>
              {save ? <p className="muted">{save.meta.company} · {save.meta.date}<br />{money(save.meta.cash)} · {save.meta.games} games · {ago(save.updated)}</p>
                : <p className="muted">{saves ? 'Empty' : '…'}</p>}
              <div className="row wrap">
                <button onClick={() => { const up = () => run('Uploading', () => C.uploadCloud(slot, s)); if (save) ask(`Overwrite ${SLOT_NAME[slot]} in the cloud?`, up); else up() }}>Upload</button>
                {save && <button onClick={() => ask(`Load ${SLOT_NAME[slot]}? Your current game will be replaced.`, () => run('Loading', async () => { const err = importSave(await C.downloadCloud(slot)); if (err) throw new Error(err) }))}>Load</button>}
                {save && slot !== 'auto' && <button className="danger ghost" onClick={() => ask(`Delete ${SLOT_NAME[slot]} from the cloud?`, () => run('Deleting', () => C.deleteCloud(slot)))}>Delete</button>}
              </div>
            </div>
          )
        })}
      </div>
      <div className="row wrap">
        {msg && <span className="muted">{msg}</span>}
        <button className="danger ghost" onClick={() => ask('Unlink this device? Copy your sync key first — without it you cannot reach these cloud saves again.', () => (C.unlink(), setKey(null)))}>Unlink this device</button>
      </div>
    </div>
  )
}

/** Compact loader for the founding screen: link a key and continue a cloud save. */
export function CloudLoader() {
  const [key, setKey] = useState(C.syncKey)
  const [open, setOpen] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const { saves, error } = useCloudSaves(open ? key : null)
  if (!open) return <button type="button" className="ghost" onClick={() => setOpen(true)}><Icon name="cloud" /> Continue from the cloud</button>
  return (
    <div className="card">
      {!key ? <LinkKey onLinked={setKey} /> : (
        <div className="row wrap">
          {error && <span className="error">{error}</span>}
          {saves?.length === 0 && <span className="muted">No cloud saves for this key yet.</span>}
          {saves?.map(sv => (
            <button key={sv.slot} type="button" onClick={async () => { try { const err = importSave(await C.downloadCloud(sv.slot)); if (err) setMsg(err) } catch (e) { setMsg((e as Error).message) } }}>
              {SLOT_NAME[sv.slot]}: {sv.meta.company} · {sv.meta.date}
            </button>
          ))}
        </div>
      )}
      {msg && <p className="error">{msg}</p>}
    </div>
  )
}
