import { NextResponse } from "next/server";
import { getAiConfig } from "@/server/ai";
import { db } from "@/server/db";
import type { components } from "@/types/api";

type HealthResponse = components["schemas"]["HealthResponse"];

export async function GET(): Promise<NextResponse<HealthResponse>> {
  const aiConfig = getAiConfig();
  let database: HealthResponse["database"] = "ok";

  try {
    await db.$queryRaw`SELECT 1`;
  } catch {
    database = "error";
  }

  const payload: HealthResponse = {
    status: database === "ok" ? "ok" : "degraded",
    aiProvider: aiConfig.provider,
    database,
  };

  return NextResponse.json(payload, { status: database === "ok" ? 200 : 503 });
}
