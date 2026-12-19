'use client'

import { useMemo, useState } from 'react'
import { computeLayout, computeMetrics, GRAPH_H, GRAPH_W } from '@/lib/fin06/analytics'
import { buildMockData } from '@/lib/fin06/mock-data'
import type { Account, BankId, PresetId, Transfer } from '@/lib/fin06/types'
import { AccountDrawer } from './account-drawer'
import { MetricsStrip } from './metrics-strip'
import { DEFAULT_VIEW, NetworkGraph, type ViewState } from './network-graph'
import { TopBar } from './top-bar'

const PRESET_NOTES: Record<PresetId, string> = {
  overview: 'Consortium view of simulated transfers across four banks. Two mule rings funnel victim funds toward a collector account.',
  'merchant-hub':
    'M-500 is a legitimate grocer. High fan-in from card customers trips RC07 and RC03, producing a false positive at the default threshold.',
  'high-recall': 'Threshold lowered to 0.30: every simulated mule is caught, at the cost of extra false positives to review.',
}

export function InvestigatorDashboard({
  accounts: accountsProp,
  transfers: transfersProp,
}: {
  accounts?: Account[]
  transfers?: Transfer[]
}) {
  const { accounts, transfers } = useMemo(() => {
    if (accountsProp?.length) return { accounts: accountsProp, transfers: transfersProp ?? [] }
    return buildMockData()
  }, [accountsProp, transfersProp])

  const positions = useMemo(() => computeLayout(accounts, transfers), [accounts, transfers])
  const accountsById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])

  const [threshold, setThreshold] = useState(0.6)
  const [bank, setBank] = useState<BankId | 'ALL'>('ALL')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [view, setView] = useState<ViewState>(DEFAULT_VIEW)
  const [preset, setPreset] = useState<PresetId | null>('overview')

  const scoped = useMemo(() => (bank === 'ALL' ? accounts : accounts.filter((a) => a.bank === bank)), [accounts, bank])
  const metrics = useMemo(() => computeMetrics(scoped, threshold), [scoped, threshold])

  const focusOn = (id: string, k = 1.9) => {
    const p = positions[id]
    if (!p) return
    setView({ k, x: GRAPH_W / 2 - p.x * k, y: GRAPH_H / 2 - p.y * k })
  }

  const applyPreset = (id: PresetId) => {
    setPreset(id)
    setBank('ALL')
    if (id === 'overview') {
      setThreshold(0.6)
      setSelectedId(null)
      setView(DEFAULT_VIEW)
    } else if (id === 'merchant-hub') {
      setThreshold(0.6)
      const hub = accountsById.has('M-500')
        ? 'M-500'
        : accounts.find((a) => a.type === 'merchant')?.id ?? null
      setSelectedId(hub)
      if (hub) focusOn(hub)
    } else {
      setThreshold(0.3)
      setSelectedId(null)
      setView(DEFAULT_VIEW)
    }
  }

  const selectAccount = (id: string | null) => {
    setSelectedId(id)
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <TopBar activePreset={preset} onPreset={applyPreset} />
      <MetricsStrip
        metrics={metrics}
        threshold={threshold}
        onThreshold={(v) => {
          setThreshold(v)
          setPreset(null)
        }}
        bank={bank}
        onBank={(b) => {
          setBank(b)
          setPreset(null)
        }}
      />
      <main className="relative flex min-h-0 flex-1">
        <h2 className="sr-only">Transfer network</h2>
        <NetworkGraph
          accounts={accounts}
          transfers={transfers}
          positions={positions}
          threshold={threshold}
          bank={bank}
          selectedId={selectedId}
          onSelect={selectAccount}
          view={view}
          onView={setView}
          note={preset ? PRESET_NOTES[preset] : undefined}
        />
        <AccountDrawer
          account={selectedId ? accountsById.get(selectedId) ?? null : null}
          accountsById={accountsById}
          transfers={transfers}
          threshold={threshold}
          onSelect={(id) => {
            setSelectedId(id)
            focusOn(id, Math.max(view.k, 1.4))
          }}
          onClose={() => setSelectedId(null)}
        />
      </main>
    </div>
  )
}
