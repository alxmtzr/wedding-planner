import { NextResponse } from "next/server";
import { todayIso } from "@/domain/dates";
import { getDb } from "@/server/db/client";
import { getCurrentUser } from "@/server/session";
import { exportAllDataJson } from "@/server/services/summary";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const payload = exportAllDataJson(getDb());
  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="wedding-planner-export-${todayIso()}.json"`,
    },
  });
}
