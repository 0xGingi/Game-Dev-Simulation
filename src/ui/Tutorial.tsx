import { useEffect } from 'react'
import type { State } from '../sim/types'
import { act } from '../store'

interface Step {
  title: string
  body: string
  tab?: string // tab the step is about (gets a pulsing highlight)
  done?: (s: State, ui: { speed: number; tab: string }) => boolean // auto-advance; manual "Next" when absent
}

export const STEPS: Step[] = [
  { title: 'Welcome, founder!', body: 'You have a garage, $50K and a dream. This short guide walks you through your first game. You can skip it any time.' },
  {
    title: 'Plan your first game', tab: 'Project',
    body: 'In the Project tab, pick a topic and genre that belong together — Fantasy + Adventure, Pirates + Action, Detective + Puzzle — keep PC as the platform, and press Start development.',
    done: s => s.projects.length > 0 || s.games.length > 0,
  },
  { title: 'Start the clock', body: 'Press the Play button in the top bar (or Space). Time only moves while the game is running; 1, 2 and 3 change the speed.', done: (_s, ui) => ui.speed > 0 },
  {
    title: 'Focus matters', tab: 'Project',
    body: 'Every genre wants a different mix of Gameplay, Story, World, Graphics, Audio and Tech. Adventure loves story; Puzzle is all gameplay. You can move the focus sliders while developing.',
  },
  {
    title: 'Polish, then release', tab: 'Project',
    body: 'When content is complete the game pauses itself. Polishing removes bugs, which drag reviews down. Hit Release when you are happy.',
    done: s => s.games.length > 0,
  },
  {
    title: 'Games sell forever', tab: 'Catalog',
    body: 'Sales spike at launch and settle onto a long tail — better games keep a higher floor. In the Catalog you can patch, run sales, port, plan DLC and make sequels.',
  },
  {
    title: 'Research new things', tab: 'Research',
    body: 'Development earns research points. Spend them in the Research tab on new genres, topics, bigger games and better engines.',
    done: s => s.research.length > 0,
  },
  {
    title: 'Grow the team', tab: 'Company',
    body: 'The garage has one desk. Move to a Small Office in the Company tab, then hire applicants in the Staff tab. Pay fairly and watch their energy.',
    done: s => s.employees.length > 1,
  },
  {
    title: 'Safe money', tab: 'Project',
    body: 'Short on cash? Contract offers at the bottom of the Project tab pay a guaranteed fee if your team delivers before the deadline.',
  },
  {
    title: "You've got this", body: 'Rivals, MMOs, esports and even your own console unlock as the years go by. The Help tab explains every system. Good luck!',
  },
]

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
        {!step.done && <button className="primary" onClick={next}>{last ? 'Finish' : 'Next'}</button>}
      </div>
    </aside>
  )
}

/** Tab the current tutorial step points at, for highlighting. */
export const tutorialTab = (s: State) => (s.tutorial >= 0 ? STEPS[s.tutorial]?.tab : undefined)
