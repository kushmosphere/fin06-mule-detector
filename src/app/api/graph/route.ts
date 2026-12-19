import { NextRequest, NextResponse } from "next/server";
import { buildDemoDataset } from "@/lib/scorer";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const seed = Number(searchParams.get("seed") ?? "42");
  const threshold = Number(searchParams.get("threshold") ?? "60");
  const dataset = buildDemoDataset(
    Number.isFinite(seed) ? seed : 42,
    Number.isFinite(threshold) ? threshold : 60
  );
  return NextResponse.json(dataset);
}
