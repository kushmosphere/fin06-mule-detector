import type { Account, BankId, Transfer, Verdict } from './types'

export const GRAPH_W = 1000
export const GRAPH_H = 680

const BANK_ANCHORS: Record<BankId, { x: number; y: number }> = {
  NBK: { x: 270, y: 200 },
  HCS: { x: 730, y: 200 },
  MCU: { x: 270, y: 490 },
  CVT: { x: 730, y: 490 },
}

export interface Positioned {
  x: number
  y: number
}

/** Deterministic force layout (no trig, so server and client agree). */
export function computeLayout(accounts: Account[], transfers: Transfer[]): Record<string, Positioned> {
  let seed = 42
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const index = new Map(accounts.map((acc, i) => [acc.id, i]))
  const pos = accounts.map((acc) => {
    const anchor = BANK_ANCHORS[acc.bank] ?? { x: GRAPH_W / 2, y: GRAPH_H / 2 }
    return { x: anchor.x + (rand() - 0.5) * 220, y: anchor.y + (rand() - 0.5) * 180 }
  })
  const edges: [number, number][] = []
  const seen = new Set<string>()
  for (const tr of transfers) {
    const i = index.get(tr.from)
    const j = index.get(tr.to)
    if (i === undefined || j === undefined) continue
    const key = i < j ? `${i}-${j}` : `${j}-${i}`
    if (seen.has(key)) continue
    seen.add(key)
    edges.push([i, j])
  }

  const n = pos.length
  for (let iter = 0; iter < 320; iter++) {
    const cool = 1 - iter / 320
    const disp = pos.map(() => ({ x: 0, y: 0 }))
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = pos[i].x - pos[j].x
        const dy = pos[i].y - pos[j].y
        const d2 = Math.max(dx * dx + dy * dy, 25)
        const f = 2600 / d2
        const d = Math.sqrt(d2)
        disp[i].x += (dx / d) * f
        disp[i].y += (dy / d) * f
        disp[j].x -= (dx / d) * f
        disp[j].y -= (dy / d) * f
      }
    }
    for (const [i, j] of edges) {
      const dx = pos[j].x - pos[i].x
      const dy = pos[j].y - pos[i].y
      const d = Math.max(Math.sqrt(dx * dx + dy * dy), 1)
      const f = (d - 70) * 0.04
      disp[i].x += (dx / d) * f
      disp[i].y += (dy / d) * f
      disp[j].x -= (dx / d) * f
      disp[j].y -= (dy / d) * f
    }
    for (let i = 0; i < n; i++) {
      const anchor = BANK_ANCHORS[accounts[i].bank]
      if (anchor) {
        disp[i].x += (anchor.x - pos[i].x) * 0.035
        disp[i].y += (anchor.y - pos[i].y) * 0.035
      }
      const mag = Math.sqrt(disp[i].x ** 2 + disp[i].y ** 2)
      const limit = 14 * cool + 0.5
      const s = mag > limit ? limit / mag : 1
      pos[i].x = Math.min(GRAPH_W - 40, Math.max(40, pos[i].x + disp[i].x * s))
      pos[i].y = Math.min(GRAPH_H - 40, Math.max(40, pos[i].y + disp[i].y * s))
    }
  }

  const out: Record<string, Positioned> = {}
  accounts.forEach((acc, i) => {
    out[acc.id] = { x: Math.round(pos[i].x * 10) / 10, y: Math.round(pos[i].y * 10) / 10 }
  })
  return out
}

export function riskBand(score: number): 'high' | 'med' | 'low' {
  if (score >= 0.7) return 'high'
  if (score >= 0.4) return 'med'
  return 'low'
}

export function verdictFor(acc: Account, threshold: number): Verdict {
  const flagged = acc.riskScore >= threshold
  if (flagged) return acc.isMule ? 'TP' : 'FP'
  return acc.isMule ? 'FN' : 'TN'
}

export function computeMetrics(accounts: Account[], threshold: number) {
  let tp = 0
  let fp = 0
  let fn = 0
  for (const acc of accounts) {
    const v = verdictFor(acc, threshold)
    if (v === 'TP') tp++
    else if (v === 'FP') fp++
    else if (v === 'FN') fn++
  }
  const precision = tp + fp === 0 ? null : tp / (tp + fp)
  const recall = tp + fn === 0 ? null : tp / (tp + fn)
  return { tp, fp, fn, flagged: tp + fp, mules: tp + fn, precision, recall }
}

export const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

export function formatTimestamp(iso: string) {
  const d = new Date(iso)
  const month = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })
  const hh = String(d.getUTCHours()).padStart(2, '0')
  const mm = String(d.getUTCMinutes()).padStart(2, '0')
  return `${month} ${d.getUTCDate()} · ${hh}:${mm}`
}
