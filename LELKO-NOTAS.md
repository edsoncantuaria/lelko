# Lelko — notas da renovação 5/42 (Brivra → Lelko)

Branch `renovacao-lelko`, sem push, sem deploy, sem gasto. Escritório de contabilidade por competência.

## Diagnóstico

- Brivra: papel quadriculado + oliva + Libre Franklin, topbar oliva, calendário como tela principal; parecia projeto-irmão de papelaria/carimbo, sem recibo, sem exportação, sem cancelar cobrança/tarefa, demonstração ligada por `SEED_DEMO` mesmo em produção.
- Front antigo era um `app.ts` de ~19 KB + `app.html` de ~54 KB com `detectChanges` manual por clique. Causa raiz: `zone.js` importado em `main.ts`, e o `async/await` nativo escapava da zona (a tela não atualizava após resposta da API). Correção: `polyfills: ["zone.js"]` no `angular.json`, que faz o builder converter `async/await`.
- Front reescrito em pastas (`core`, `ui`, `actions`, `shell`, `views`, `auth`, `landing`), cada arquivo pequeno; regra fica em `actions/` e `core/`, componentes só apresentam.

## Nome

Brivra reprovado na revisão de nomes (homônimo B2B Nordic-GCC, pronúncia áspera br-/vr-, padrão -vra). Lelko aprovado na lista da revisão (LEL-ko pt/ES, LEL-koh EN), busca rápida sem homônimo de software, `lelko.com.br` RDAP 404 no PC Casa (aparentemente livre; **não registrado**), INPI **não verificado**. Renomeado: produto, `package.json` (`lelko` 2.0.0), `.env.example` (`lelko.db`), cookie `lelko_session`, e-mails de seed `@lelko.example.com`, README, capturas, metadados, testes. Residuo de `brivra`: apenas no histórico git e nos arquivos de instrução locais não versionados (`BRIVRA-PROMPT.txt`, `CONTINUAR.txt` e logs locais), que ficam fora do commit.

## Referências, fonte a fonte

| Fonte | Traduzido como |
| --- | --- |
| Portfólio edsondev | acabamento (fio fino, raio curto, sombra contida, rótulo mono), sem copiar cor nem layout; identidade própria em esmeralda e grafite |
| React Bits — Shuffle, ScrollReveal | `ui/shuffle.ts` (dígitos embaralham e assentam) e `ui/reveal.ts` (IntersectionObserver); código próprio, reduced-motion estático |
| Scrolltide — The Long Light | faixa de seis folhas de competência na landing, carimbo que assenta nas fechadas (parcial, sem copiar) |
| Landingfolio — Abacus | prova central: mesa interativa por regime com o catálogo real (`src/catalog.ts`), vencimentos e carimbo de entrega |
| Navbar Gallery — Supabase | sidebar densa 236px branca com competência, busca, grupos e contadores |
| CTA Gallery — Finance | um CTA esmeralda verbo+objeto por tela, secundário com borda fina ou texto+seta, contraste AA |

Fora de uso, conforme pedido: Velmia, Vekaro, Habora, Mirton (identidades e componentes listados no prompt).

## Validação da sidebar

O contador vive por competência e carteira, tem muitos destinos e tabelas largas: lista vertical agrupada (Operação, Carteira, Financeiro) com seletor de competência no topo, busca por cliente/CNPJ, contadores (abertas, atrasos, validades vencendo, honorários vencidos) e rodapé com conta, bandeiras e sair. Difere do rail salvia, da barra grafite, do índice predial e do masthead dos irmãos. Mobile: barra inferior Mesa/Calendário/Tarefas/Clientes + Mais (folha com o restante, idiomas e sair).

## Ícone

Marca própria: check branco sobre a base de um carimbo em quadrado esmeralda `#0E7A5F`. Mesmo desenho em `app-mark` (landing, login, sidebar), `favicon.svg`, `icon-192.png` e README (`docs/assets/logo.svg`). Ícones de UI só Lucide (`ui/icon.ts`, licença em `web/src/assets/LICENSE-lucide.txt`); `morphicons` e `state-chevron` removidos.

## Matriz de funcionalidades e cobertura

