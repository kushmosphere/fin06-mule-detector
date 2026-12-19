import type { Account, BankId, ReasonCode, Transfer } from './types'

export const BANKS: Record<BankId, string> = {
  NBK: 'Northbridge Bank',
  HCS: 'Halcyon Savings',
  MCU: 'Meridian Credit Union',
  CVT: 'Corvid Trust',
}

export const REASON_CODES: Record<ReasonCode, { label: string; detail: string }> = {
  RC01: { label: 'Rapid pass-through', detail: 'Inbound funds forwarded within 24h of receipt.' },
  RC02: { label: 'Cross-bank fan-out', detail: 'Outbound transfers split across 2+ institutions.' },
  RC03: { label: 'Fan-in from unrelated senders', detail: 'Many senders with no prior relationship.' },
  RC04: { label: 'New account', detail: 'Account opened fewer than 30 days ago.' },
  RC05: { label: 'Structuring pattern', detail: 'Repeated amounts just below reporting limits.' },
  RC06: { label: 'Shared device fingerprint', detail: 'Login device seen on other flagged accounts.' },
  RC07: { label: 'High inbound degree', detail: 'Unusually many inbound counterparties.' },
  RC08: { label: 'Round-amount transfers', detail: 'Transfers in exact round figures.' },
}

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SURNAMES = [
  'Okafor', 'Lindqvist', 'Moreau', 'Tanaka', 'Haddad', 'Novak', 'Reyes', 'Brennan',
  'Achebe', 'Varga', 'Iyer', 'Kowalski', 'Mensah', 'Duarte', 'Sato', 'Falk',
  'Castell', 'Orlov', 'Ndiaye', 'Whitlow', 'Ferreira', 'Huang', 'Petrov', 'Adeyemi',
]
const INITIALS = 'ABCDEFGHJKLMNPRSTW'

type Seed = Omit<Account, 'holder'> & { holder?: string }

function a(
  id: string,
  bank: BankId,
  type: Account['type'],
  riskScore: number,
  isMule: boolean,
  openedDaysAgo: number,
  reasons: ReasonCode[],
  holder?: string,
): Seed {
  return { id, bank, type, riskScore, isMule, openedDaysAgo, reasons, holder }
}

const seeds: Seed[] = [
  // Ring A — layered mule network spanning all four banks
  a('A-101', 'NBK', 'personal', 0.91, true, 12, ['RC01', 'RC02', 'RC04']),
  a('A-102', 'HCS', 'personal', 0.86, true, 19, ['RC01', 'RC03', 'RC06']),
  a('A-103', 'MCU', 'personal', 0.78, true, 41, ['RC01', 'RC05']),
  a('A-104', 'CVT', 'personal', 0.52, true, 22, ['RC04', 'RC05']),
  a('A-201', 'HCS', 'personal', 0.88, true, 9, ['RC02', 'RC01', 'RC08']),
  a('A-202', 'CVT', 'personal', 0.74, true, 27, ['RC01', 'RC06']),
  a('A-301', 'NBK', 'business', 0.95, true, 6, ['RC03', 'RC01', 'RC02'], 'Kestrel Imports LLC'),
  // Ring B — smaller, quieter ring
  a('B-101', 'MCU', 'personal', 0.64, true, 17, ['RC04', 'RC06']),
  a('B-102', 'NBK', 'personal', 0.42, true, 55, ['RC05']),
  a('B-201', 'CVT', 'personal', 0.81, true, 14, ['RC03', 'RC08']),
  // Victims of the scheme
  a('V-01', 'NBK', 'personal', 0.12, false, 2100, []),
  a('V-02', 'HCS', 'personal', 0.09, false, 3400, []),
  a('V-03', 'MCU', 'personal', 0.15, false, 980, []),
  a('V-04', 'CVT', 'personal', 0.11, false, 1500, []),
  a('V-05', 'NBK', 'personal', 0.18, false, 760, []),
  a('V-06', 'HCS', 'personal', 0.08, false, 4200, []),
  a('V-07', 'MCU', 'personal', 0.2, false, 610, []),
  // Merchant hub — legitimate, but trips fan-in features
  a('M-500', 'MCU', 'merchant', 0.71, false, 1820, ['RC07', 'RC03'], 'Lumen Grocers Ltd'),
  a('S-01', 'HCS', 'business', 0.14, false, 2900, [], 'Fieldstone Produce Co'),
  // Legitimate accounts with suspicious-looking traits
  a('P-77', 'NBK', 'personal', 0.58, false, 240, ['RC08']),
  a('P-78', 'HCS', 'business', 0.47, false, 1300, ['RC02'], 'Arbor Payroll Services'),
  // Merchant customers
  ...Array.from({ length: 10 }, (_, i) =>
    a(`C-${String(i + 1).padStart(2, '0')}`, (['NBK', 'HCS', 'MCU', 'CVT'] as BankId[])[i % 4], 'personal', 0.05 + (i % 5) * 0.03, false, 400 + i * 130, []),
  ),
  // Background population
  ...Array.from({ length: 8 }, (_, i) =>
    a(`N-${String(i + 1).padStart(2, '0')}`, (['CVT', 'MCU', 'HCS', 'NBK'] as BankId[])[i % 4], 'personal', 0.06 + (i % 4) * 0.04, false, 900 + i * 210, []),
  ),
]

