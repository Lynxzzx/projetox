import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SAFE_USER_SELECT,
  setCustomerSessionCookie,
  verifyPassword,
} from "@/lib/customer-auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };

    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Informe seu e-mail e senha." },
        { status: 400 }
      );
    }

    const account = await prisma.user.findUnique({ where: { email } });
    if (!account || !verifyPassword(password, account.passwordHash)) {
      return NextResponse.json(
        { error: "E-mail ou senha incorretos." },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: account.id },
      select: SAFE_USER_SELECT,
    });

    const response = NextResponse.json({ user });
    setCustomerSessionCookie(response, request, account.id);
    return response;
  } catch (err) {
    console.error("[POST /api/auth/login]", err);
    return NextResponse.json(
      { error: "Não foi possível fazer login agora." },
      { status: 500 }
    );
  }
}
