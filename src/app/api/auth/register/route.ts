import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  hashPassword,
  SAFE_USER_SELECT,
  setCustomerSessionCookie,
} from "@/lib/customer-auth";
import { digitsOnly } from "@/lib/format";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: string;
      email?: string;
      whatsapp?: string;
      password?: string;
    };

    const name = (body.name || "").trim();
    const email = (body.email || "").trim().toLowerCase();
    const whatsapp = (body.whatsapp || "").trim();
    const waDigits = digitsOnly(whatsapp);
    const password = body.password || "";

    if (name.length < 3) {
      return NextResponse.json(
        { error: "Informe seu nome completo." },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Informe um e-mail válido." },
        { status: 400 }
      );
    }
    if (waDigits.length < 10 || waDigits.length > 13) {
      return NextResponse.json(
        { error: "Informe um WhatsApp válido com DDD." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "A senha precisa ter pelo menos 6 caracteres." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Este e-mail já está cadastrado. Faça login." },
        { status: 409 }
      );
    }

    const user = await prisma.user.create({
      data: {
        name: name.slice(0, 120),
        email,
        whatsapp: whatsapp.slice(0, 20),
        passwordHash: hashPassword(password),
      },
      select: SAFE_USER_SELECT,
    });

    const response = NextResponse.json({ user }, { status: 201 });
    setCustomerSessionCookie(response, request, user.id);
    return response;
  } catch (err) {
    console.error("[POST /api/auth/register]", err);
    return NextResponse.json(
      { error: "Não foi possível criar sua conta agora." },
      { status: 500 }
    );
  }
}