export function buildMockData(): { accounts: Account[]; transfers: Transfer[] } {
  const r = rng(6)
  const accounts: Account[] = seeds.map((s, i) => ({
    ...s,
    holder: s.holder ?? `${INITIALS[i % INITIALS.length]}. ${SURNAMES[i % SURNAMES.length]}`,
  }))

  const transfers: Transfer[] = []
  const base = Date.UTC(2026, 11, 1, 8, 0, 0)
  let n = 0
  const t = (from: string, to: string, amount: number, hourOffset: number, channel: Transfer['channel'] = 'RTP') => {
    n += 1
    transfers.push({
      id: `TX-${String(n).padStart(4, '0')}`,
      from,
      to,
      amount: Math.round(amount * 100) / 100,
      timestamp: new Date(base + hourOffset * 3600_000).toISOString(),
      channel,
    })
  }

  // Victims -> layer-1 mules
  t('V-01', 'A-101', 4800, 2, 'Wire')
  t('V-02', 'A-101', 3200, 5)
  t('V-03', 'A-102', 6100, 3, 'Wire')
  t('V-04', 'A-102', 2750, 9)
  t('V-05', 'A-103', 5400, 12, 'ACH')
  t('V-06', 'A-104', 9200, 14, 'Wire')
  t('V-07', 'A-103', 3900, 20)
  t('V-07', 'B-101', 2400, 30)
  t('V-02', 'B-102', 1850, 34, 'ACH')
  // Layer-1 -> layer-2 (pass-through within hours)
  t('A-101', 'A-201', 4000, 6)
  t('A-101', 'A-202', 3800, 8)
  t('A-102', 'A-201', 8500, 13)
  t('A-103', 'A-202', 9000, 22, 'ACH')
  t('A-104', 'A-201', 4950, 18)
  t('A-104', 'A-202', 4100, 19)
  // Layer-2 -> collector
  t('A-201', 'A-301', 9000, 24, 'Wire')
  t('A-201', 'A-301', 7000, 26, 'Wire')
  t('A-202', 'A-301', 9500, 28, 'Wire')
  t('A-202', 'A-301', 6800, 29)
  // Ring B
  t('B-101', 'B-201', 2300, 33)
  t('B-102', 'B-201', 1800, 37)
  t('B-201', 'A-301', 4000, 40, 'Wire')

  // Merchant hub: many small card payments in, one supplier payout
  for (let i = 1; i <= 10; i++) {
    const c = `C-${String(i).padStart(2, '0')}`
    t(c, 'M-500', 20 + r() * 160, 1 + i * 7 + r() * 5, 'Card')
    if (r() > 0.5) t(c, 'M-500', 15 + r() * 90, 80 + i * 6, 'Card')
  }
  t('M-500', 'S-01', 2140, 96, 'ACH')
  t('M-500', 'S-01', 1985, 240, 'ACH')

  // Legit edge cases
  t('N-03', 'P-77', 2000, 44, 'ACH')
  t('N-06', 'P-77', 1500, 120, 'ACH')
  t('P-78', 'N-01', 3120, 72, 'ACH')
  t('P-78', 'N-04', 2980, 72, 'ACH')
  t('P-78', 'C-03', 2875, 72, 'ACH')

  // Background noise
  const bg = ['N-01', 'N-02', 'N-03', 'N-04', 'N-05', 'N-06', 'N-07', 'N-08', 'C-02', 'C-05', 'C-09', 'S-01']
  for (let i = 0; i < 14; i++) {
    const from = bg[Math.floor(r() * bg.length)]
    let to = bg[Math.floor(r() * bg.length)]
    if (to === from) to = bg[(bg.indexOf(from) + 3) % bg.length]
    t(from, to, 40 + r() * 600, 10 + r() * 300, r() > 0.5 ? 'ACH' : 'RTP')
  }

  transfers.sort((x, y) => x.timestamp.localeCompare(y.timestamp))
  return { accounts, transfers }
}
