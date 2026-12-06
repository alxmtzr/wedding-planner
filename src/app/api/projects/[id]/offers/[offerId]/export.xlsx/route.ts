import { NextResponse } from "next/server";
import { todayIso } from "@/domain/dates";
import { getServerI18n } from "@/i18n/server";
import { getDb } from "@/server/db/client";
import { getCurrentUser } from "@/server/session";
import { buildOfferExportBundle } from "@/server/services/summary";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string; offerId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const { id, offerId } = await context.params;
  const includeDetails = new URL(req.url).searchParams.get("details") === "1";
  const { locale } = await getServerI18n();
  const bundle = buildOfferExportBundle(
    getDb(),
    id,
    offerId,
    locale,
    todayIso(),
    includeDetails,
  );
  if (!bundle) return new NextResponse("Not found", { status: 404 });

  return new NextResponse(Buffer.from(bundle.xlsx), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${bundle.filenameBase}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
