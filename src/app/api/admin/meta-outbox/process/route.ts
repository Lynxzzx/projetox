import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { processPendingMetaOutbox } from "@/lib/meta-outbox";

function isCronAuthorized(request: Request): boolean {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  if (!cronSecret) return false;
  const authHeader = request.headers.get("authorization") || "";
  const prefix = "Bearer ";
  if (!authHeader.startsWith(prefix)) return false;
  const provided = authHeader.slice(prefix.length).trim();
  if (!provided) return false;
  const bufA = Buffer.from(provided);
  const bufB = Buffer.from(cronSecret);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function isAuthorized(request: Request): Promise<boolean> {
  if (isCronAuthorized(request)) return true;
  return isAdminAuthenticated();
}

export async function GET(request: Request) {
  const cronAuth = isCronAuthorized(request);
  const adminAuth = cronAuth ? false : await isAdminAuthenticated();
  if (!cronAuth && !adminAuth) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const url = new URL(request.url);
  const shouldProcess = cronAuth || url.searchParams.get("run") === "1";

  try {
    // Vercel Cron invokes GET with CRON_SECRET; authenticated admins can also trigger with ?run=1
    if (shouldProcess) {
      const summary = await processPendingMetaOutbox({ limit: 25 });
      return NextResponse.json({ ok: true, mode: "processed", summary });
    }

    const [pending, processing, sent, failed, skippedNoConsent, recent] =
      await Promise.all([
        prisma.metaConversionOutbox.count({ where: { status: "PENDING" } }),
        prisma.metaConversionOutbox.count({ where: { status: "PROCESSING" } }),
        prisma.metaConversionOutbox.count({ where: { status: "SENT" } }),
        prisma.metaConversionOutbox.count({ where: { status: "FAILED" } }),
        prisma.metaConversionOutbox.count({
          where: { status: "SKIPPED_NO_CONSENT" },
        }),
        prisma.metaConversionOutbox.findMany({
          take: 20,
          orderBy: { updatedAt: "desc" },
          select: {
            eventId: true,
            orderPublicId: true,
            eventName: true,
            status: true,
            attempts: true,
            maxAttempts: true,
            nextAttemptAt: true,
            lastError: true,
            metaEventsReceived: true,
            metaFbtraceId: true,
            sentAt: true,
            updatedAt: true,
          },
        }),
      ]);

    return NextResponse.json({
      counts: {
        PENDING: pending,
        PROCESSING: processing,
        SENT: sent,
        FAILED: failed,
        SKIPPED_NO_CONSENT: skippedNoConsent,
      },
      recent,
    });
  } catch (err) {
    console.error("[GET /api/admin/meta-outbox/process]", err);
    return NextResponse.json(
      { error: "Erro ao consultar ou processar fila Meta CAPI." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const summary = await processPendingMetaOutbox({ limit: 25 });
    return NextResponse.json({ ok: true, summary });
  } catch (err) {
    console.error("[POST /api/admin/meta-outbox/process]", err);
    return NextResponse.json(
      { error: "Erro ao processar fila Meta CAPI." },
      { status: 500 }
    );
  }
}
