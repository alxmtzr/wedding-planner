import { NextResponse } from "next/server";
import { getConnection } from "@/server/db/client";

export async function GET() {
  try {
    const { sqlite } = getConnection();
    sqlite.prepare("SELECT 1").get();
    return NextResponse.json({ status: "ok" });
  } catch (err) {
    return NextResponse.json(
      { status: "error", message: err instanceof Error ? err.message : "db error" },
      { status: 500 },
    );
  }
}
