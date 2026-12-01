// Pixel dropdown replacing native <select>. The menu is portalled to <body> with fixed positioning,
// so clip-path'd cards and scrolling panels can't cut it off. Keyboard: arrows/Home/End/Enter/Escape.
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
}

export function Select<T extends string>({ value, options, onChange, placeholder = 'Choose…', label, disabled, inline }: Props<T>) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLUListElement>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [pos, setPos] = useState<{ left: number; top: number; width: number; up: boolean } | null>(null)
  const selected = options.find(o => o.value === value)

  const enabled = (i: number) => i >= 0 && i < options.length && !options[i].disabled
  const step = (from: number, dir: 1 | -1) => {
    for (let i = from + dir; i >= 0 && i < options.length; i += dir) if (enabled(i)) return i
    return from
  }
  const openMenu = () => {
    if (disabled) return
    const i = options.findIndex(o => o.value === value)
    setActive(enabled(i) ? i : step(-1, 1))
    setOpen(true)
  }
  const choose = (i: number) => {
    if (!enabled(i)) return
    onChange(options[i].value)
    setOpen(false)
    trigger.current?.focus()
  }

  // place the menu under (or above) the trigger
  useLayoutEffect(() => {
    if (!open || !trigger.current) return
    const r = trigger.current.getBoundingClientRect()
    const wanted = Math.min(300, options.length * 40 + 12)
    const up = window.innerHeight - r.bottom < wanted + 8 && r.top > window.innerHeight - r.bottom
    setPos({ left: Math.min(r.left, window.innerWidth - Math.max(r.width, 200) - 8), top: up ? r.top - 4 : r.bottom + 4, width: r.width, up })
  }, [open, options.length])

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
    if (open && active >= 0) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active, id])

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openMenu() }
      return
    }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => step(a, 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => step(a, -1)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(step(-1, 1)) }
    else if (e.key === 'End') { e.preventDefault(); setActive(step(options.length, -1)) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active) }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false) }
    else if (e.key === 'Tab') setOpen(false)
  }

  return (
    <>
      <button
        ref={trigger} type="button" className={`select-trigger ${inline ? 'inline' : ''} ${open ? 'open' : ''}`}
        role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`} aria-label={label}
        aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined}
        disabled={disabled} onClick={() => (open ? setOpen(false) : openMenu())} onKeyDown={onKey}
      >
        <span className={selected ? 'select-value' : 'select-value placeholder'}>{selected ? selected.label : placeholder}</span>
        <Icon name="down" size={12} />
      </button>
      {open && pos && createPortal(
        <ul
          ref={menu} id={`${id}-list`} role="listbox" aria-label={label} className={`select-menu ${pos.up ? 'up' : ''}`}
          style={{ left: pos.left, minWidth: pos.width, ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }) }}
        >
          {options.map((o, i) => (
            <li
              key={o.value} id={`${id}-${i}`} role="option" aria-selected={o.value === value} aria-disabled={o.disabled || undefined}
              className={`${i === active ? 'active' : ''} ${o.disabled ? 'disabled' : ''}`}
              onMouseEnter={() => enabled(i) && setActive(i)} onMouseDown={e => e.preventDefault()} onClick={() => choose(i)}
            >
              <span className="select-check">{o.value === value && <Icon name="check" size={12} />}</span>
              <span className="select-label">{o.label}{o.hint && <small>{o.hint}</small>}</span>
            </li>
          ))}
        </ul>,
        document.body,
      )}
    </>
  )
}
