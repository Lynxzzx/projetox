import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { STORE_INFO } from "@/data/catalog";
import { PrivacyPreferenceCard } from "@/components/PrivacyPreferenceCard";

export const metadata = {
  title: "Política de Privacidade — Veluxa Bebidas",
  description:
    "Saiba como a Veluxa Bebidas protege seus dados pessoais, utiliza cookies essenciais e gerencia seu consentimento de marketing conforme a LGPD.",
};

export default function PrivacidadePage() {
  return (
    <div className="min-h-screen bg-[#0B0B0E] px-4 py-10 text-[#F4F4F6]">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-400 transition hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao cardápio
        </Link>

        <header className="space-y-2 border-b border-[#23232A] pb-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#F5C518]/15 px-3 py-1 text-xs font-semibold text-[#F5C518]">
            <ShieldCheck className="h-3.5 w-3.5" />
            LGPD — Lei nº 13.709/2018
          </div>
          <h1 className="font-display text-3xl font-extrabold text-white">
            Política de Privacidade e Cookies
          </h1>
          <p className="text-sm text-zinc-400">
            Última atualização: dezembro de 2026 • {STORE_INFO.name} (veluxa.com.br)
          </p>
        </header>

        <PrivacyPreferenceCard />

        <section className="space-y-4 rounded-2xl border border-[#23232A] bg-[#141418] p-6 text-sm leading-relaxed text-zinc-300">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              1. Cookies essenciais (sempre ativos)
            </h2>
            <p className="mt-1.5 text-zinc-400">
              Utilizamos armazenamento local e cookies estritamente necessários para manter sua
              sacola de compras, validar sua maioridade (+18), autenticar sua conta e processar
              o pagamento e a entrega do pedido.
            </p>
          </div>

          <div>
            <h2 className="font-display text-lg font-bold text-white">
              2. Cookies de marketing e mensuração (Meta Ads)
            </h2>
            <p className="mt-1.5 text-zinc-400">
              Apenas mediante o seu consentimento explícito ativamos o Meta Pixel e a API de
              Conversões da Meta (CAPI) para medir o desempenho das nossas campanhas e
              confirmar conversões reais. Quando você autoriza, parâmetros de atribuição
              (<code className="text-zinc-200">_fbp</code>,{" "}
              <code className="text-zinc-200">_fbc</code>,{" "}
              <code className="text-zinc-200">fbclid</code> e UTMs) e dados mínimos de contato
              são enviados com criptografia <code className="text-zinc-200">SHA-256</code> nos
              campos pessoais exigidos pela Meta.
            </p>
            <p className="mt-2 text-zinc-400">
              Se você clicar em <strong className="text-zinc-200">Recusar</strong>, o Pixel é
              revogado, nenhum identificador de marketing é salvo no pedido e nenhum evento é
              transmitido à API de Conversões da Meta.
            </p>
          </div>

          <div>
            <h2 className="font-display text-lg font-bold text-white">
              3. Dados usados para processar seu pedido
            </h2>
            <p className="mt-1.5 text-zinc-400">
              Nome, WhatsApp, endereço de entrega em São Paulo e CPF (quando exigido pelo meio
              de pagamento Pix/Cartão) são utilizados exclusivamente para processar seu pedido,
              confirmar o pagamento via MisticPay e realizar a entrega. Dados completos de
              cartão e CVV nunca são armazenados em nossos servidores.
            </p>
          </div>

          <div>
            <h2 className="font-display text-lg font-bold text-white">
              4. Seus direitos (LGPD, Art. 18)
            </h2>
            <p className="mt-1.5 text-zinc-400">
              Você pode solicitar acesso, correção, portabilidade ou exclusão de seus dados
              pessoais, além de revogar o consentimento de marketing a qualquer momento nesta
              página ou pelo link &ldquo;Preferências de cookies&rdquo; no rodapé do site.
            </p>
          </div>

          <div>
            <h2 className="font-display text-lg font-bold text-white">
              5. Contato
            </h2>
            <p className="mt-1.5 text-zinc-400">
              {STORE_INFO.name} — {STORE_INFO.addressBase}. Para solicitações relacionadas à
              privacidade, entre em contato pelo canal de atendimento exibido na confirmação do
              seu pedido.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
