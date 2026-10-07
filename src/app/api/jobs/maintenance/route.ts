import { NextResponse } from "next/server";
import { runMaintenance } from "@/lib/services/maintenance";

async function handleMaintenance(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (process.env.NODE_ENV === "production" || secret) {
    if (!secret || authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const results = await runMaintenance();
    return NextResponse.json({ success: true, ...results });
  } catch (error) {
    console.error("Maintenance job error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Maintenance job failed" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleMaintenance(request);
}

export async function POST(request: Request) {
  return handleMaintenance(request);
}

