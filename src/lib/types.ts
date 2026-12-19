export type BankCode = "BANK_A" | "BANK_B" | "BANK_C" | "BANK_D";

export type PatternType =
  | "merchant_hub"
  | "payroll_hub"
  | "fan_in_mule"
  | "pass_through_chain"
  | "circular_ring"
  | "smurfing"
  | "normal";

export interface AccountNode {
  id: string;
  label: string;
  bank: BankCode;
  pattern: PatternType;
  isMuleGroundTruth: boolean;
  isLegitHub: boolean;
  riskScore: number;
  reasons: string[];
  totalIn: number;
  totalOut: number;
  txCount: number;
}

export interface TransferEdge {
  id: string;
  source: string;
  target: string;
  amount: number;
  timestampMin: number;
  crossBank: boolean;
  flagged: boolean;
}

export interface EvaluationMetrics {
  threshold: number;
  precision: number;
  recall: number;
  f1: number;
  truePositives: number;
  falsePositives: number;
  merchantFalsePositives: number;
  falseNegatives: number;
}

export interface GraphDataset {
  nodes: AccountNode[];
  edges: TransferEdge[];
  metrics: EvaluationMetrics;
}
