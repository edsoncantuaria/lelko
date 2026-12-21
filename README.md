# Lelko

Escritório de contabilidade por competência: clientes por regime tributário, obrigações e vencimentos, documentos, tarefas, honorários com recibo, certidões e certificados digitais.

[English](README.en.md) · [Español](README.es.md) · [Português](README.pt-BR.md)

<p align="center"><img src="docs/assets/logo.svg" width="72" alt="Lelko"></p>

![Landing](capturas/landing-1440.png)
![Prova por regime](capturas/landing-prova-1440.png)
![Mesa de competência](capturas/sistema-mesa-1440.png)
![Honorários](capturas/sistema-honorarios-1440.png)
<p><img src="capturas/sistema-mesa-390.png" width="260" alt="Mesa 390"> <img src="capturas/landing-390.png" width="260" alt="Landing 390"></p>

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

## Identidade

Vinho profundo `#3D1220` no campo e na sidebar de competência, cobre `#B87333` só na ação primária, no item ativo e no carimbo; Newsreader nos títulos e Instrument Sans na interface; ícones Lucide, com o glifo Stamp em selo de canto dobrado como marca.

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
| `PORT`, `DATABASE_PATH`, `APP_URL` | Porta, arquivo SQLite (disco persistente) e URL pública dos links de recuperação |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Recuperação de senha e lembretes |
| `PIX_KEY`, `PIX_CITY` | Cobrança do plano por Pix |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe (`/api/webhooks/stripe`) |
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

## Deploy

`npm run build` gera `dist/` (servidor) e `dist-web/browser/` (interface). Execute `node dist/main.js` atrás de proxy HTTPS. O workflow `.github/workflows/ci.yml` roda o mesmo gate.

Licença: [MIT](LICENSE). Ícones: [Lucide](https://lucide.dev) (ISC); bandeiras: flag-icons (MIT).

## Ecossistema

Funciona completo sozinho. Integração declarada, onde há fluxo real: lead de
captação entra pelo hub de conversa (Ostiva) e vira cliente aqui
(`lead.criado`); honorário cobrado e obrigação concluída saem como evento
assinado pelo barramento de webhooks (Nuncia), por exemplo `cobranca.paga` e
`tarefa.concluida`. Hoje o produto é conectável pela API HTTP e pelos
webhooks assinados de pagamento; o conector entre produtos ainda não está
implementado e nenhuma tela depende dele.
