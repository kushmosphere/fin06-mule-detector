import { Network } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { PresetId } from '@/lib/fin06/types'

const PRESETS: { id: PresetId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'merchant-hub', label: 'Merchant Hub Trap' },
  { id: 'high-recall', label: 'High-Recall Mode' },
]

export function TopBar({
  activePreset,
  onPreset,
}: {
  activePreset: PresetId | null
  onPreset: (id: PresetId) => void
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Network className="size-4" aria-hidden="true" />
        </div>
        <div className="flex min-w-0 flex-col">
          <h1 className="truncate text-sm font-semibold leading-tight">
            <span className="font-mono text-primary">FIN06</span> Mule Network Investigator
          </h1>
          <p className="truncate text-xs leading-tight text-muted-foreground">Cross-bank transfer graph</p>
        </div>
        <span
          className="shrink-0 rounded border border-primary/60 bg-primary/10 px-2 py-0.5 font-mono text-[11px] font-medium tracking-widest text-primary"
          role="status"
        >
          SIMULATION DATA
        </span>
      </div>

      <nav aria-label="Scenario presets" className="flex items-center gap-1 rounded-lg border border-border bg-background p-1">
        {PRESETS.map((p) => {
          const active = activePreset === p.id
          return (
            <Button
              key={p.id}
              size="sm"
              variant={active ? 'default' : 'ghost'}
              aria-pressed={active}
              onClick={() => onPreset(p.id)}
              className={active ? '' : 'text-muted-foreground'}
            >
              {p.label}
            </Button>
          )
        })}
      </nav>
    </header>
  )
}
