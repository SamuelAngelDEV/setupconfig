// Small shared UI pieces. Tap targets are at least 48px tall.

import { useId, type ReactNode } from 'react'
import type { CardStatus } from '../types'

export function Screen({ title, subtitle, action, children }: { title: string; subtitle?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="screen-enter px-4 pb-28 pt-5">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {subtitle && <div className="mt-0.5 text-sm text-muted">{subtitle}</div>}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-line bg-surface p-4 ${className}`}>{children}</div>
}

type BtnKind = 'primary' | 'secondary' | 'ghost' | 'danger'
const btnStyles: Record<BtnKind, string> = {
  primary: 'bg-accent text-accent-ink font-semibold hover:brightness-110',
  secondary: 'bg-surface-2 text-ink border border-line hover:border-muted',
  ghost: 'text-muted hover:text-ink',
  danger: 'bg-danger/15 text-danger border border-danger/40 hover:bg-danger/25',
}
export function Button({ kind = 'primary', className = '', ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: BtnKind }) {
  return (
    <button
      type="button"
      {...p}
      className={`press min-h-12 rounded-xl px-4 text-base transition disabled:cursor-not-allowed disabled:opacity-40 ${btnStyles[kind]} ${className}`}
    />
  )
}

/** Status pill: color AND text, so color is never the only signal. */
const pillStyles: Record<CardStatus, string> = {
  CHANGE: 'bg-accent text-accent-ink',
  KEEP: 'bg-surface-2 text-muted border border-line',
  CHECK: 'bg-check text-black',
  INFO: 'bg-wet/20 text-wet border border-wet/50',
}
export function StatusPill({ status }: { status: CardStatus }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold tracking-wider ${pillStyles[status]}`}>{status}</span>
}

/** Labelled text/number input with an inline error. */
export function Field({
  label, value, onChange, error, hint, suffix, inputMode = 'decimal', type = 'text', placeholder, id,
}: {
  label: string; value: string; onChange: (v: string) => void; error?: string | null; hint?: ReactNode
  suffix?: string; inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode']; type?: string; placeholder?: string; id?: string
}) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <div className="mb-3">
      <label htmlFor={fid} className="mb-1 block text-sm font-medium text-muted">{label}</label>
      <div className={`flex min-h-12 items-center rounded-xl border bg-surface-2 px-3 focus-within:border-accent ${error ? 'border-danger' : 'border-line'}`}>
        <input
          id={fid}
          type={type}
          inputMode={inputMode}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? `${fid}-err` : hint ? `${fid}-hint` : undefined}
          className="num w-full bg-transparent py-2.5 text-lg text-ink outline-none placeholder:text-muted/50"
        />
        {suffix && <span className="ml-2 text-sm text-muted">{suffix}</span>}
      </div>
      {error ? (
        <p id={`${fid}-err`} role="alert" className="mt-1 text-sm text-danger">{error}</p>
      ) : hint ? (
        <p id={`${fid}-hint`} className="mt-1 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="mb-3 flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-surface-2 px-3">
      <span>
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full bg-line transition peer-checked:bg-accent peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-accent after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-ink after:transition peer-checked:after:translate-x-5" />
    </label>
  )
}

/** Segmented control (radio group). */
export function Segmented<T extends string>({
  label, options, value, onChange, tone,
}: {
  label: string; options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void
  tone?: (v: T) => 'accent' | 'wet'
}) {
  const name = useId()
  return (
    <fieldset className="mb-3">
      <legend className="mb-1 text-sm font-medium text-muted">{label}</legend>
      <div className="flex gap-1 rounded-xl border border-line bg-surface-2 p-1">
        {options.map((o) => {
          const on = value === o.value
          const t = tone?.(o.value) ?? 'accent'
          return (
            <label key={o.value} className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg px-2 text-center text-sm font-semibold transition has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${on ? (t === 'wet' ? 'bg-wet text-black' : 'bg-accent text-accent-ink') : 'text-muted hover:text-ink'}`}>
              <input type="radio" name={name} className="sr-only" checked={on} onChange={() => onChange(o.value)} />
              {o.label}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

export function Select({ label, value, onChange, options, disabled }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; disabled?: boolean }) {
  const id = useId()
  return (
    <div className="mb-3">
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-muted">{label}</label>
      <select
        id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}
        className="min-h-12 w-full rounded-xl border border-line bg-surface-2 px-3 text-base text-ink focus:border-accent disabled:opacity-40"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <Panel className="py-8 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-xs text-sm text-muted">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </Panel>
  )
}
