import { NextResponse } from "next/server";
import { getDb } from "@/server/db/client";
import { getCurrentUser } from "@/server/session";
import { exportProjectGuestsCsv } from "@/server/services/guests";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const { id } = await context.params;
  const csv = exportProjectGuestsCsv(getDb(), id);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="guests-${id.slice(0, 8)}.csv"`,
    },
  });
}