| Área | Funcionalidade | Cobertura |
| --- | --- | --- |
| Landing | hero, faixa de competências, prova por regime, jornada, cobertura, planos reais (`/api/plans`) | e2e landing + capturas |
| Acesso | entrar, criar escritório, recuperar senha, nova senha, mostrar senha | e2e (entrar/registrar), API (`lelko.test.ts`) |
| Mesa | gerar por regime, iniciar, entregar com protocolo, remarcar, dispensar, cancelar, reabrir, excluir, filtros, lembretes | e2e fluxo + `jornada.test.ts` |
| Calendário | mês, dia, itens de obrigação/tarefa | e2e demo |
| Tarefas | criar, checklist, remarcar, concluir, cancelar (fora de aberta/atraso), excluir | e2e fluxo, API |
| Documentos | anexar, filtrar, baixar, excluir com confirmação | API, e2e demo |
| Clientes | criar com logo/CNPJ/regime, editar, desativar/reativar, ficha em gaveta | e2e fluxo |
| Certidões / Certificados | registrar, validade, anexo, alerta; sem senha | API, e2e demo |
| Honorários | contrato, gerar, receber parcial, recibo, cancelar cobrança, reabrir, reajuste | e2e fluxo, `jornada.test.ts` |
| Relatório / exportação | por cliente e responsável, honorários, validades, CSV por área, backup JSON | e2e fluxo (CSV), API |
| Conta | escritório, equipe, plano, cobrança Pix/Stripe/MP (503 sem provedor) | e2e demo |
| Idiomas | pt/en/es completos, bandeiras SVG, copy sem 1ª pessoa | `i18n.test.ts`, e2e landing |

## Checklist sistêmico (evidência)

- Landing → cadastro/acesso → vazio guiado (“Nenhum cliente cadastrado ainda” com CTA) → operação → honorários → relatório/exportação → sair e voltar: e2e `fluxo completo`.
- Cliente criado na tela (logo opcional, CNPJ, regime) → toast acionável gera obrigações → aparece em Mesa, tarefas (combobox), honorários (contrato), relatório (por cliente), CSV: e2e `fluxo completo`; API `jornada.test.ts`.
- Obrigação criar/iniciar/entregar com protocolo/dispensar/cancelar/remarcar: e2e (entregar, remarcar, cancelar) + `jornada.test.ts`.
- Tarefa criar/remarcar/concluir/cancelar; cancelada fora de contadores: e2e + `selectors.counters`.
- Cobrança: contrato → gerar → recebimento parcial → recibo (abre em nova aba com cliente) → cancelar sem apagar o pago → recibo permanece: e2e + `jornada.test.ts`.
- Documento anexar/baixar/excluir e certidão/certificado: API + confirmação em `alertdialog`.
- Relogar persiste, isolamento entre escritórios (segundo escritório vê carteira vazia): e2e.
- Erro recupera sem perder o digitado: modal mantém valores e mostra o erro do servidor (`dialogs.ts`).
- Mobile 390: barra inferior, “Mais”, sem rolagem horizontal (assert no e2e) e capturas.
- Env/produção: `.env.example` e README; `NODE_ENV=production` ignora `SEED_DEMO` sem `ALLOW_DEMO_SEED=1` (`demoSeedAllowed`, testado). SMTP/pagamento só por variável; sem credencial demo em tela.
- Zero UI nativa: combobox, datepicker, filepicker, menu, modais e toasts próprios; busca usa `type=search` (campo de texto, não controle de sistema).

## QA exato (rodado nesta branch)

- `npm run check` — tsc servidor e web, eslint, prettier: verde.
- `npm test` — Vitest, 3 arquivos, 16 testes (API 9, jornada 2, idiomas 5): verde.
- `npm run build` — Angular produção + tsc servidor: verde.
- `npm run test:e2e` — Playwright, 3 testes (landing/idiomas, fluxo completo, demonstração): verde, em 1440 com trecho final em 390.
- `node scripts/screenshots.mjs` — capturas regeneradas e abertas uma a uma.

## Arquivos principais

`src/` (catalog, csv, receipt, routes-export, routes-recibos, seed travado), `web/src/app/{core,ui,actions,shell,views,auth,landing}`, `web/src/assets/{favicon.svg,icon-192.png,og.png}`, `test/{lelko,jornada,i18n}.test.ts`, `e2e/lelko.spec.ts`, `scripts/screenshots.mjs`, `capturas/`, `projeto.json`, `docs/decisions.md`.

## Pendências

- Push, merge, renome do repositório e deploy: com o orquestrador.
- `lelko.com.br` livre só por RDAP (não registrado); INPI não verificado.
- Mensagens de erro do servidor seguem em português.
- Linha do Lelko registrada em `~/projetos-nvme/_padrao/fingerprints.md` (substitui a linha Brivra).
- Cota de GitHub Actions: CI não é gate; verificação foi local.
