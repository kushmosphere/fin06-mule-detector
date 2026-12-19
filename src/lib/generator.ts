import { AccountNode, BankCode, PatternType, TransferEdge } from "./types";

const BANKS: BankCode[] = ["BANK_A", "BANK_B", "BANK_C", "BANK_D"];

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generateRawGraph(seed = 42): {
  nodes: AccountNode[];
  edges: TransferEdge[];
} {
  const rand = makeRng(seed);
  const nodes: AccountNode[] = [];
  const edges: TransferEdge[] = [];
  let edgeId = 1;

  const pickBank = () => BANKS[Math.floor(rand() * BANKS.length)];

  const addNode = (
    id: string,
    label: string,
    bank: BankCode,
    pattern: PatternType,
    isMuleGroundTruth: boolean,
    isLegitHub: boolean
  ) => {
    nodes.push({
      id,
      label,
      bank,
      pattern,
      isMuleGroundTruth,
      isLegitHub,
      riskScore: 0,
      reasons: [],
      totalIn: 0,
      totalOut: 0,
      txCount: 0,
    });
  };

  const addEdge = (
    source: string,
    target: string,
    amount: number,
    timestampMin: number
  ) => {
    const src = nodes.find((n) => n.id === source);
    const dst = nodes.find((n) => n.id === target);
    if (!src || !dst) return;
    edges.push({
      id: `E-${edgeId++}`,
      source,
      target,
      amount: Math.round(amount),
      timestampMin: Math.round(timestampMin),
      crossBank: src.bank !== dst.bank,
      flagged: false,
    });
    src.totalOut += Math.round(amount);
    src.txCount += 1;
    dst.totalIn += Math.round(amount);
    dst.txCount += 1;
  };

  for (let i = 1; i <= 120; i++) {
    addNode(`N-${i}`, `Acct ${i}`, pickBank(), "normal", false, false);
  }
  for (let i = 0; i < 160; i++) {
    const a = `N-${1 + Math.floor(rand() * 120)}`;
    const b = `N-${1 + Math.floor(rand() * 120)}`;
    if (a !== b) addEdge(a, b, 500 + rand() * 8000, rand() * 1440);
  }

  addNode("HUB-M1", "MetroMart Retail", "BANK_A", "merchant_hub", false, true);
  addNode("HUB-M2", "FreshKart Store", "BANK_B", "merchant_hub", false, true);
  addNode("HUB-P1", "Acme Payroll", "BANK_C", "payroll_hub", false, true);
  for (let i = 1; i <= 25; i++) {
    addEdge(`N-${i}`, "HUB-M1", 400 + rand() * 3500, rand() * 1440);
    addEdge(`N-${25 + i}`, "HUB-M2", 300 + rand() * 2800, rand() * 1440);
    addEdge("HUB-P1", `N-${50 + i}`, 25000 + rand() * 30000, 540 + rand() * 60);
  }

  addNode("M-FI-HUB", "Mule Collector 1", "BANK_B", "fan_in_mule", true, false);
  addNode("M-FI-EXIT", "Mule Exit 1", "BANK_D", "fan_in_mule", true, false);
  for (let i = 1; i <= 10; i++) {
    const id = `M-FI-${i}`;
    addNode(id, `Feeder ${i}`, BANKS[i % 4], "fan_in_mule", true, false);
    addEdge(id, "M-FI-HUB", 9500 + rand() * 400, 600 + i * 1.2);
  }
  addEdge("M-FI-HUB", "M-FI-EXIT", 94000, 616);

  const chainIds = ["M-PT-1", "M-PT-2", "M-PT-3", "M-PT-4", "M-PT-5"];
  chainIds.forEach((id, idx) => {
    addNode(id, `Layer Hop ${idx + 1}`, BANKS[idx % 4], "pass_through_chain", true, false);
  });
  for (let i = 0; i < chainIds.length - 1; i++) {
    addEdge(chainIds[i], chainIds[i + 1], 180000 - i * 4000, 720 + i * 3);
  }

  const ringIds = ["M-CR-1", "M-CR-2", "M-CR-3", "M-CR-4"];
  ringIds.forEach((id, idx) => {
    addNode(id, `Ring Node ${idx + 1}`, BANKS[idx % 4], "circular_ring", true, false);
  });
  for (let i = 0; i < ringIds.length; i++) {
    addEdge(ringIds[i], ringIds[(i + 1) % ringIds.length], 75000 - i * 1500, 840 + i * 4);
  }

  addNode("M-SM-HUB", "Smurf Hub", "BANK_C", "smurfing", true, false);
  for (let i = 1; i <= 8; i++) {
    const id = `M-SM-${i}`;
    addNode(id, `Smurf ${i}`, BANKS[(i + 1) % 4], "smurfing", true, false);
    addEdge(id, "M-SM-HUB", 9200 + rand() * 600, 960 + i * 1.5);
  }

  return { nodes, edges };
}
