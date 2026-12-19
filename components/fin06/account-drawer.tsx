import { ArrowDownLeft, ArrowUpRight, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { currency, formatTimestamp, riskBand, verdictFor } from '@/lib/fin06/analytics'
import { BANKS, REASON_CODES } from '@/lib/fin06/mock-data'
import type { Account, Transfer, Verdict } from '@/lib/fin06/types'

const VERDICT: Record<Verdict, { label: string; className: string }> = {
  TP: { label: 'True positive', className: 'border-risk-high/50 bg-risk-high/15 text-risk-high' },
  FP: { label: 'False positive', className: 'border-primary/50 bg-primary/15 text-primary' },
  FN: { label: 'Missed mule', className: 'border-risk-high/50 bg-risk-high/15 text-risk-high' },
  TN: { label: 'Not flagged', className: 'border-border bg-muted text-muted-foreground' },
}

const BAND_TEXT = { high: 'text-risk-high', med: 'text-risk-med', low: 'text-risk-low' } as const
const BAND_BG = { high: 'bg-risk-high', med: 'bg-risk-med', low: 'bg-risk-low' } as const

export function AccountDrawer({
  account,
  accountsById,
  transfers,
  threshold,
  onSelect,
  onClose,
}: {
  account: Account | null
  accountsById: Map<string, Account>
  transfers: Transfer[]
  threshold: number
  onSelect: (id: string) => void
  onClose: () => void
}) {
  if (!account) {
    return (
      <aside
        aria-label="Account details"
        className="hidden w-80 shrink-0 flex-col items-center justify-center gap-2 border-l border-border bg-surface p-6 text-center lg:flex"
      >
        <p className="text-sm font-medium">No account selected</p>
        <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
          Select a node in the graph to review its risk score, transfers, and the reason codes behind the alert.
        </p>
      </aside>
    )
  }

  const band = riskBand(account.riskScore)
  const verdict = verdictFor(account, threshold)
  const related = transfers.filter((t) => t.from === account.id || t.to === account.id)
  const inflow = related.filter((t) => t.to === account.id).reduce((s, t) => s + t.amount, 0)
  const outflow = related.filter((t) => t.from === account.id).reduce((s, t) => s + t.amount, 0)

  return (
    <aside
      aria-label={`Details for account ${account.id}`}
      className="absolute inset-y-0 right-0 z-10 flex w-full max-w-80 shrink-0 flex-col border-l border-border bg-surface shadow-2xl lg:static lg:shadow-none"
    >
      <div className="flex items-start justify-between gap-2 border-b border-border px-4 py-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="font-mono text-xs text-muted-foreground">
            {account.bank} · {account.type}
          </span>
          <h2 className="truncate text-base font-semibold leading-tight">{account.id}</h2>
          <p className="truncate text-sm text-muted-foreground">{account.holder}</p>
        </div>
        <Button size="icon-sm" variant="ghost" aria-label="Close details" onClick={onClose}>
          <X />
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
        <section className="flex flex-col gap-2" aria-label="Risk assessment">
          <div className="flex items-end justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Risk score</span>
            <span className={`font-mono text-2xl font-medium leading-none ${BAND_TEXT[band]}`}>
              {account.riskScore.toFixed(2)}
            </span>
          </div>
          <div className="relative h-1.5 w-full rounded-full bg-muted" aria-hidden="true">
            <div className={`h-full rounded-full ${BAND_BG[band]}`} style={{ width: `${account.riskScore * 100}%` }} />
            <div className="absolute -top-1 h-3.5 w-0.5 bg-foreground" style={{ left: `${threshold * 100}%` }} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded border px-2 py-0.5 text-xs font-medium ${VERDICT[verdict].className}`}>
              {VERDICT[verdict].label}
            </span>
            <span className="text-xs text-muted-foreground">
              Simulated label: {account.isMule ? 'mule' : 'legitimate'}
            </span>
          </div>
        </section>

        <dl className="grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">Institution</dt>
            <dd className="truncate">{BANKS[account.bank]}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">Account age</dt>
            <dd className="font-mono">{account.openedDaysAgo}d</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">Inflow</dt>
            <dd className="font-mono">{currency.format(inflow)}</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">Outflow</dt>
            <dd className="font-mono">{currency.format(outflow)}</dd>
          </div>
        </dl>

        <section className="flex flex-col gap-2" aria-labelledby="reason-codes">
          <h3 id="reason-codes" className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Reason codes
          </h3>
          {account.reasons.length === 0 ? (
            <p className="text-sm text-muted-foreground">No risk indicators triggered.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {account.reasons.map((code) => (
                <li key={code} className="flex gap-3 rounded-md border border-border bg-background px-3 py-2">
                  <span className="font-mono text-xs text-primary">{code}</span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm font-medium leading-tight">{REASON_CODES[code].label}</span>
                    <span className="text-xs leading-relaxed text-muted-foreground">{REASON_CODES[code].detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-2" aria-labelledby="transfers-heading">
          <h3 id="transfers-heading" className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Transfers ({related.length})
          </h3>
          <ul className="flex flex-col divide-y divide-border rounded-md border border-border bg-background">
            {related.map((t) => {
              const outgoing = t.from === account.id
              const counterpartId = outgoing ? t.to : t.from
              const counterpart = accountsById.get(counterpartId)
              const crossBank = counterpart && counterpart.bank !== account.bank
              return (
                <li key={t.id} className="flex items-center gap-2.5 px-3 py-2">
                  {outgoing ? (
                    <ArrowUpRight className="size-4 shrink-0 text-risk-high" aria-label="Outgoing" />
                  ) : (
                    <ArrowDownLeft className="size-4 shrink-0 text-risk-low" aria-label="Incoming" />
                  )}
                  <div className="flex min-w-0 flex-1 flex-col">
                    <button
                      type="button"
                      onClick={() => onSelect(counterpartId)}
                      className="w-fit truncate font-mono text-sm text-foreground underline-offset-2 hover:text-primary hover:underline focus-visible:text-primary focus-visible:outline-none"
                    >
                      {counterpartId}
                      {crossBank && <span className="ml-1.5 text-[10px] text-primary">{counterpart.bank}</span>}
                    </button>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {formatTimestamp(t.timestamp)} · {t.channel}
                    </span>
                  </div>
                  <span className="font-mono text-sm">{currency.format(t.amount)}</span>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </aside>
  )
}
