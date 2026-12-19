'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { Maximize2, Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { GRAPH_H, GRAPH_W, riskBand, type Positioned } from '@/lib/fin06/analytics'
import type { Account, BankId, Transfer } from '@/lib/fin06/types'

export interface ViewState {
  x: number
  y: number
  k: number
}

export const DEFAULT_VIEW: ViewState = { x: 0, y: 0, k: 1 }

const BAND_COLOR = {
  high: 'var(--risk-high)',
  med: 'var(--risk-med)',
  low: 'var(--risk-low)',
} as const

const clampK = (k: number) => Math.min(4, Math.max(0.5, k))
const round = (v: number) => Math.round(v * 100) / 100

export function NetworkGraph({
  accounts,
  transfers,
  positions,
  threshold,
  bank,
  selectedId,
  onSelect,
  view,
  onView,
  note,
}: {
  accounts: Account[]
  transfers: Transfer[]
  positions: Record<string, Positioned>
  threshold: number
  bank: BankId | 'ALL'
  selectedId: string | null
  onSelect: (id: string | null) => void
  view: ViewState
  onView: (v: ViewState) => void
  note?: string
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ px: number; py: number; vx: number; vy: number; moved: boolean } | null>(null)
  const movedRef = useRef(false)
  const [dragging, setDragging] = useState(false)
  const viewRef = useRef(view)
  viewRef.current = view

  const byId = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])

  const edges = useMemo(() => {
    const agg = new Map<string, { from: string; to: string; total: number; count: number }>()
    for (const t of transfers) {
      if (!byId.has(t.from) || !byId.has(t.to)) continue
      const key = `${t.from}>${t.to}`
      const e = agg.get(key) ?? { from: t.from, to: t.to, total: 0, count: 0 }
      e.total += t.amount
      e.count += 1
      agg.set(key, e)
    }
    return [...agg.values()]
  }, [transfers, byId])

  const degree = useMemo(() => {
    const d = new Map<string, number>()
    for (const e of edges) {
      d.set(e.from, (d.get(e.from) ?? 0) + 1)
      d.set(e.to, (d.get(e.to) ?? 0) + 1)
    }
    return d
  }, [edges])

  const neighbors = useMemo(() => {
    if (!selectedId) return null
    const s = new Set<string>([selectedId])
    for (const e of edges) {
      if (e.from === selectedId) s.add(e.to)
      if (e.to === selectedId) s.add(e.from)
    }
    return s
  }, [edges, selectedId])

  const radius = (id: string) => 7 + Math.min(degree.get(id) ?? 0, 12) * 0.9

  const toSvgPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current
    const ctm = svg?.getScreenCTM()
    if (!svg || !ctm) return { x: 0, y: 0, scale: 1 }
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse())
    return { x: p.x, y: p.y, scale: ctm.a }
  }

  const zoomAt = (factor: number, cx = GRAPH_W / 2, cy = GRAPH_H / 2) => {
    const v = viewRef.current
    const k = clampK(v.k * factor)
    const ratio = k / v.k
    onView({ k, x: cx - (cx - v.x) * ratio, y: cy - (cy - v.y) * ratio })
  }

  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const p = toSvgPoint(e.clientX, e.clientY)
      zoomAt(Math.exp(-e.deltaY * 0.0015), p.x, p.y)
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onView])

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    drag.current = { px: e.clientX, py: e.clientY, vx: view.x, vy: view.y, moved: false }
    movedRef.current = false
  }
  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.px
    const dy = e.clientY - d.py
    if (!d.moved && Math.abs(dx) + Math.abs(dy) > 4) {
      d.moved = true
      movedRef.current = true
      setDragging(true)
      svgRef.current?.setPointerCapture(e.pointerId)
    }
    if (d.moved) {
      const scale = svgRef.current?.getScreenCTM()?.a ?? 1
      onView({ ...viewRef.current, x: d.vx + dx / scale, y: d.vy + dy / scale })
    }
  }
  const endDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (drag.current?.moved) svgRef.current?.releasePointerCapture(e.pointerId)
    drag.current = null
    setDragging(false)
  }

  const showLabels = view.k >= 1.4

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${GRAPH_W} ${GRAPH_H}`}
        preserveAspectRatio="xMidYMid meet"
        className={`h-full w-full touch-none select-none ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={() => {
          if (!movedRef.current) onSelect(null)
        }}
        role="group"
        aria-label="Transfer network graph. Drag to pan, scroll to zoom, select a node for details."
      >
        <defs>
          <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--border)" strokeWidth="0.6" opacity="0.5" />
          </pattern>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--muted-foreground)" />
          </marker>
          <marker id="arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--primary)" />
          </marker>
        </defs>

        <g
          style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
            transition: dragging ? 'none' : 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <rect x={-2000} y={-2000} width={5000} height={5000} fill="url(#grid)" />

          {(['NBK', 'HCS', 'MCU', 'CVT'] as BankId[]).map((b, i) => (
            <text
              key={b}
              x={i % 2 === 0 ? 40 : GRAPH_W - 40}
              y={i < 2 ? 30 : GRAPH_H - 18}
              textAnchor={i % 2 === 0 ? 'start' : 'end'}
              className="font-mono"
              fontSize="12"
              letterSpacing="2"
              fill={bank === b ? 'var(--primary)' : 'var(--muted-foreground)'}
              opacity={bank === 'ALL' || bank === b ? 0.9 : 0.35}
            >
              {b}
            </text>
          ))}

          {edges.map((e) => {
            const a = positions[e.from]
            const b = positions[e.to]
            if (!a || !b) return null
            const fromAcc = byId.get(e.from)!
            const toAcc = byId.get(e.to)!
            const dx = b.x - a.x
            const dy = b.y - a.y
            const d = Math.max(Math.sqrt(dx * dx + dy * dy), 1)
            const r2 = radius(e.to) + 3
            const r1 = radius(e.from)
            const crossBank = fromAcc.bank !== toAcc.bank
            const hot = selectedId !== null && (e.from === selectedId || e.to === selectedId)
            const inScope = bank === 'ALL' || fromAcc.bank === bank || toAcc.bank === bank
            const faded = (neighbors && !hot) || !inScope
            return (
              <line
                key={`${e.from}>${e.to}`}
                x1={round(a.x + (dx / d) * r1)}
                y1={round(a.y + (dy / d) * r1)}
                x2={round(b.x - (dx / d) * r2)}
                y2={round(b.y - (dy / d) * r2)}
                stroke={hot ? 'var(--primary)' : 'var(--muted-foreground)'}
                strokeWidth={round(Math.min(0.8 + Math.log10(e.total + 1) * 0.55, 3.4))}
                strokeDasharray={crossBank ? undefined : '3 3'}
                opacity={faded ? 0.08 : hot ? 0.95 : 0.4}
                markerEnd={hot ? 'url(#arrow-hot)' : 'url(#arrow)'}
              />
            )
          })}

          {accounts.map((acc) => {
            const p = positions[acc.id]
            if (!p) return null
            const r = radius(acc.id)
            const band = riskBand(acc.riskScore)
            const flagged = acc.riskScore >= threshold
            const selected = acc.id === selectedId
            const inScope = bank === 'ALL' || acc.bank === bank
            const dim = !inScope || (neighbors !== null && !neighbors.has(acc.id))
            const square = acc.type !== 'personal'
            const label = showLabels || selected || (flagged && view.k >= 1)
            return (
              <g
                key={acc.id}
                transform={`translate(${p.x} ${p.y})`}
                opacity={dim ? 0.22 : 1}
                className="cursor-pointer outline-none [&:focus-visible>.focus-ring]:opacity-100"
                tabIndex={0}
                role="button"
                aria-pressed={selected}
                aria-label={`${acc.id}, ${acc.type} account at ${acc.bank}, risk ${acc.riskScore.toFixed(2)}${flagged ? ', flagged' : ''}`}
                onClick={(ev) => {
                  ev.stopPropagation()
                  if (!movedRef.current) onSelect(acc.id)
                }}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault()
                    onSelect(acc.id)
                  }
                }}
              >
                <title>{`${acc.id} · ${acc.holder} · risk ${acc.riskScore.toFixed(2)}`}</title>
                <circle className="focus-ring" r={r + 7} fill="none" stroke="var(--ring)" strokeWidth={2} opacity={0} />
                {selected && <circle r={r + 7} fill="var(--primary)" opacity={0.18} />}
                {flagged && (
                  <circle r={r + 3.5} fill="none" stroke={BAND_COLOR[band]} strokeWidth={1.4} strokeDasharray="2.5 2" />
                )}
                {square ? (
                  <rect
                    x={-r}
                    y={-r}
                    width={r * 2}
                    height={r * 2}
                    rx={3}
                    fill={BAND_COLOR[band]}
                    stroke={selected ? 'var(--foreground)' : 'var(--background)'}
                    strokeWidth={selected ? 2 : 1.5}
                  />
                ) : (
                  <circle
                    r={r}
                    fill={BAND_COLOR[band]}
                    stroke={selected ? 'var(--foreground)' : 'var(--background)'}
                    strokeWidth={selected ? 2 : 1.5}
                  />
                )}
                {label && (
                  <text
                    y={r + 14}
                    textAnchor="middle"
                    fontSize={10 / Math.max(view.k, 1) + 1}
                    className="pointer-events-none font-mono"
                    fill="var(--foreground)"
                    stroke="var(--background)"
                    strokeWidth={3}
                    paintOrder="stroke"
                  >
                    {acc.id}
                  </text>
                )}
              </g>
            )
          })}
        </g>
      </svg>

      {note && (
        <p className="pointer-events-none absolute left-3 top-3 max-w-64 rounded-md border border-border bg-surface/95 px-2.5 py-1.5 text-[11px] lg:max-w-xs lg:text-xs leading-relaxed text-muted-foreground text-pretty">
          {note}
        </p>
      )}

      <details className="group absolute bottom-3 left-3 rounded-md border border-border bg-surface/95 text-[11px] text-muted-foreground">
        <summary className="cursor-pointer list-none px-3 py-1.5 font-medium uppercase tracking-wider marker:hidden hover:text-foreground">
          Legend
        </summary>
        <div className="flex flex-col gap-1.5 px-3 pb-2">
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-risk-high" aria-hidden="true" /> High risk {'(≥ 0.70)'}
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-risk-med" aria-hidden="true" /> Medium {'(0.40–0.69)'}
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-risk-low" aria-hidden="true" /> Low
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full border border-dashed border-foreground" aria-hidden="true" /> Flagged at threshold
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-sm bg-muted-foreground" aria-hidden="true" /> Business / merchant
        </span>
        <span className="hidden items-center gap-2 sm:flex">
          <span className="h-px w-3 bg-muted-foreground" aria-hidden="true" /> Cross-bank · dashed = same bank
        </span>
        </div>
      </details>

      <div className="absolute bottom-3 right-3 flex flex-col gap-1 rounded-md border border-border bg-surface/95 p-1">
        <Button size="icon-sm" variant="ghost" aria-label="Zoom in" onClick={() => zoomAt(1.3)}>
          <Plus />
        </Button>
        <Button size="icon-sm" variant="ghost" aria-label="Zoom out" onClick={() => zoomAt(1 / 1.3)}>
          <Minus />
        </Button>
        <Button size="icon-sm" variant="ghost" aria-label="Reset view" onClick={() => onView(DEFAULT_VIEW)}>
          <Maximize2 />
        </Button>
      </div>
    </div>
  )
}
