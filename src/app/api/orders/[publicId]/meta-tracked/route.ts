import { NextResponse } from "next/server";
import { claimBrowserPurchaseTracking } from "@/lib/meta-outbox";

export async function POST(
  _request: Request,
  context: { params: Promise<{ publicId: string }> }
) {
  try {
    const { publicId } = await context.params;
    if (!publicId || publicId.length > 64) {
      return NextResponse.json(
        { shouldTrack: false, error: "publicId inválido." },
        { status: 400 }
      );
    }

    const result = await claimBrowserPurchaseTracking(publicId);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/orders/[publicId]/meta-tracked]", err);
    return NextResponse.json(
      { shouldTrack: false, error: "Erro ao registrar deduplicação." },
      { status: 500 }
    );
  }
}
