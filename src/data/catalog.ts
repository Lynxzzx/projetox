export type CategoryId =
  | "copao-whisky"
  | "copao-gin-vodka"
  | "combos"
  | "cervejas"
  | "conveniencia";

export type CustomizationMode = "none" | "variant" | "copao" | "combo";

export interface Category {
  id: CategoryId;
  name: string;
  shortName: string;
  description: string;
  emoji: string;
}

export interface ProductVariant {
  id: string;
  label: string;
  priceDeltaCents: number; // Added to product base price (allows Pack pricing too)
  priceOverrideCents?: number; // If set, replaces basePriceCents directly
}

export interface CustomizationOption {
  id: string;
  label: string;
  description?: string;
  priceCents: number;
  subFlavors?: string[];
}

export interface Product {
  id: string;
  category: CategoryId;
  name: string;
  description: string;
  basePriceCents: number;
  originalPriceCents?: number;
  image: string;
  imageTone?: "amber" | "rose" | "cyan" | "emerald" | "purple";
  badge?: string;
  highlight?: boolean;
  customizationMode: CustomizationMode;
  variantLabel?: string;
  variants?: ProductVariant[];
  hasCampariOrangeOption?: boolean;
  volumeLabel?: string;
}

export const HERO_BANNER_IMAGE = "/images/hero-banner.jpg";

export const STORE_INFO = {
  name: "Veluxa Bebidas",
  tagline: "Copão Express SP",
  city: "São Paulo - Capital",
  openingHours: "Todos os dias • 18h às 05h",
  etaText: "20 a 40 min",
  freeShippingText: "Entregamos sem taxa em São Paulo - Capital",
  whatsappSupport: "5511999999999",
  instagram: "@veluxabebidas",
  addressBase: "Rua Augusta, Bela Vista — São Paulo, SP",
};

export const CATEGORIES: Category[] = [
  {
    id: "copao-whisky",
    name: "Copão 700ml — Whisky",
    shortName: "Copão Whisky",
    description: "Dose caprichada no copão 700ml com energético e gelo de sabor à escolha.",
    emoji: "🥃",
  },
  {
    id: "copao-gin-vodka",
    name: "Copão 700ml — Gin, Vodka & Especiais",
    shortName: "Gin & Vodka",
    description: "Gin tropical, vodka trincando, Bubbaloo, Campari e Chevette 500ml.",
    emoji: "🍸",
  },
  {
    id: "combos",
    name: "Combos de Garrafa",
    shortName: "Combos",
    description: "Acompanha 1 Garrafa + Energético + 5 Gelos de Sabor + 4 Copos 700ml.",
    emoji: "🍾",
  },
  {
    id: "cervejas",
    name: "Cervejas Geladas",
    shortName: "Cervejas",
    description: "Trincando de gelada — escolha unidade ou fardinho com desconto.",
    emoji: "🍺",
  },
  {
    id: "conveniencia",
    name: "Energéticos, Gelos & Conveniência",
    shortName: "Conveniência",
    description: "Complete o rolê com energéticos, gelos de sabor, água e refrigerantes.",
    emoji: "🧊",
  },
];

export const RED_BULL_FLAVORS = [
  "Tradicional",
  "Tropical",
  "Melancia",
  "Melão",
  "Pitaya",
];

export const COPAO_ENERGY_OPTIONS: CustomizationOption[] = [
  {
    id: "baly-vibe",
    label: "Baly / Vibe",
    description: "Energético tradicional incluso no copão",
    priceCents: 0,
  },
  {
    id: "red-bull-tradicional",
    label: "Red Bull Tradicional 250ml",
    description: "Lata fechada ou já montado",
    priceCents: 400,
  },
  {
    id: "red-bull-sabores",
    label: "Red Bull Sabores 250ml",
    description: "Tropical, Melancia, Melão ou Pitaya",
    priceCents: 400,
    subFlavors: ["Tropical", "Melancia", "Melão", "Pitaya"],
  },
  {
    id: "monster",
    label: "Monster Energy 473ml",
    description: "Tradicional, Mango Loco ou Ultra",
    priceCents: 350,
    subFlavors: ["Tradicional", "Mango Loco", "Ultra"],
  },
];

export const CAMPARI_MIXER_OPTION: CustomizationOption = {
  id: "suco-laranja",
  label: "Suco de Laranja Natural",
  description: "Clássico Campari com Laranja incluso",
  priceCents: 0,
};

