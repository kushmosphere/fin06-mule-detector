import { BANKS } from '@/lib/fin06/mock-data'
import type { BankId } from '@/lib/fin06/types'

interface Metrics {
  tp: number
  fp: number
  fn: number
  flagged: number
  mules: number
  precision: number | null
  recall: number | null
}

const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`)

function Stat({ label, value, note, tone }: { label: string; value: string; note: string; tone?: 'alert' }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 px-4 py-2.5">
      <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className={`font-mono text-xl font-medium leading-tight ${tone === 'alert' ? 'text-risk-high' : 'text-foreground'}`}>
        {value}
      </span>
      <span className="truncate text-xs text-muted-foreground">{note}</span>
    </div>
  )
}

export function MetricsStrip({
  metrics,
  threshold,
  onThreshold,
  bank,
  onBank,
}: {
  metrics: Metrics
  threshold: number
  onThreshold: (v: number) => void
  bank: BankId | 'ALL'
  onBank: (b: BankId | 'ALL') => void
}) {
  return (
    <section
      aria-label="Detection metrics"
      className="grid grid-cols-3 divide-x divide-border border-b border-border bg-surface md:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.6fr)_minmax(0,1.3fr)] [&>*:nth-child(n+4)]:border-t [&>*:nth-child(n+4)]:border-border md:[&>*:nth-child(n+4)]:border-t-0 [&>*:nth-child(4)]:col-span-2 md:[&>*:nth-child(4)]:col-span-1"
    >
      <Stat label="Precision" value={pct(metrics.precision)} note={`${metrics.tp} of ${metrics.flagged} flagged are mules`} />
      <Stat label="Recall" value={pct(metrics.recall)} note={`${metrics.tp} of ${metrics.mules} mules caught`} />
      <Stat
        label="False positives"
        value={String(metrics.fp)}
        note={metrics.fn > 0 ? `${metrics.fn} mule${metrics.fn === 1 ? '' : 's'} missed` : 'No mules missed'}
        tone={metrics.fp > 0 ? 'alert' : undefined}
      />

      <div className="flex min-w-0 flex-col gap-1.5 px-4 py-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="risk-threshold" className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Risk threshold
          </label>
          <span className="font-mono text-xl font-medium leading-tight text-primary">{threshold.toFixed(2)}</span>
        </div>
        <input
          id="risk-threshold"
          type="range"
          min={0.1}
          max={0.95}
          step={0.01}
          value={threshold}
          onChange={(e) => onThreshold(Number(e.target.value))}
          className="risk-slider h-2 w-full cursor-pointer"
          aria-valuetext={`Flag accounts with risk score ${threshold.toFixed(2)} or higher`}
        />
        <div className="hidden justify-between font-mono text-[10px] text-muted-foreground md:flex" aria-hidden="true">
          <span>0.10 recall</span>
          <span>precision 0.95</span>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-1.5 px-4 py-2.5">
        <label htmlFor="bank-scope" className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Bank scope
        </label>
        <select
          id="bank-scope"
          value={bank}
          onChange={(e) => onBank(e.target.value as BankId | 'ALL')}
          className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="ALL">All banks (consortium)</option>
          {(Object.keys(BANKS) as BankId[]).map((id) => (
            <option key={id} value={id}>
              {id} — {BANKS[id]}
            </option>
          ))}
        </select>
        <span className="hidden truncate text-xs text-muted-foreground md:block">Metrics follow the selected scope</span>
      </div>
    </section>
  )
}
