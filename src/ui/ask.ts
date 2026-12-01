// In-game replacement for window.confirm / window.prompt. <DialogHost /> in App renders the open request.
export interface DialogRequest {
  message: string
  confirmLabel: string
  danger: boolean
  input?: string // present = text prompt with this default value
  resolve: (value: string | null) => void
}

let current: DialogRequest | null = null
const listeners = new Set<() => void>()
const set = (d: DialogRequest | null) => { current = d; listeners.forEach(l => l()) }

export const subscribeDialog = (l: () => void) => (listeners.add(l), () => { listeners.delete(l) })
export const currentDialog = () => current

function open(req: Omit<DialogRequest, 'resolve'>) {
  current?.resolve(null) // ponytail: one dialog at a time; a new one cancels the old
  return new Promise<string | null>(resolve => set({ ...req, resolve: v => { set(null); resolve(v) } }))
}

/** Ask for confirmation, then run onYes. Destructive wording ("delete", "fire"…) gets a red button. */
export function ask(message: string, onYes: () => unknown, opts: { confirmLabel?: string; danger?: boolean } = {}) {
  const danger = opts.danger ?? /\b(delete|fire|shut|sunset|scrap|abandon|cancel|discontinue|remove|unlink|overwrite|replaced|lost|start over|cannot be undone)\b/i.test(message)
  void open({ message, confirmLabel: opts.confirmLabel ?? 'Confirm', danger }).then(v => { if (v !== null) onYes() })
}

/** Ask for a line of text; resolves null if cancelled. */
export const askText = (message: string, value = '', confirmLabel = 'OK') => open({ message, confirmLabel, danger: false, input: value })