export const COMBO_ENERGY_OPTIONS: CustomizationOption[] = [
  {
    id: "combo-baly-2l",
    label: "Baly / Vibe 2L",
    description: "Incluso no combo (tradicional ou sabor)",
    priceCents: 0,
    subFlavors: ["Tradicional", "Melancia", "Tropical", "Maçã Verde"],
  },
  {
    id: "combo-redbull-5",
    label: "Red Bull — 5 Latas 250ml",
    description: "Tradicional ou sabores variados",
    priceCents: 1500,
    subFlavors: ["Tradicional", "Tropical", "Melancia", "Melão", "Pitaya"],
  },
  {
    id: "combo-monster-4",
    label: "Monster — 4 Latas 473ml",
    description: "Tradicional, Mango Loco ou Ultra",
    priceCents: 1400,
    subFlavors: ["Tradicional", "Mango Loco", "Ultra"],
  },
];

export const ICE_FLAVOR_OPTIONS: CustomizationOption[] = [
  { id: "gelo-coco", label: "Gelo de Coco", priceCents: 0 },
  { id: "gelo-melancia", label: "Gelo de Melancia", priceCents: 0 },
  { id: "gelo-maca-verde", label: "Gelo de Maçã Verde", priceCents: 0 },
  { id: "gelo-maracuja", label: "Gelo de Maracujá", priceCents: 0 },
  { id: "gelo-morango", label: "Gelo de Morango", priceCents: 0 },
  { id: "gelo-agua", label: "Gelo de Água Tradicional", priceCents: 0 },
];

export const ADDON_OPTIONS: CustomizationOption[] = [
  {
    id: "dose-extra",
    label: "Dose Extra",
    description: "Mais 50ml da bebida principal",
    priceCents: 500,
  },
  {
    id: "gelo-extra",
    label: "Gelo de Sabor Extra",
    description: "+1 pacote de gelo de sabor",
    priceCents: 150,
  },
  {
    id: "copo-extra",
    label: "Copo Térmico / Extra 700ml",
    description: "Copo extra reforçado para viagem",
    priceCents: 100,
  },
];

