export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function formatOrderNumber(id: number): string {
  return `#${1000 + id}`;
}

export function digitsOnly(value: string): string {
  return (value || "").replace(/\D/g, "");
}

export function maskWhatsApp(value: string): string {
  const d = digitsOnly(value).slice(0, 11);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function maskCEP(value: string): string {
  const d = digitsOnly(value).slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

export function maskCPF(value: string): string {
  const d = digitsOnly(value).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function maskCardNumber(value: string): string {
  const d = digitsOnly(value).slice(0, 16);
  return d.replace(/(\d{4})(?=\d)/g, "$1 ").trim();
}

export function maskCardExpiry(value: string): string {
  const d = digitsOnly(value).slice(0, 4);
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}/${d.slice(2)}`;
}

export function detectCardBrand(cardNumber: string): string {
  const d = digitsOnly(cardNumber);
  if (/^4/.test(d)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(d)) return "Mastercard";
  if (/^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/.test(d))
    return "Elo";
  if (/^3[47]/.test(d)) return "Amex";
  if (/^(606282|3841)/.test(d)) return "Hipercard";
  return "Cartão";
}

export function isValidCPF(cpf: string): boolean {
  const d = digitsOnly(cpf);
  if (d.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(d)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(d[i]) * (10 - i);
  }
  let remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  if (remainder !== Number(d[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += Number(d[i]) * (11 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10) remainder = 0;
  return remainder === Number(d[10]);
}

function normalizeCity(value: string): string {
  return (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function isSaoPauloCapital(city: string, state: string, cep?: string): boolean {
  const uf = (state || "").trim().toUpperCase();
  const normalizedCity = normalizeCity(city);
  const cepDigits = digitsOnly(cep || "");

  if (uf === "SP" && normalizedCity === "sao paulo") {
    return true;
  }

  // Fallback by CEP range for São Paulo Capital (01000-000 to 05999-999 and 08000-000 to 08499-999)
  if (cepDigits.length === 8 && !normalizedCity) {
    const prefix = Number(cepDigits.slice(0, 5));
    return (prefix >= 1000 && prefix <= 5999) || (prefix >= 8000 && prefix <= 8499);
  }

  return false;
}

export function buildWhatsAppLink(phone: string, text?: string): string {
  let d = digitsOnly(phone);
  if (d.length === 10 || d.length === 11) {
    d = `55${d}`;
  }
  const base = `https://wa.me/${d}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function buildFullAddressString(order: {
  street: string;
  number: string;
  complement?: string | null;
  neighborhood: string;
  city: string;
  state: string;
  cep: string;
}): string {
  const parts = [
    `${order.street}, ${order.number}`,
    order.complement ? order.complement : null,
    order.neighborhood,
    `${order.city} - ${order.state}`,
    `CEP ${maskCEP(order.cep)}`,
  ].filter(Boolean);
  return parts.join(", ");
}

export function buildGoogleMapsLink(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export function buildWazeLink(address: string): string {
  return `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`;
}

export function formatSPDateTime(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return date.toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatElapsedTime(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffMin = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (diffMin < 1) return "agora";
  if (diffMin < 60) return `há ${diffMin} min`;
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return m > 0 ? `há ${h}h ${m}m` : `há ${h}h`;
}
