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

  return new NextResponse(bundle.txt, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="${bundle.filenameBase}.txt"`,
      "Cache-Control": "no-store",
    },
  });
}
