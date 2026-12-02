// First-run onboarding: three short slides, then "Add your car".

import { useState } from 'react'
import { Button } from '../components/ui'

const SLIDES = [
  { icon: '🏁', title: 'Your dry setup, saved once', text: 'Add your car and the setup you normally run in the dry: tire pressures, and any camber, sway bar, shock or wing settings you can adjust.' },
  { icon: '🌦', title: 'Today’s weather, at your track', text: 'Pick the track and session time. The app reads the hourly forecast and suggests Dry, Damp or Heavy rain. You can always override it.' },
  { icon: '🔧', title: 'What to change, and why', text: 'You get a short checklist built from published setup guides, with the reason and the source for every change. Works offline at the track.' },
]

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0)
  const last = i === SLIDES.length - 1
  const s = SLIDES[i]

  return (
    <section className="screen-enter flex min-h-dvh flex-col px-6 pb-10 pt-16" aria-roledescription="carousel" aria-label="Welcome to SetupConfig">
      <p className="text-sm font-bold tracking-[0.2em] text-accent">SETUPCONFIG</p>
      <div key={i} className="screen-enter mt-auto mb-auto" aria-live="polite">
        <div className="mb-6 text-6xl" aria-hidden>{s.icon}</div>
        <h1 className="mb-3 text-3xl font-bold leading-tight">{s.title}</h1>
        <p className="text-lg leading-relaxed text-muted">{s.text}</p>
      </div>

      <div className="mb-6 flex justify-center gap-2" aria-label={`Slide ${i + 1} of ${SLIDES.length}`}>
        {SLIDES.map((_, n) => (
          <span key={n} className={`h-2 rounded-full transition-all ${n === i ? 'w-8 bg-accent' : 'w-2 bg-line'}`} />
        ))}
      </div>
      <div className="flex gap-3">
        {i > 0 ? <Button kind="secondary" onClick={() => setI(i - 1)}>Back</Button> : <Button kind="ghost" onClick={onDone}>Skip</Button>}
        <Button className="flex-1" onClick={() => (last ? onDone() : setI(i + 1))}>{last ? 'Add your car' : 'Next'}</Button>
      </div>
    </section>
  )
}
