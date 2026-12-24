import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getAuthenticatedCustomer,
  SAFE_USER_SELECT,
} from "@/lib/customer-auth";
import { digitsOnly, isValidCPF } from "@/lib/format";

export async function GET() {
  try {
    const user = await getAuthenticatedCustomer();
    return NextResponse.json({ user });
  } catch (err) {
    console.error("[GET /api/auth/me]", err);
    return NextResponse.json({ user: null });
  }
}

export async function PATCH(request: Request) {
  try {
    const current = await getAuthenticatedCustomer();
    if (!current) {
      return NextResponse.json({ error: "Faça login primeiro." }, { status: 401 });
    }

    const body = (await request.json()) as {
      name?: string;
      whatsapp?: string;
      cpf?: string | null;
      cep?: string | null;
      street?: string | null;
      number?: string | null;
      complement?: string | null;
      neighborhood?: string | null;
      city?: string | null;
      state?: string | null;
      reference?: string | null;
    };

    const name = body.name !== undefined ? body.name.trim() : current.name;
    const whatsapp =
      body.whatsapp !== undefined ? body.whatsapp.trim() : current.whatsapp;

    if (name.length < 3) {
      return NextResponse.json(
        { error: "Informe um nome válido." },
        { status: 400 }
      );
    }
    const waDigits = digitsOnly(whatsapp);
    if (waDigits.length < 10 || waDigits.length > 13) {
      return NextResponse.json(
        { error: "Informe um WhatsApp válido com DDD." },
        { status: 400 }
      );
    }

    let cpfValue = current.cpf;
    if (body.cpf !== undefined) {
      const cpfDigits = digitsOnly(body.cpf || "");
      if (cpfDigits.length === 0) {
        cpfValue = null;
      } else if (!isValidCPF(cpfDigits)) {
        return NextResponse.json({ error: "CPF inválido." }, { status: 400 });
      } else {
        cpfValue = cpfDigits;
      }
    }

    const updated = await prisma.user.update({
      where: { id: current.id },
      data: {
        name: name.slice(0, 120),
        whatsapp: whatsapp.slice(0, 20),
        cpf: cpfValue,
        cep:
          body.cep !== undefined
            ? digitsOnly(body.cep || "").slice(0, 8) || null
            : current.cep,
        street:
          body.street !== undefined
            ? (body.street || "").trim().slice(0, 160) || null
            : current.street,
        number:
          body.number !== undefined
            ? (body.number || "").trim().slice(0, 24) || null
            : current.number,
        complement:
          body.complement !== undefined
            ? (body.complement || "").trim().slice(0, 120) || null
            : current.complement,
        neighborhood:
          body.neighborhood !== undefined
            ? (body.neighborhood || "").trim().slice(0, 100) || null
            : current.neighborhood,
        city:
          body.city !== undefined
            ? (body.city || "").trim().slice(0, 80) || null
            : current.city,
        state:
          body.state !== undefined
            ? (body.state || "").trim().toUpperCase().slice(0, 2) || null
            : current.state,
        reference:
          body.reference !== undefined
            ? (body.reference || "").trim().slice(0, 180) || null
            : current.reference,
      },
      select: SAFE_USER_SELECT,
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    console.error("[PATCH /api/auth/me]", err);
    return NextResponse.json(
      { error: "Erro ao atualizar seus dados." },
      { status: 500 }
    );
  }
}
