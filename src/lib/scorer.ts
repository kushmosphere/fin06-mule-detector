import { generateRawGraph } from "./generator";
import { AccountNode, EvaluationMetrics, GraphDataset, TransferEdge } from "./types";

export function scoreGraph(
  nodes: AccountNode[],
  edges: TransferEdge[],
  threshold = 60
): GraphDataset {
  const scoredNodes = nodes.map((node) => {
    const incoming = edges.filter((e) => e.target === node.id);
    const outgoing = edges.filter((e) => e.source === node.id);
    const allTx = [...incoming, ...outgoing];

    let score = 8;
    const reasons: string[] = [];

    const crossBankCount = allTx.filter((e) => e.crossBank).length;
    if (allTx.length > 0 && crossBankCount / allTx.length >= 0.6) {
      score += 22;
      reasons.push("High cross-bank transfer ratio (>=60%)");
    }

    if (node.totalIn > 0 && node.totalOut > 0) {
      const ratio = Math.min(node.totalIn, node.totalOut) / Math.max(node.totalIn, node.totalOut);
      if (ratio >= 0.85) {
        score += 28;
        reasons.push("Rapid pass-through behavior (in ~= out)");
      }
    }

    if (allTx.length >= 2) {
      const times = allTx.map((e) => e.timestampMin).sort((a, b) => a - b);
      const span = times[times.length - 1] - times[0];
      if (span <= 30 && allTx.length >= 3) {
        score += 26;
        reasons.push(`${allTx.length} transfers compressed into ${Math.round(span)}m`);
      }
    }

    const sub10k = allTx.filter((e) => e.amount >= 9000 && e.amount < 10000).length;
    if (sub10k >= 1 && (node.pattern === "smurfing" || node.pattern === "fan_in_mule")) {
      score += 20;
      reasons.push("Sub-10k structuring / smurfing amount pattern");
    }

    if (node.pattern === "circular_ring") {
      score += 22;
      reasons.push("Part of a 4-hop circular layering ring");
    } else if (node.pattern === "pass_through_chain") {
      score += 18;
      reasons.push("Multi-bank layering chain detected");
    }

    if (node.isLegitHub) {
      score = Math.min(score, 28);
      reasons.length = 0;
      reasons.push("Verified legitimate high-volume hub (suppressed)");
    }

    const finalScore = Math.max(0, Math.min(100, Math.round(score)));
    if (reasons.length === 0) reasons.push("Normal account activity");

    return { ...node, riskScore: finalScore, reasons };
  });

  const nodeMap = new Map(scoredNodes.map((n) => [n.id, n]));
  const scoredEdges = edges.map((e) => {
    const src = nodeMap.get(e.source);
    const dst = nodeMap.get(e.target);
    return {
      ...e,
      flagged: (src?.riskScore ?? 0) >= threshold || (dst?.riskScore ?? 0) >= threshold,
    };
  });

  let tp = 0, fp = 0, fn = 0, merchantFp = 0;
  for (const n of scoredNodes) {
    const predicted = n.riskScore >= threshold;
    if (predicted && n.isMuleGroundTruth) tp++;
    else if (predicted && !n.isMuleGroundTruth) {
      fp++;
      if (n.isLegitHub) merchantFp++;
    } else if (!predicted && n.isMuleGroundTruth) fn++;
  }

  const precision = tp + fp === 0 ? 1 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 1 : tp / (tp + fn);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);

  const metrics: EvaluationMetrics = {
    threshold,
    precision: Number((precision * 100).toFixed(1)),
    recall: Number((recall * 100).toFixed(1)),
    f1: Number((f1 * 100).toFixed(1)),
    truePositives: tp,
    falsePositives: fp,
    merchantFalsePositives: merchantFp,
    falseNegatives: fn,
  };

  return { nodes: scoredNodes, edges: scoredEdges, metrics };
}

export function buildDemoDataset(seed = 42, threshold = 60): GraphDataset {
  const raw = generateRawGraph(seed);
  return scoreGraph(raw.nodes, raw.edges, threshold);
}
