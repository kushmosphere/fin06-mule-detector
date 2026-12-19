export type BankId = 'NBK' | 'HCS' | 'MCU' | 'CVT'

export type AccountType = 'personal' | 'business' | 'merchant'

export type ReasonCode = 'RC01' | 'RC02' | 'RC03' | 'RC04' | 'RC05' | 'RC06' | 'RC07' | 'RC08'

export interface Account {
  id: string
  holder: string
  bank: BankId
  type: AccountType
  riskScore: number
  /** Simulated ground-truth label, used only to compute precision/recall. */
  isMule: boolean
  openedDaysAgo: number
  reasons: ReasonCode[]
}

export interface Transfer {
  id: string
  from: string
  to: string
  amount: number
  timestamp: string
  channel: 'ACH' | 'Wire' | 'RTP' | 'Card'
}

export type PresetId = 'overview' | 'merchant-hub' | 'high-recall'

export type Verdict = 'TP' | 'FP' | 'FN' | 'TN'
