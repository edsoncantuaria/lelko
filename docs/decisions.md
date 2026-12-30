# Decisões

- **Angular 20 + Hono + node:sqlite**: servidor único servindo API e interface, banco em arquivo sem serviço externo. `zone.js` entra pela opção `polyfills` do builder (não por `import`), para o CLI converter `async/await` e a detecção de mudanças enxergar as respostas da API.
- **Obrigações geradas por catálogo de regime** (`src/catalog.ts`, puro): o servidor gera e a landing simula a partir do mesmo catálogo, então a prova por regime não diverge do produto. Geração idempotente por cliente, código e competência; dia útil e feriado seguem com quem entrega.
- **Cancelar não apaga**: obrigação, tarefa e cobrança canceladas permanecem na lista e saem das contagens de pendência, atraso, a receber e em atraso. Cobrança com valor já recebido mantém o recebido e os recibos; só o saldo deixa de ser cobrado.
- **Recibo por recebimento**: cada pagamento de honorário grava `fee_payments` com número sequencial por ano e saldo após o pagamento; o recibo é HTML imprimível ou anexo para baixar.
- **Exportação**: CSV por área com proteção contra injeção de fórmula e backup JSON (anexos só com `?files=1`).
- **Certificado sem senha**: só metadados e validade, com alerta de 30 dias.
- **Sem provedor, erro claro**: SMTP, Pix, Stripe e Mercado Pago vêm do ambiente; sem configuração a operação responde 503. Demonstração só com `SEED_DEMO=1` e, em produção, também `ALLOW_DEMO_SEED=1`.
- **Identidade**: fundo `#F6F7F6`, cartões brancos, grafite `#111614`, esmeralda `#0E7A5F` contido; Manrope + JetBrains Mono; fio de 1px, raio 3 a 4px; marca própria (check sobre a base do carimbo) e ícones Lucide (ISC); sem morphicons.
- **Nome**: o produto se chama Razio; repositório, pasta, subdomínio, banco, cookie e nomes de arquivo exportado seguem `lelko`.
- **Movimento**: curvas `--ease-out`, `--ease-in-out` e `--ease-drawer`; só `transform` e `opacity` animam (cor e borda fazem transição curta); reduced-motion zera duração, atraso e deslocamento.
- **Sidebar de competência**: o contador vive por competência e carteira; a competência escolhida no topo filtra Mesa, Honorários e geração. Muitos destinos e tabela larga pedem lista vertical agrupada, com barra inferior + Mais no celular.
- **Idiomas**: `test/i18n.test.ts` exige as mesmas chaves em pt/en/es, parâmetros iguais e copy sem primeira pessoa; mensagens de erro do servidor continuam em português.
