# Adega 011 — Copão Express SP

Loja virtual / cardápio digital completo de **Adega e Delivery de Copão** com operação em **São Paulo - Capital**, **Frete Grátis**, checkout integrado à **MisticPay** (apenas **Pix** e **Cartão de Crédito**), **notificação automática pós-venda** e **painel em tempo real (`/admin/pedidos`)**.

## Stack
- **Next.js (App Router)** + **TypeScript**
- **Tailwind CSS** + **Lucide React**
- **Prisma ORM** + **SQLite** (pronto para migrar para PostgreSQL/Supabase)
- **MisticPay API** (Pix + Cartão de Crédito + Webhooks)
- **ViaCEP** para preenchimento automático de endereço e validação de São Paulo - Capital

---

## Como rodar localmente

1. Instale as dependências:
```bash
npm install
```

2. Crie o arquivo `.env` a partir do `.env.example` (já existe um `.env` pronto para testes locais):
```bash
cp .env.example .env
```

3. Crie/sincronize o banco SQLite e gere o client Prisma:
```bash
npx prisma db push
npx prisma generate
```

4. Inicie em desenvolvimento:
```bash
npm run dev
```

Acesse:
- **Loja / Cardápio:** http://localhost:3000
- **Painel de Pedidos:** http://localhost:3000/admin/pedidos (senha padrão: `adega011admin`, definida em `ADMIN_PASSWORD`)

> **Modo demonstração:** Por padrão, `MISTICPAY_DEMO_MODE="true"` gera um QR Code Pix real localmente (com botão *"Simular Pagamento Pix Confirmado"*) e aprova cartões de teste (cartão terminado em `0000` simula recusa). Assim você consegue testar todo o fluxo ponta a ponta antes de colocar suas chaves reais.

---

## Configurando a MisticPay (Produção)

1. Acesse o painel da **MisticPay** → **API → Chaves de Acesso**.
2. Preencha no `.env`:
```env
MISTICPAY_API_URL="https://api.misticpay.com"
MISTICPAY_API_KEY="sua_client_id_ou_public_key"
MISTICPAY_SECRET_KEY="sua_client_secret"
MISTICPAY_WEBHOOK_SECRET="um_segredo_forte_aqui"
MISTICPAY_CARD_ENDPOINT="/api/transactions/card"
MISTICPAY_DEMO_MODE="false"
NEXT_PUBLIC_APP_URL="https://seu-dominio.com.br"
```
3. **Webhook:** No painel da MisticPay, configure a URL de depósito/transação apontando para:
```text
https://seu-dominio.com.br/api/webhooks/misticpay?secret=SEU_MISTICPAY_WEBHOOK_SECRET
```
> O sistema também aceita assinatura via header `x-misticpay-signature` (HMAC-SHA256) ou `x-webhook-secret`. Além disso, cada cobrança Pix envia `projectWebhook` automaticamente quando `NEXT_PUBLIC_APP_URL` é um domínio público (não-localhost).

4. **Validação de preços no servidor:** Todos os valores são recalculados em `src/data/catalog.ts` na API antes de gerar a cobrança na MisticPay. Nenhum número de cartão ou CVV é armazenado no banco (apenas bandeira e últimos 4 dígitos).

---

## Ativando Notificação Automática Pós-Venda

Assim que o pagamento é confirmado (via webhook da MisticPay ou aprovação do cartão), `src/lib/notifications.ts` dispara um alerta formatado com **número do pedido, itens e montagem exata do copão, observações, link direto do WhatsApp (`wa.me/55...`), endereço completo, link do Google Maps e valor pago**.

Você pode ativar **um ou mais canais** simultaneamente no `.env`:

### 1. WhatsApp via Evolution API
```env
WHATSAPP_PROVIDER="evolution"
EVOLUTION_API_URL="https://sua-evolution-api.com"
EVOLUTION_API_KEY="sua_api_key"
EVOLUTION_INSTANCE="nome_da_instancia"
WHATSAPP_ADMIN_PHONE="5511999999999"
```

### 2. WhatsApp via Z-API
```env
WHATSAPP_PROVIDER="zapi"
ZAPI_INSTANCE_ID="seu_instance_id"
ZAPI_TOKEN="seu_token"
ZAPI_CLIENT_TOKEN="seu_client_token"
WHATSAPP_ADMIN_PHONE="5511999999999"
```

### 3. Telegram Bot
```env
TELEGRAM_BOT_TOKEN="123456:ABC-DEF..."
TELEGRAM_CHAT_ID="-1001234567890"
```

### 4. Discord ou Webhook Genérico
```env
DISCORD_WEBHOOK_URL="https://discord.com/api/webhooks/..."
GENERIC_WEBHOOK_URL="https://seu-n8n-ou-make.com/webhook/pedido"
```

---

## Configurações Extras

- **Permitir pedidos fora de São Paulo - Capital:** defina `NEXT_PUBLIC_ALLOW_OUTSIDE_SP="true"` no `.env` (por padrão é `"false"`, exibindo aviso e bloqueando CEPs fora da capital).
- **Senha do painel `/admin/pedidos`:** altere `ADMIN_PASSWORD` no `.env`.
- **Fila ao vivo:** o painel atualiza automaticamente a cada 5 segundos, exibe KPIs do dia, tags coloridas com a montagem de cada copão/combo, observações em destaque amarelo, botões para **Copiar Endereço**, abrir no **Google Maps / Waze**, chamar o cliente no **WhatsApp** e avançar o status: `PAGO (Preparar)` → `Em Preparo` → `Saiu para Entrega` → `Entregue`.
