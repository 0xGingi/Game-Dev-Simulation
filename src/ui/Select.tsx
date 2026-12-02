// Pixel dropdown replacing native <select>. The menu is portalled to <body> with fixed positioning,
// so clip-path'd cards and scrolling panels can't cut it off. Keyboard: arrows/Home/End/Enter/Escape.
// Long lists get a search box; typing a letter on the closed trigger opens it pre-filled.
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './icons'

export interface Option<T extends string = string> {
  value: T
  label: ReactNode
  hint?: ReactNode
  disabled?: boolean
}

interface Props<T extends string> {
  value: T | ''
  options: Option<T>[]
  onChange: (value: T) => void
  placeholder?: string
  label?: string // accessible name when there is no visible <label>
  disabled?: boolean
  inline?: boolean // size to content instead of filling the row
  searchable?: boolean // defaults to on for lists longer than 10
}

const text = (n: ReactNode): string => (typeof n === 'string' || typeof n === 'number' ? String(n) : '')
const matches = (o: Option, q: string) => !q || `${text(o.label)} ${o.value}`.toLowerCase().includes(q.toLowerCase())

export function Select<T extends string>({ value, options, onChange, placeholder = 'Choose…', label, disabled, inline, searchable = options.length > 10 }: Props<T>) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(-1)
  const [pos, setPos] = useState<{ left: number; top: number; width: number; up: boolean } | null>(null)
  const selected = options.find(o => o.value === value)
  const shown = searchable ? options.filter(o => matches(o, query)) : options

  const enabled = (i: number, list = shown) => i >= 0 && i < list.length && !list[i].disabled
  const step = (from: number, dir: 1 | -1, list = shown) => {
    for (let i = from + dir; i >= 0 && i < list.length; i += dir) if (enabled(i, list)) return i
    return from
  }
  const openMenu = (q = '') => {
    if (disabled) return
    const list = searchable ? options.filter(o => matches(o, q)) : options
    const i = list.findIndex(o => o.value === value)
    setQuery(q)
    setActive(enabled(i, list) ? i : step(-1, 1, list))
    setOpen(true)
  }
  const close = (refocus = false) => {
    setOpen(false)
    if (refocus) trigger.current?.focus()
  }
  const choose = (i: number) => {
    if (!enabled(i)) return
    onChange(shown[i].value)
    close(true)
  }
  const filter = (q: string) => {
    setQuery(q)
    const list = options.filter(o => matches(o, q))
    setActive(step(-1, 1, list))
  }

  // place the menu under (or above) the trigger
  useLayoutEffect(() => {
    if (!open || !trigger.current) return
    const r = trigger.current.getBoundingClientRect()
    const wanted = Math.min(300, options.length * 40 + 12) + (searchable ? 44 : 0)
    const up = window.innerHeight - r.bottom < wanted + 8 && r.top > window.innerHeight - r.bottom
    setPos({ left: Math.min(r.left, window.innerWidth - Math.max(r.width, 200) - 8), top: up ? r.top - 4 : r.bottom + 4, width: r.width, up })
  }, [open, options.length, searchable])

  useEffect(() => { if (open && searchable && pos) search.current?.focus() }, [open, searchable, pos])

  // close on outside press, scroll elsewhere, or resize
  useEffect(() => {
    if (!open) return
    const outside = (e: Event) => {
      const t = e.target as Node
      if (!trigger.current?.contains(t) && !menu.current?.contains(t)) setOpen(false)
    }
    const scroll = (e: Event) => { if (!menu.current?.contains(e.target as Node)) setOpen(false) }
    const close = () => setOpen(false)
    document.addEventListener('pointerdown', outside)
    window.addEventListener('scroll', scroll, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', outside)
      window.removeEventListener('scroll', scroll, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  useEffect(() => {
    if (open && active >= 0) document.getElementById(`${id}-${active}`)?.scrollIntoView?.({ block: 'nearest' })
  }, [open, active, id])

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openMenu() }
      else if (searchable && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); openMenu(e.key) }
      return
    }
    const typing = e.target === search.current // Home/End/Space edit the search text
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => step(a, 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => step(a, -1)) }
    else if (e.key === 'Home' && !typing) { e.preventDefault(); setActive(step(-1, 1)) }
    else if (e.key === 'End' && !typing) { e.preventDefault(); setActive(step(shown.length, -1)) }
    else if (e.key === 'Enter' || (e.key === ' ' && !typing)) { e.preventDefault(); choose(active) }
    else if (e.key === 'Escape') { e.preventDefault(); close(true) }
    else if (e.key === 'Tab') close()
  }

  return (
    <>
      <button
        ref={trigger} type="button" className={`select-trigger ${inline ? 'inline' : ''} ${open ? 'open' : ''}`}
        role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`} aria-label={label}
        aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
        disabled={disabled} onClick={() => (open ? close() : openMenu())} onKeyDown={onKey}
      >
        <span className={selected ? 'select-value' : 'select-value placeholder'}>{selected ? selected.label : placeholder}</span>
        <Icon name="down" size={12} />
      </button>
      {open && pos && createPortal(
        <div
          ref={menu} className={`select-menu ${pos.up ? 'up' : ''}`}
          style={{ left: pos.left, minWidth: pos.width, ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }) }}
        >
          {searchable && (
            <input
              ref={search} className="select-search" value={query} placeholder="Search…" onChange={e => filter(e.target.value)} onKeyDown={onKey}
              role="combobox" aria-label={`Search ${label ?? 'options'}`} aria-controls={`${id}-list`} aria-expanded aria-autocomplete="list"
              aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
            />
          )}
          <ul id={`${id}-list`} role="listbox" aria-label={label}>
          {!shown.length && <li className="select-empty" role="presentation">No matches</li>}
          {shown.map((o, i) => (
            <li
              key={o.value} id={`${id}-${i}`} role="option" aria-selected={o.value === value} aria-disabled={o.disabled || undefined}
              className={`${i === active ? 'active' : ''} ${o.disabled ? 'disabled' : ''}`}
              onMouseEnter={() => enabled(i) && setActive(i)} onMouseDown={e => e.preventDefault()} onClick={() => choose(i)}
            >
              <span className="select-check">{o.value === value && <Icon name="check" size={12} />}</span>
              <span className="select-label">{o.label}{o.hint && <small>{o.hint}</small>}</span>
            </li>
          ))}
          </ul>
        </div>,
        document.body,
      )}
    </>
  )
}
