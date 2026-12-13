# Brivra

Eu administro o meu escritório de contabilidade: clientes por regime tributário, obrigações e vencimentos por competência, documentos, tarefas, honorários, certidões e certificados digitais em um só calendário.

[English](README.en.md) · [Español](README.es.md) · [Português](README.pt-BR.md)

![Meu calendário de vencimentos](capturas/calendario-1440.png)
![Meus clientes e certificados](capturas/clientes-1440.png)
![Minhas obrigações da competência](capturas/obrigacoes-1440.png)
![Meu relatório de entregas](capturas/relatorio-1440.png)

## O que eu faço aqui

- **Clientes** com logo, regime tributário (MEI, Simples Nacional, lucro presumido, lucro real), responsável no escritório, contato com foto e certificado digital com alerta de validade. Eu guardo só os metadados do certificado — nunca a senha dele.
- **Obrigações fiscais** geradas por competência e regime: DAS/DAS-MEI, DCTFWeb, folha e eSocial, EFD-Reinf, FGTS Digital, EFD Contribuições, EFD ICMS/IPI, IRPJ/CSLL, DEFIS, DASN-SIMEI, SPED ECD e ECF, com vencimento, responsável, protocolo e situação (pendente, em andamento, entregue, entregue atrasada, atrasada, dispensada). Gerar de novo não duplica.
- **Calendário de vencimentos** do mês com o painel do dia, alertas de certidões e certificados vencendo, e lembrete por e-mail (SMTP).
- **Documentos** por cliente e competência, com categoria, busca e download.
- **Tarefas** por competência com checklist, responsável, prazo e atraso.
- **Honorários**: contrato mensal por cliente, geração da cobrança da competência, recebimento parcial, inadimplência e reajuste percentual.
- **Certidões negativas** (federal, estadual, municipal, FGTS, trabalhista, falência) com validade, alerta e arquivo.
- **Relatório de entregas** por período, cliente e responsável, com honorários e validades.
- **Planos** com limite de clientes e usuários e cobrança Pix, Stripe ou Mercado Pago de 1 a 12x, com pagamento parcial e webhook assinado.
- Interface em português, inglês e espanhol, em primeira pessoa, com componentes próprios (sem UI nativa visível) e barra inferior no celular.

## Stack

Angular 20 (TypeScript) + Hono + `node:sqlite`, Vitest e Playwright. Sem serviço externo obrigatório: e-mail e pagamento são configurados por variáveis de ambiente e, sem configuração, a operação falha com erro claro — nunca com modo de demonstração.

## Como eu rodo

Requer Node.js 22.5 ou mais novo.

```bash
npm ci
npm run build
npm start          # http://localhost:4173
```

Para ver com dados fictícios rotulados (opcional, nunca ligado por padrão):

```bash
SEED_DEMO=1 npm start
```

## Configuração

Copie `.env.example` e defina no ambiente do processo:

| Variável | Para quê |
| --- | --- |
| `PORT`, `DATABASE_PATH`, `APP_URL` | Porta, arquivo SQLite e URL pública (links de recuperação) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Recuperação de senha e lembretes de vencimento |
| `PIX_KEY`, `PIX_CITY` | Cobrança do plano por Pix (copia e cola) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Checkout e webhook da Stripe (`/api/webhooks/stripe`) |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | Checkout e webhook do Mercado Pago (`/api/webhooks/mercadopago`) |

## Verificação

```bash
npm run check      # typecheck + lint + format:check
npm test           # Vitest
npm run test:e2e   # Playwright, fluxo completo em 1440 e 390
npm run build
npm run screenshots
```

## Deploy

`npm run build` gera `dist/` (servidor) e `dist-web/browser/` (interface). Rode `node dist/main.js` atrás do seu proxy HTTPS, com `DATABASE_PATH` em disco persistente e as variáveis acima definidas. O arquivo `.github/workflows/ci.yml` roda o mesmo gate em Node 24.22.3.

Licença: [MIT](LICENSE).
