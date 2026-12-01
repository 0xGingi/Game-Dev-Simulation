import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { currentDialog, subscribeDialog, type DialogRequest } from './ask'

function DialogBox({ d }: { d: DialogRequest }) {
  const [text, setText] = useState(d.input ?? '')
  const ok = useRef<HTMLButtonElement>(null)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    ;(field.current ?? ok.current)?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') d.resolve(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [d])
  const submit = () => d.input === undefined ? d.resolve('') : text.trim() && d.resolve(text.trim())
  return (
    <div className="modal-bg" onMouseDown={e => e.target === e.currentTarget && d.resolve(null)}>
      <form className={`modal dialog ${d.danger ? 'danger' : ''}`} role="alertdialog" aria-modal="true" aria-labelledby="dialog-msg"
        onSubmit={e => { e.preventDefault(); submit() }}>
        <p id="dialog-msg">{d.message}</p>
        {d.input !== undefined && <input ref={field} value={text} onChange={e => setText(e.target.value)} maxLength={40} aria-labelledby="dialog-msg" />}
        <div className="row end">
          <button type="button" className="ghost" onClick={() => d.resolve(null)}>Cancel</button>
          <button ref={ok} type="submit" className="primary" disabled={d.input !== undefined && !text.trim()}>{d.confirmLabel}</button>
        </div>
      </form>
    </div>
  )
}

export function DialogHost() {
  const d = useSyncExternalStore(subscribeDialog, currentDialog)
  return d ? <DialogBox d={d} key={d.message + d.input} /> : null
}
