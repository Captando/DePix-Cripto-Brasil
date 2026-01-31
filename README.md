# Cripto - Plataforma PIX → Crypto

Plataforma para conversão de PIX para criptomoedas (USDT e BTC Lightning).

## Stack

- **Backend**: Node.js + Express + TypeScript
- **Frontend**: React + TypeScript + Vite + TailwindCSS
- **Banco de Dados**: PostgreSQL + Prisma ORM
- **Filas**: Redis + Bull
- **PIX**: Asaas API
- **Lightning**: OpenNode API
- **USDT**: Binance API

## Requisitos

- Node.js 18+
- Docker e Docker Compose
- Conta Asaas (sandbox para testes)

## Instalação

### 1. Clonar e configurar

```bash
git clone <repo>
cd Cripto
```

### 2. Subir containers (PostgreSQL + Redis)

```bash
docker-compose up -d
```

### 3. Backend

```bash
cd backend

# Instalar dependências
npm install

# Configurar variáveis de ambiente
cp .env.example .env
# Editar .env com suas credenciais

# Gerar Prisma Client
npx prisma generate

# Rodar migrations
npx prisma migrate dev --name init

# Iniciar servidor (porta 3000)
npm run dev
```

### 4. Frontend

```bash
cd frontend

# Instalar dependências
npm install

# Iniciar dev server (porta 5173)
npm run dev
```

## Configuração

### Asaas (PIX)

1. Criar conta em [sandbox.asaas.com](https://sandbox.asaas.com)
2. Gerar API Key em Configurações → Integrações
3. Configurar webhook URL: `https://seu-dominio/api/pix/webhook/asaas`
4. Atualizar `.env` com `ASAAS_API_KEY`

### OpenNode (Lightning) - Opcional

1. Criar conta em [opennode.com](https://www.opennode.com)
2. Gerar API Key
3. Atualizar `.env` com `OPENNODE_API_KEY`

### Binance (USDT) - Opcional

1. Criar API Key em [binance.com](https://www.binance.com)
2. Habilitar permissão de saque
3. Configurar whitelist de IPs
4. Atualizar `.env` com `BINANCE_API_KEY` e `BINANCE_API_SECRET`

> **Nota**: Sem as chaves de OpenNode/Binance, o sistema usa mocks para desenvolvimento.

## API Endpoints

### Públicos

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/health` | Health check |
| GET | `/api/quotes/current` | Cotações atuais |
| POST | `/api/quotes/preview` | Preview de conversão |
| POST | `/api/users/register` | Cadastro de usuário |
| POST | `/api/users/login` | Login |

### Autenticados (Bearer Token)

| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/api/users/profile` | Perfil do usuário |
| POST | `/api/transactions` | Criar transação |
| GET | `/api/transactions` | Listar transações |
| GET | `/api/transactions/:id` | Detalhe da transação |

### Webhooks

| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/api/pix/webhook/asaas` | Webhook de confirmação Asaas |

## Fluxo de Conversão

```
1. Usuário informa valor (BRL) e destino (Lightning invoice ou endereço USDT)
2. Sistema calcula cotação com spread e mostra preview
3. Usuário confirma → Sistema gera QR Code PIX via Asaas
4. Usuário paga PIX → Webhook confirma pagamento
5. Sistema envia crypto para destino
6. Transação marcada como completa
```

## Estrutura do Projeto

```
Cripto/
├── docker-compose.yml
├── README.md
├── backend/
│   ├── prisma/
│   │   └── schema.prisma
│   └── src/
│       ├── config/
│       ├── common/
│       │   ├── errors/
│       │   ├── middleware/
│       │   └── utils/
│       ├── modules/
│       │   ├── quotes/
│       │   ├── users/
│       │   ├── transactions/
│       │   ├── pix/
│       │   ├── lightning/
│       │   └── usdt/
│       ├── jobs/
│       └── index.ts
└── frontend/
    └── src/
        ├── components/
        ├── pages/
        ├── hooks/
        ├── services/
        └── store/
```

## Limites (sem KYC)

- Diário: R$ 1.000
- Mensal: R$ 5.000

## Redes Suportadas

### BTC
- Lightning Network

### USDT
- TRC20 (Tron)
- BEP20 (BNB Smart Chain)
- Polygon
- ERC20 (Ethereum)

## Scripts

### Backend

```bash
npm run dev      # Desenvolvimento com hot reload
npm run build    # Build para produção
npm run start    # Rodar build de produção
npm run db:studio # Abrir Prisma Studio
```

### Frontend

```bash
npm run dev      # Desenvolvimento
npm run build    # Build para produção
npm run preview  # Preview do build
```

## Licença

MIT
