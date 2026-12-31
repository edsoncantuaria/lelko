# Razio

Escritório de contabilidade por competência: clientes por regime tributário, obrigações e vencimentos, documentos, tarefas, honorários com recibo, certidões e certificados digitais.

[English](README.md) · **[Português](README.pt-BR.md)** · [Español](README.es.md)

<p align="center"><img src="docs/assets/logo.svg" width="72" alt="Razio"></p>

![Landing](capturas/landing-1440.png)
![Prova por regime](capturas/landing-prova-1440.png)
![Mesa de competência](capturas/sistema-mesa-1440.png)
![Honorários](capturas/sistema-honorarios-1440.png)
<p><img src="capturas/sistema-mesa-390.png" width="260" alt="Mesa 390"> <img src="capturas/landing-390.png" width="260" alt="Landing 390"></p>

| Clientes | Calendário | Relatório |
| --- | --- | --- |
| <img src="capturas/sistema-clientes-1440.png" alt="Clientes" width="280"> | <img src="capturas/sistema-calendario-1440.png" alt="Calendário" width="280"> | <img src="capturas/sistema-relatorio-1440.png" alt="Relatório" width="280"> |

| Login | Planos |
| --- | --- |
| <img src="capturas/login-1440.png" alt="Login" width="440"> | <img src="capturas/landing-planos-1440.png" alt="Planos" width="440"> |

<p><img src="capturas/sistema-clientes-390.png" width="260" alt="Clientes 390"> <img src="capturas/sistema-calendario-390.png" width="260" alt="Calendário 390"></p>

## O que faz

- **Mesa de competência**: obrigações do mês escolhido (DAS, DCTFWeb, eSocial, EFD, SPED, DEFIS e outras) geradas por regime (MEI, Simples, Presumido, Real) sem duplicar; iniciar, entregar com protocolo, remarcar vencimento, dispensar, cancelar e reabrir.
- **Clientes** com logo, CNPJ/CPF, responsável e ficha em gaveta que reúne obrigações, tarefas, honorário, documentos e validades.
- **Tarefas** com checklist, remarcar, concluir e cancelar (cancelada sai das contagens de aberta e atraso).
- **Documentos** por cliente, categoria e competência, com download.
- **Honorários**: contrato mensal, geração por competência, recebimento parcial, **recibo** imprimível/baixável, cancelamento de cobrança sem apagar o que já foi recebido e reajuste.
- **Certidões e certificados**: validade com alerta; só metadados do certificado, nunca arquivo nem senha.
- **Relatório e exportação**: entregas por cliente e responsável, CSV por área e backup JSON (opcionalmente com anexos).
- **Calendário** de vencimentos, **plano** com cobrança Pix, Stripe ou Mercado Pago, equipe com papéis.
- Interface em português, inglês e espanhol (seletor por bandeira), componentes próprios sem UI nativa, barra inferior no celular.

## O que não é

- Não transmite obrigações a sistemas do governo: gera a lista mensal a partir do catálogo de regimes e acompanha vencimento, protocolo de entrega, dispensa e cancelamento.
- Não guarda arquivo nem senha de certificado: só metadados e validade, com alerta nos últimos 30 dias.
- Sem SMTP ou provedor de pagamento configurado, a operação responde com erro claro; não existe modo de mentira.
- Pix, Stripe e Mercado Pago são usados na cobrança do plano do Razio; os honorários dos clientes são registrados no app como recebimento parcial e emitem recibo.

## Tecnologia

Angular 20 · Hono · TypeScript · node:sqlite · Zod · Nodemailer · Lucide Angular · Vitest · Playwright.

- **Servidor** (`src/`): o Hono serve as rotas `/api` e a interface Angular compilada em `dist-web/browser`; os dados ficam num único arquivo SQLite via `node:sqlite` (WAL, chaves estrangeiras), com validação Zod, cookie de sessão, recibo em HTML e exportação CSV e JSON.
- **Interface** (`web/src/app/`): componentes Angular 20 standalone com store central, controles próprios (combobox, calendário, seletor de arquivo, diálogos, menu e toast), mensagens de idioma em português, inglês e espanhol (`core/i18n`).
- **Catálogo compartilhado** (`src/catalog.ts`): os modelos de obrigação por regime são usados pelo servidor e pela prova por regime da landing, para a simulação não divergir do produto.

