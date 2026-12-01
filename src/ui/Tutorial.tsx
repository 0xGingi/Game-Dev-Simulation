import { useEffect } from 'react'
import type { State } from '../sim/types'
import { act } from '../store'
import { STEPS } from './tutorialSteps'

export function Coach({ s, speed, tab, setTab }: { s: State; speed: number; tab: string; setTab: (t: string) => void }) {
  const step = s.tutorial >= 0 ? STEPS[s.tutorial] : undefined
  const done = step?.done?.(s, { speed, tab })
  useEffect(() => {
    if (done) act(st => { st.tutorial = st.tutorial + 1 >= STEPS.length ? -1 : st.tutorial + 1 })
  }, [done])
  if (!step) return null
  const last = s.tutorial === STEPS.length - 1
  const next = () => act(st => { st.tutorial = last ? -1 : st.tutorial + 1 })
  return (
    <aside className="coach" aria-live="polite">
      <div className="row between">
        <small className="muted">Tutorial {s.tutorial + 1}/{STEPS.length}</small>
        <button className="ghost small" onClick={() => act(st => { st.tutorial = -1 })}>Skip tutorial</button>
      </div>
      <b>{step.title}</b>
      <p>{step.body}</p>
      <div className="row end">
        {step.tab && tab !== step.tab && <button className="ghost" onClick={() => setTab(step.tab!)}>Go to {step.tab}</button>}
        {(!step.done || step.optional) && <button className={step.done ? '' : 'primary'} onClick={next}>{last ? 'Finish' : step.done ? 'Skip for now' : 'Next'}</button>}
      </div>
    </aside>
  )
}