export const PRODUCTS: Product[] = [
  // 1. Copão 700ml — Whisky
  {
    id: "copao-chanceler-700",
    category: "copao-whisky",
    name: "Copão Chanceler 700ml",
    description: "Dose generosa de Chanceler + energético e gelo de sabor.",
    basePriceCents: 800,
    originalPriceCents: 1600,
    image: "/images/produtos/copao-chanceler-700.jpg",
    imageTone: "amber",
    customizationMode: "copao",
    volumeLabel: "700ml",
  },
  {
    id: "copao-passport-700",
    category: "copao-whisky",
    name: "Copão Passport 700ml",
    description: "Escolha entre Passport Scotch tradicional ou Passport Honey.",
    basePriceCents: 1100,
    originalPriceCents: 2200,
    image: "/images/produtos/copao-passport-700.jpg",
    imageTone: "amber",
    customizationMode: "copao",
    variantLabel: "Escolha o Whisky",
    variants: [
      { id: "scotch", label: "Passport Scotch", priceDeltaCents: 0 },
      { id: "honey", label: "Passport Honey", priceDeltaCents: 0 },
    ],
    volumeLabel: "700ml",
  },
  {
    id: "copao-white-horse-700",
    category: "copao-whisky",
    name: "Copão White Horse (Cavalo Branco) 700ml",
    description: "O clássico da noite paulista: dose caprichada + energético + gelo de sabor.",
    basePriceCents: 1200,
    originalPriceCents: 2400,
    image: "/images/produtos/copao-white-horse-700.jpg",
    imageTone: "amber",
    badge: "Mais Pedido",
    highlight: true,
    customizationMode: "copao",
    volumeLabel: "700ml",
  },
  {
    id: "copao-ballantines-700",
    category: "copao-whisky",
    name: "Copão Ballantine's 700ml",
    description: "Suave e equilibrado com energético gelado e gelo de sabor à escolha.",
    basePriceCents: 1300,
    originalPriceCents: 2600,
    image: "/images/produtos/copao-ballantines-700.jpg",
    imageTone: "amber",
    customizationMode: "copao",
    volumeLabel: "700ml",
  },
  {
    id: "copao-red-label-700",
    category: "copao-whisky",
    name: "Copão Red Label 700ml",
    description: "Johnnie Walker Red Label original, energético e gelo de sabor.",
    basePriceCents: 1400,
    originalPriceCents: 2800,
    image: "https://images.unsplash.com/photo-1527281400683-1aae777175f8?auto=format&fit=crop&w=800&q=80",
    imageTone: "amber",
    badge: "Favorito SP",
    highlight: true,
    customizationMode: "copao",
    volumeLabel: "700ml",
  },
  {
    id: "copao-jack-daniels-700",
    category: "copao-whisky",
    name: "Copão Jack Daniel's 700ml",
    description: "Escolha Tradicional, Honey, Apple ou Fire com energético e gelo.",
    basePriceCents: 1900,
    originalPriceCents: 3800,
    image: "/images/produtos/copao-jack-daniels-700.jpg",
    imageTone: "amber",
    badge: "Premium",
    highlight: true,
    customizationMode: "copao",
    variantLabel: "Escolha o sabor do Jack",
    variants: [
      { id: "tradicional", label: "Tradicional (Old No. 7)", priceDeltaCents: 0 },
      { id: "honey", label: "Jack Honey", priceDeltaCents: 0 },
      { id: "apple", label: "Jack Apple", priceDeltaCents: 0 },
      { id: "fire", label: "Jack Fire", priceDeltaCents: 0 },
    ],
    volumeLabel: "700ml",
  },
  {
    id: "copao-12-anos-700",
    category: "copao-whisky",
    name: "Copão Old Parr / Black Label / Buchanan's 700ml",
    description: "Linha 12 anos selecionada para quem exige copão top shelf.",
    basePriceCents: 2000,
    originalPriceCents: 4000,
    image: "/images/produtos/copao-12-anos-700.jpg",
    imageTone: "amber",
    badge: "Top Shelf",
    customizationMode: "copao",
    variantLabel: "Escolha o rótulo 12 anos",
    variants: [
      { id: "old-parr", label: "Old Parr 12 Anos", priceDeltaCents: 0 },
      { id: "black-label", label: "Black Label 12 Anos", priceDeltaCents: 0 },
      { id: "buchanans", label: "Buchanan's 12 Anos", priceDeltaCents: 0 },
    ],
    volumeLabel: "700ml",
  },

  // 2. Copão 700ml — Gin, Vodka & Especiais
  {
    id: "copao-gin-sabores-700",
    category: "copao-gin-vodka",
    name: "Copão Gin 700ml",
    description: "Gin Tradicional ou sabores tropicais com energético e gelo de sabor.",
    basePriceCents: 900,
    originalPriceCents: 1800,
    image: "/images/produtos/copao-gin-sabores-700.jpg",
    imageTone: "emerald",
    badge: "Refrescante",
    highlight: true,
    customizationMode: "copao",
    variantLabel: "Escolha o sabor do Gin",
    variants: [
      { id: "tradicional", label: "Tradicional", priceDeltaCents: 0 },
      { id: "melancia", label: "Melancia", priceDeltaCents: 0 },
      { id: "maca-verde", label: "Maçã Verde", priceDeltaCents: 0 },
      { id: "morango", label: "Morango", priceDeltaCents: 0 },
      { id: "frutas-amarelas", label: "Frutas Amarelas", priceDeltaCents: 0 },
      { id: "pessego-framboesa", label: "Pêssego com Framboesa", priceDeltaCents: 0 },
    ],
    volumeLabel: "700ml",
  },
  {
    id: "copao-gin-sevilla-700",
    category: "copao-gin-vodka",
    name: "Copão Gin Sevilla 700ml",
    description: "Toque cítrico marcante de laranja Sevilla com gelo e energético.",
    basePriceCents: 1100,
    originalPriceCents: 2200,
    image: "/images/produtos/copao-gin-sevilla-700.jpg",
    imageTone: "amber",
    customizationMode: "copao",
    volumeLabel: "700ml",
  },
  {
    id: "copao-askov-700",
    category: "copao-gin-vodka",
    name: "Copão Vodka Askov 700ml",
    description: "Tradicional ou sabores: escolha sua mistura favorita e aproveite.",
    basePriceCents: 700,
    originalPriceCents: 1400,
    image: "/images/produtos/copao-askov-700.jpg",
    imageTone: "cyan",
    customizationMode: "copao",
    variantLabel: "Escolha o sabor da Askov",
    variants: [
      { id: "tradicional", label: "Tradicional", priceDeltaCents: 0 },
      { id: "frutas-vermelhas", label: "Frutas Vermelhas", priceDeltaCents: 0 },
      { id: "maracuja", label: "Maracujá", priceDeltaCents: 0 },
      { id: "blueberry", label: "Blueberry", priceDeltaCents: 0 },
      { id: "limao", label: "Limão", priceDeltaCents: 0 },
    ],
    volumeLabel: "700ml",
  },
  {
    id: "copao-smirnoff-700",
    category: "copao-gin-vodka",
    name: "Copão Smirnoff 700ml",
    description: "Vodka Smirnoff triplamente destilada com energético e gelo de sabor.",
    basePriceCents: 1000,
    originalPriceCents: 2000,
    image: "/images/produtos/copao-smirnoff-700.jpg",
    imageTone: "cyan",
    customizationMode: "copao",
    volumeLabel: "700ml",
  },
  {
    id: "copao-absolut-700",
    category: "copao-gin-vodka",
    name: "Copão Absolut 700ml",
    description: "Vodka sueca premium, puro gelo e energético trincando.",
    basePriceCents: 1500,
    originalPriceCents: 3000,
    image: "/images/produtos/copao-absolut-700.jpg",
    imageTone: "cyan",
    badge: "Premium",
    customizationMode: "copao",
    volumeLabel: "700ml",
  },
  {
    id: "copao-bubbaloo-700",
    category: "copao-gin-vodka",
    name: "Copão Bubbaloo 700ml",
    description: "O queridinho doce e cremoso das adegas de São Paulo.",
    basePriceCents: 1100,
    originalPriceCents: 2200,
    image: "/images/produtos/copao-bubbaloo-700.jpg",
    imageTone: "rose",
    badge: "Tendência",
    highlight: true,
    customizationMode: "copao",
    variantLabel: "Escolha o sabor Bubbaloo",
    variants: [
      { id: "morango", label: "Morango", priceDeltaCents: 0 },
      { id: "uva", label: "Uva", priceDeltaCents: 0 },
      { id: "tutti-frutti", label: "Tutti-Frutti", priceDeltaCents: 0 },
    ],
    volumeLabel: "700ml",
  },
  {
    id: "copao-campari-laranja-500",
    category: "copao-gin-vodka",
    name: "Copão Campari com Laranja 500ml",
    description: "Amargor equilibrado com suco de laranja natural ou energético.",
    basePriceCents: 1100,
    originalPriceCents: 2200,
    image: "/images/produtos/copao-campari-laranja-500.jpg",
    imageTone: "rose",
    customizationMode: "copao",
    hasCampariOrangeOption: true,
    volumeLabel: "500ml",
  },
  {
    id: "chevette-500",
    category: "copao-gin-vodka",
    name: "Chevette 500ml",
    description: "Clássico drink de rolê: escolha Baunilha, Morango, Maracujá ou Melancia.",
    basePriceCents: 700,
    originalPriceCents: 1400,
    image: "/images/produtos/chevette-500.jpg",
    imageTone: "purple",
    customizationMode: "copao",
    variantLabel: "Escolha o sabor do Chevette",
    variants: [
      { id: "baunilha", label: "Baunilha", priceDeltaCents: 0 },
      { id: "morango", label: "Morango", priceDeltaCents: 0 },
      { id: "maracuja", label: "Maracujá", priceDeltaCents: 0 },
      { id: "melancia", label: "Melancia", priceDeltaCents: 0 },
    ],
    volumeLabel: "500ml",
  },

  // 3. Combos de Garrafa
  {
    id: "combo-passport-1l",
    category: "combos",
    name: "Combo Passport 1L",
    description: "1 Garrafa Passport 1L + Energético + 5 Gelos de Sabor + 4 Copos 700ml.",
    basePriceCents: 4500,
    originalPriceCents: 9000,
    image: "/images/produtos/combo-passport-1l.jpg",
    imageTone: "amber",
    customizationMode: "combo",
    variantLabel: "Escolha o Passport",
    variants: [
      { id: "scotch", label: "Passport Scotch 1L", priceDeltaCents: 0 },
      { id: "honey", label: "Passport Honey 1L", priceDeltaCents: 0 },
    ],
    volumeLabel: "1L",
  },
  {
    id: "combo-white-horse-1l",
    category: "combos",
    name: "Combo White Horse 1L",
    description: "1 Garrafa White Horse 1L + Energético + 5 Gelos de Sabor + 4 Copos 700ml.",
    basePriceCents: 5500,
    originalPriceCents: 11000,
    image: "/images/produtos/combo-white-horse-1l.jpg",
    imageTone: "amber",
    badge: "Mais Vendido",
    highlight: true,
    customizationMode: "combo",
    volumeLabel: "1L",
  },
  {
    id: "combo-red-label-1l",
    category: "combos",
    name: "Combo Red Label 1L",
    description: "1 Garrafa Red Label 1L + Energético + 5 Gelos de Sabor + 4 Copos 700ml.",
    basePriceCents: 6990,
    originalPriceCents: 14000,
    image: "/images/produtos/combo-red-label-1l.jpg",
    imageTone: "amber",
    badge: "Promo",
    highlight: true,
    customizationMode: "combo",
    volumeLabel: "1L",
  },
  {
    id: "combo-jack-daniels-1l",
    category: "combos",
    name: "Combo Jack Daniel's 1L",
    description: "1 Garrafa Jack Daniel's 1L + Energético + 5 Gelos de Sabor + 4 Copos 700ml.",
    basePriceCents: 9500,
    originalPriceCents: 19000,
    image: "/images/produtos/combo-jack-daniels-1l.jpg",
    imageTone: "amber",
    badge: "Premium",
    customizationMode: "combo",
    variantLabel: "Escolha o Jack Daniel's",
    variants: [
      { id: "tradicional", label: "Tradicional", priceDeltaCents: 0 },
      { id: "honey", label: "Jack Honey", priceDeltaCents: 0 },
      { id: "apple", label: "Jack Apple", priceDeltaCents: 0 },
    ],
    volumeLabel: "1L",
  },
  {
    id: "combo-buchanans-oldparr-1l",
    category: "combos",
    name: "Combo Buchanan's / Old Parr 1L",
    description: "1 Garrafa 12 Anos 1L + Energético + 5 Gelos de Sabor + 4 Copos 700ml.",
    basePriceCents: 9990,
    originalPriceCents: 20000,
    image: "/images/produtos/combo-buchanans-oldparr-1l.jpg",
    imageTone: "amber",
    badge: "Top Shelf",
    customizationMode: "combo",
    variantLabel: "Escolha o rótulo",
    variants: [
      { id: "buchanans", label: "Buchanan's 12 Anos 1L", priceDeltaCents: 0 },
      { id: "old-parr", label: "Old Parr 12 Anos 1L", priceDeltaCents: 0 },
    ],
    volumeLabel: "1L",
  },
  {
    id: "combo-smirnoff-998",
    category: "combos",
    name: "Combo Smirnoff 998ml",
    description: "1 Garrafa Smirnoff 998ml + Energético + 5 Gelos de Sabor + 4 Copos 700ml.",
    basePriceCents: 4500,
    originalPriceCents: 9000,
    image: "/images/produtos/combo-smirnoff-998.jpg",
    imageTone: "cyan",
    badge: "Custo-Benefício",
    customizationMode: "combo",
    volumeLabel: "998ml",
  },
  {
    id: "combo-absolut-1l",
    category: "combos",
    name: "Combo Absolut 1L",
    description: "1 Garrafa Absolut 1L + Energético + 5 Gelos de Sabor + 4 Copos 700ml.",
    basePriceCents: 7500,
    originalPriceCents: 15000,
    image: "/images/produtos/combo-absolut-1l.jpg",
    imageTone: "cyan",
    customizationMode: "combo",
    volumeLabel: "1L",
  },
  {
    id: "combo-gin-premium-750",
    category: "combos",
    name: "Combo Gin Tanqueray ou Beefeater 750ml",
    description: "1 Garrafa 750ml + Energético + 5 Gelos de Sabor + 4 Copos 700ml.",
    basePriceCents: 8500,
    originalPriceCents: 17000,
    image: "/images/produtos/combo-gin-premium-750.jpg",
    imageTone: "emerald",
    badge: "Gin Lovers",
    customizationMode: "combo",
    variantLabel: "Escolha o Gin",
    variants: [
      { id: "tanqueray", label: "Tanqueray London Dry", priceDeltaCents: 0 },
      { id: "beefeater-dry", label: "Beefeater London Dry", priceDeltaCents: 0 },
      { id: "beefeater-pink", label: "Beefeater Pink", priceDeltaCents: 0 },
    ],
    volumeLabel: "750ml",
  },

  // 4. Cervejas Geladas
  {
    id: "heineken-ln-330",
    category: "cervejas",
    name: "Heineken Long Neck 330ml",
    description: "Entregue estupidamente gelada. Unidade ou pack c/ 6.",
    basePriceCents: 450,
    originalPriceCents: 800,
    image: "/images/produtos/heineken-ln-330.jpg",
    imageTone: "emerald",
    badge: "Geladíssima",
    highlight: true,
    customizationMode: "variant",
    variantLabel: "Escolha a embalagem",
    variants: [
      { id: "un", label: "Unidade 330ml", priceDeltaCents: 0, priceOverrideCents: 450 },
      { id: "pack-6", label: "Pack c/ 6 Long Neck", priceDeltaCents: 0, priceOverrideCents: 2490 },
    ],
  },
  {
    id: "corona-ln-330",
    category: "cervejas",
    name: "Corona Long Neck 330ml",
    description: "Leve e refrescante — vai bem com limão. Unidade ou pack c/ 6.",
    basePriceCents: 490,
    originalPriceCents: 900,
    image: "/images/produtos/corona-ln-330.jpg",
    imageTone: "amber",
    customizationMode: "variant",
    variantLabel: "Escolha a embalagem",
    variants: [
      { id: "un", label: "Unidade 330ml", priceDeltaCents: 0, priceOverrideCents: 490 },
      { id: "pack-6", label: "Pack c/ 6 Long Neck", priceDeltaCents: 0, priceOverrideCents: 2790 },
    ],
  },
  {
    id: "original-269",
    category: "cervejas",
    name: "Original 269ml",
    description: "Lata trincando de gelada. Unidade ou fardinho c/ 12.",
    basePriceCents: 250,
    originalPriceCents: 500,
    image: "/images/produtos/original-269.jpg",
    imageTone: "amber",
    customizationMode: "variant",
    variantLabel: "Escolha a embalagem",
    variants: [
      { id: "un", label: "Unidade 269ml", priceDeltaCents: 0, priceOverrideCents: 250 },
      { id: "pack-12", label: "Pack c/ 12 latas", priceDeltaCents: 0, priceOverrideCents: 2790 },
    ],
  },
  {
    id: "brahma-duplo-malte-350",
    category: "cervejas",
    name: "Brahma Duplo Malte 350ml",
    description: "Cremosa e encorpada, pronta pro churrasco ou esquenta.",
    basePriceCents: 280,
    originalPriceCents: 500,
    image: "/images/produtos/brahma-duplo-malte-350.jpg",
    imageTone: "amber",
    customizationMode: "variant",
    variantLabel: "Escolha a embalagem",
    variants: [
      { id: "un", label: "Unidade 350ml", priceDeltaCents: 0, priceOverrideCents: 280 },
      { id: "pack-12", label: "Pack c/ 12 latas", priceDeltaCents: 0, priceOverrideCents: 2990 },
    ],
  },

  // 5. Energéticos, Gelos de Sabor & Conveniência
  {
    id: "red-bull-250",
    category: "conveniencia",
    name: "Red Bull 250ml",
    description: "Gelado! Tradicional, Tropical, Melancia, Melão ou Pitaya.",
    basePriceCents: 600,
    originalPriceCents: 1100,
    image: "/images/produtos/red-bull-250.jpg",
    imageTone: "cyan",
    customizationMode: "variant",
    variantLabel: "Escolha o sabor",
    variants: [
      { id: "tradicional", label: "Tradicional", priceDeltaCents: 0 },
      { id: "tropical", label: "Tropical", priceDeltaCents: 0 },
      { id: "melancia", label: "Melancia", priceDeltaCents: 0 },
      { id: "melao", label: "Melão", priceDeltaCents: 0 },
      { id: "pitaya", label: "Pitaya", priceDeltaCents: 0 },
    ],
  },
  {
    id: "monster-473",
    category: "conveniencia",
    name: "Monster 473ml",
    description: "Lata grande trincando — escolha seu sabor favorito.",
    basePriceCents: 700,
    originalPriceCents: 1200,
    image: "/images/produtos/monster-473.jpg",
    imageTone: "emerald",
    customizationMode: "variant",
    variantLabel: "Escolha o sabor",
    variants: [
      { id: "tradicional", label: "Tradicional", priceDeltaCents: 0 },
      { id: "mango-loco", label: "Mango Loco", priceDeltaCents: 0 },
      { id: "ultra", label: "Ultra (Zero Açúcar)", priceDeltaCents: 0 },
    ],
  },
  {
    id: "baly-2l",
    category: "conveniencia",
    name: "Baly 2L",
    description: "Garrafa de 2 litros ideal para combos e resenhas.",
    basePriceCents: 750,
    originalPriceCents: 1400,
    image: "/images/produtos/baly-2l.jpg",
    imageTone: "amber",
    customizationMode: "variant",
    variantLabel: "Escolha o sabor",
    variants: [
      { id: "tradicional", label: "Tradicional", priceDeltaCents: 0 },
      { id: "melancia", label: "Melancia", priceDeltaCents: 0 },
      { id: "tropical", label: "Tropical", priceDeltaCents: 0 },
      { id: "maca-verde", label: "Maçã Verde", priceDeltaCents: 0 },
    ],
  },
  {
    id: "gelo-de-sabor",
    category: "conveniencia",
    name: "Gelo de Sabor",
    description: "Pacote individual de gelo saborizado para turbinar seu drink.",
    basePriceCents: 200,
    originalPriceCents: 400,
    image: "/images/produtos/gelo-de-sabor.jpg",
    imageTone: "purple",
    customizationMode: "variant",
    variantLabel: "Escolha o sabor",
    variants: [
      { id: "coco", label: "Coco", priceDeltaCents: 0 },
      { id: "melancia", label: "Melancia", priceDeltaCents: 0 },
      { id: "maca-verde", label: "Maçã Verde", priceDeltaCents: 0 },
      { id: "maracuja", label: "Maracujá", priceDeltaCents: 0 },
      { id: "morango", label: "Morango", priceDeltaCents: 0 },
    ],
  },
  {
    id: "agua-sem-gas",
    category: "conveniencia",
    name: "Água Mineral sem Gás 500ml",
    description: "Gelada para hidratar entre um copão e outro.",
    basePriceCents: 200,
    originalPriceCents: 400,
    image: "/images/produtos/agua-sem-gas.jpg",
    imageTone: "cyan",
    customizationMode: "none",
  },
  {
    id: "agua-com-gas",
    category: "conveniencia",
    name: "Água Mineral com Gás 500ml",
    description: "Bem gelada e refrescante.",
    basePriceCents: 250,
    originalPriceCents: 450,
    image: "/images/produtos/agua-com-gas.jpg",
    imageTone: "cyan",
    customizationMode: "none",
  },
  {
    id: "coca-cola-2l",
    category: "conveniencia",
    name: "Coca-Cola 2L",
    description: "Original e gelada, perfeita para dividir.",
    basePriceCents: 650,
    originalPriceCents: 1200,
    image: "/images/produtos/coca-cola-2l.jpg",
    imageTone: "rose",
    customizationMode: "none",
  },
  {
    id: "schweppes-citrus",
    category: "conveniencia",
    name: "Schweppes Citrus 1,5L",
    description: "Excelente para drinks de gin, vodka ou pura.",
    basePriceCents: 550,
    originalPriceCents: 1100,
    image: "/images/produtos/schweppes-citrus.jpg",
    imageTone: "emerald",
    customizationMode: "none",
  },
];