## Identidade

Neutros frios claros e superfícies brancas com texto grafite; esmeralda `#0E7A5F` só na ação primária, no item ativo e no carimbo; Manrope nos títulos e na interface, JetBrains Mono em rótulos e metadados; ícones Lucide, com um check sobre a base de um carimbo em quadrado esmeralda como marca.

## Como rodar

Node.js 22.5 ou mais novo.

```bash
npm ci
npm run build
npm start          # http://localhost:4173
```

Dados fictícios rotulados, só para conhecer (nunca por padrão): `SEED_DEMO=1 npm start` (usuário `capturas@lelko.example.com`, senha em `src/seed.ts`).

## Configuração e produção

Copie `.env.example`. Em produção:

| Variável | Para quê |
| --- | --- |
| `NODE_ENV=production` | Trava a demonstração: `SEED_DEMO` é ignorado sem `ALLOW_DEMO_SEED=1` |
| `ALLOW_DEMO_SEED` | Libera explicitamente a demonstração rotulada com `NODE_ENV=production`; deixe vazio em produção |
| `PORT`, `DATABASE_PATH`, `APP_URL` | Porta, arquivo SQLite (disco persistente) e URL pública dos links de recuperação |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Recuperação de senha e lembretes |
| `PIX_KEY`, `PIX_CITY` | Cobrança do plano por Pix |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe (`/api/webhooks/stripe`; assine os eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`) |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | Mercado Pago (`/api/webhooks/mercadopago`) |

Sem SMTP ou provedor configurado, a operação responde com erro claro; não existe modo de mentira.

## Verificação

```bash
npm run check      # tipos, lint e formatação
npm test           # Vitest: API, jornada entre telas e idiomas
npm run test:e2e   # Playwright: landing, fluxo com dado criado na tela, relogar, isolamento e 390
npm run build
npm run screenshots
```

## API e webhooks

- Saúde: `GET /api/health`. Sessão: cookie `lelko_session` (httpOnly, 30 dias; Secure quando `APP_URL` começa com `https://`).
- Acesso: `POST /api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/forgot`, `/api/auth/reset`.
- Rotas do app em `/api` para clientes, obrigações, tarefas, documentos, certidões, certificados, honorários, recibos, relatório, exportações, equipe e plano; toda consulta é restrita ao escritório da sessão.
- Recibo: `GET /api/fees/payments/:id/receipt` devolve HTML autônomo para imprimir; `?download=1` envia como anexo.
- Exportações: `GET /api/export/:kind` (CSV: `clientes`, `obrigacoes`, `tarefas`, `honorarios`, `recibos`, `certidoes`, `certificados`) e `GET /api/export/backup` (JSON; `?files=1` inclui anexos; senhas e sessões não entram).
- Webhooks de pagamento: `POST /api/webhooks/stripe` confere `Stripe-Signature` com `STRIPE_WEBHOOK_SECRET`; `POST /api/webhooks/mercadopago` confere `x-signature` e `x-request-id` com `MERCADOPAGO_WEBHOOK_SECRET`. Os dois marcam a cobrança como paga, respondem 401 com assinatura inválida e ignoram id de evento repetido.

## Deploy

`npm run build` gera `dist/` (servidor) e `dist-web/browser/` (interface). Execute `node dist/main.js` atrás de proxy HTTPS e mantenha `DATABASE_PATH` em disco persistente; o esquema é criado e migrado ao iniciar. O workflow `.github/workflows/ci.yml` roda o mesmo gate.

## Licença

[MIT](LICENSE) © Edson Cantuaria. Ícones: [Lucide](https://lucide.dev) (ISC); bandeiras: flag-icons (MIT).

## Ecossistema

Funciona completo sozinho. Integração declarada, onde há fluxo real: lead de
captação entra pelo hub de conversa (Ostiva) e vira cliente aqui
(`lead.criado`); honorário cobrado e obrigação concluída saem como evento
assinado pelo barramento de webhooks (Nuncia), por exemplo `cobranca.paga` e
`tarefa.concluida`. Hoje o produto é conectável pela API HTTP e pelos
webhooks assinados de pagamento; o conector entre produtos ainda não está
implementado e nenhuma tela depende dele.
