import type { Metadata, Viewport } from "next";
import { DM_Sans, Outfit } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/context/CartContext";
import { AuthProvider } from "@/context/AuthContext";
import { MetaPixel } from "@/components/MetaPixel";
import { PrivacyConsentBanner } from "@/components/PrivacyConsentBanner";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-body",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-heading",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Veluxa Bebidas — Delivery de Copão e Combos em São Paulo | Frete Grátis",
  description:
    "Peça Copão 700ml, Combos de Garrafa, Cervejas geladas e Energéticos com entrega em 20 a 40 min e Frete Grátis em São Paulo - Capital. Pague com Pix ou Cartão.",
};

export const viewport: Viewport = {
  themeColor: "#0B0B0E",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${dmSans.variable} ${outfit.variable}`}>
      <body className="min-h-screen bg-[#0B0B0E] font-sans text-[#F4F4F6] antialiased selection:bg-[#F5C518] selection:text-[#0B0B0E]">
        <MetaPixel />
        <AuthProvider>
          <CartProvider>
            {children}
            <PrivacyConsentBanner />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