export function getEnergyOptionsForProduct(product: Product): CustomizationOption[] {
  if (product.customizationMode === "combo") {
    return COMBO_ENERGY_OPTIONS;
  }
  if (product.customizationMode === "copao") {
    if (product.hasCampariOrangeOption) {
      return [CAMPARI_MIXER_OPTION, ...COPAO_ENERGY_OPTIONS];
    }
    return COPAO_ENERGY_OPTIONS;
  }
  return [];
}

export function getProductById(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

export interface IncomingCartItemPayload {
  productId: string;
  quantity: number;
  variantId?: string | null;
  energyOptionId?: string | null;
  energySubFlavor?: string | null;
  iceOptionId?: string | null;
  addonIds?: string[] | null;
  notes?: string | null;
}

export interface ValidatedOrderItem {
  productId: string;
  productName: string;
  category: string;
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
  flavorVariant: string | null;
  energyDrink: string | null;
  iceFlavor: string | null;
  addonsJson: string | null;
  notes: string | null;
}

export interface ValidationResult {
  items: ValidatedOrderItem[];
  subtotalCents: number;
  deliveryFeeCents: number;
  totalCents: number;
}

/**
 * Server-authoritative item validation and price calculation.
 * Never trusts client-provided prices or totals.
 */
export function calculateValidatedItems(
  rawItems: IncomingCartItemPayload[]
): { ok: true; data: ValidationResult } | { ok: false; error: string } {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { ok: false, error: "Sua sacola está vazia." };
  }

  if (rawItems.length > 50) {
    return { ok: false, error: "Limite de itens diferentes por pedido excedido." };
  }

  const validated: ValidatedOrderItem[] = [];
  let subtotalCents = 0;

  for (const raw of rawItems) {
    const product = getProductById(raw?.productId);
    if (!product) {
      return { ok: false, error: `Produto inválido: ${raw?.productId || "desconhecido"}` };
    }

    const quantity = Math.floor(Number(raw.quantity));
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > 50) {
      return { ok: false, error: `Quantidade inválida para ${product.name}.` };
    }

    let unitPriceCents = product.basePriceCents;
    let flavorVariant: string | null = null;

    if (product.variants && product.variants.length > 0) {
      const selectedVariant =
        product.variants.find((v) => v.id === raw.variantId) ?? product.variants[0];
      if (typeof selectedVariant.priceOverrideCents === "number") {
        unitPriceCents = selectedVariant.priceOverrideCents;
      } else {
        unitPriceCents += selectedVariant.priceDeltaCents;
      }
      flavorVariant = selectedVariant.label;
    }

    let energyDrink: string | null = null;
    let iceFlavor: string | null = null;
    let addonsJson: string | null = null;

    if (product.customizationMode === "copao" || product.customizationMode === "combo") {
      const energyOptions = getEnergyOptionsForProduct(product);
      const selectedEnergy = energyOptions.find((e) => e.id === raw.energyOptionId);
      if (!selectedEnergy) {
        return {
          ok: false,
          error: `Escolha o energético obrigatório para ${product.name}.`,
        };
      }
      unitPriceCents += selectedEnergy.priceCents;

      let energyLabel = selectedEnergy.label;
      if (
        selectedEnergy.subFlavors &&
        selectedEnergy.subFlavors.length > 0 &&
        raw.energySubFlavor &&
        selectedEnergy.subFlavors.includes(raw.energySubFlavor)
      ) {
        energyLabel = `${selectedEnergy.label.replace(/ 250ml| 473ml| 2L/g, "")} (${raw.energySubFlavor})`;
      }
      energyDrink = energyLabel;

      const selectedIce = ICE_FLAVOR_OPTIONS.find((i) => i.id === raw.iceOptionId);
      if (!selectedIce) {
        return {
          ok: false,
          error: `Escolha o gelo de sabor obrigatório para ${product.name}.`,
        };
      }
      unitPriceCents += selectedIce.priceCents;
      iceFlavor = selectedIce.label;

      if (Array.isArray(raw.addonIds) && raw.addonIds.length > 0) {
        const uniqueAddonIds = [...new Set(raw.addonIds)];
        const pickedAddons: { id: string; label: string; priceCents: number }[] = [];
        for (const addonId of uniqueAddonIds) {
          const addon = ADDON_OPTIONS.find((a) => a.id === addonId);
          if (addon) {
            unitPriceCents += addon.priceCents;
            pickedAddons.push({
              id: addon.id,
              label: addon.label,
              priceCents: addon.priceCents,
            });
          }
        }
        if (pickedAddons.length > 0) {
          addonsJson = JSON.stringify(pickedAddons);
        }
      }
    }

    const sanitizedNotes =
      typeof raw.notes === "string" && raw.notes.trim().length > 0
        ? raw.notes.trim().slice(0, 200)
        : null;

    const totalPriceCents = unitPriceCents * quantity;
    subtotalCents += totalPriceCents;

    validated.push({
      productId: product.id,
      productName: product.name,
      category: product.category,
      quantity,
      unitPriceCents,
      totalPriceCents,
      flavorVariant,
      energyDrink,
      iceFlavor,
      addonsJson,
      notes: sanitizedNotes,
    });
  }

  return {
    ok: true,
    data: {
      items: validated,
      subtotalCents,
      deliveryFeeCents: 0, // Frete Grátis em São Paulo - Capital
      totalCents: subtotalCents,
    },
  };
}
