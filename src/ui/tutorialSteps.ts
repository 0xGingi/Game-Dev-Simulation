// Tutorial content and helpers (kept out of Tutorial.tsx so it stays Fast Refresh friendly).
import type { State } from '../sim/types'

export interface Step {
  title: string
  body: string
  tab?: string // tab the step is about (gets a pulsing highlight)
  done?: (s: State, ui: { speed: number; tab: string }) => boolean // auto-advance; manual "Next" when absent
  optional?: boolean // auto-advances, but also offers "Next" so the player is never stuck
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
    body: 'Making games earns research points (RP) — your first game should cover a new topic, which costs 8 RP. Spend them in the Research tab on topics, genres and bigger games, and in the Engines tab on better engine tech. Staff assigned to Research earn RP much faster.',
    done: s => s.research.length > 0,
    optional: true,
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

/** Tab the current tutorial step points at, for highlighting. */
export const tutorialTab = (s: State) => (s.tutorial >= 0 ? STEPS[s.tutorial]?.tab : undefined)
