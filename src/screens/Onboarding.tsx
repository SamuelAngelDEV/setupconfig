// First-run onboarding: three short slides, then "Add your car".

import { useState } from 'react'
import { Button } from '../components/ui'
import { ParticleField } from '../components/ParticleField'
import { Magnetic } from '../components/interactions'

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
    <section className="screen-enter relative flex min-h-dvh flex-col overflow-hidden px-6 pb-10 pt-16" aria-roledescription="carousel" aria-label="Welcome to SetupConfig">
      {/* Prominent interactive field behind the hero. */}
      <div className="pointer-events-none absolute inset-0 z-0" aria-hidden>
        <ParticleField density={60} accent="#ff5a1f" color="#39414f" />
        <div className="absolute inset-0 bg-gradient-to-b from-bg/10 via-bg/40 to-bg" />
      </div>
      <p className="relative text-sm font-bold tracking-[0.2em] text-accent">SETUPCONFIG</p>
      <div key={i} className="screen-enter relative z-10 mt-auto mb-auto" aria-live="polite">
        <div className="mb-6 text-6xl" aria-hidden>{s.icon}</div>
        <h1 className="mb-3 text-3xl font-bold leading-tight">{s.title}</h1>
        <p className="text-lg leading-relaxed text-muted">{s.text}</p>
      </div>

      <div className="relative z-10 mb-6 flex justify-center gap-2" aria-label={`Slide ${i + 1} of ${SLIDES.length}`}>
        {SLIDES.map((_, n) => (
          <span key={n} className={`h-2 rounded-full transition-all ${n === i ? 'w-8 bg-accent' : 'w-2 bg-line'}`} />
        ))}
      </div>
      <div className="relative z-10 flex gap-3">
        {i > 0 ? <Button kind="secondary" onClick={() => setI(i - 1)}>Back</Button> : <Button kind="ghost" onClick={onDone}>Skip</Button>}
        <Button className="flex-1" onClick={() => (last ? onDone() : setI(i + 1))}><Magnetic strength={0.4}>{last ? 'Add your car' : 'Next'}</Magnetic></Button>
      </div>
    </section>
  )
}
