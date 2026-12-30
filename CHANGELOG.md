# Changelog

## Não lançada

- Segurança: o valor da cobrança de plano vem só do preço oficial no servidor e o plano só é liberado com cobrança no valor cheio.
- Marca renomeada para Razio; Manrope no lugar de Plus Jakarta Sans; curvas e durações de animação padronizadas (modal com saída, filete ativo deslizante, carimbo de entrega).
- Landing: topbar colada no topo com desfoque; seções de jornada e de fecho removidas.
- Repaginada visual de landing, acesso, sistema e recibo: neutros claros com esmeralda e grafite, Plus Jakarta Sans + JetBrains Mono, marca e favicon novos; contraste AA; ajustes de alinhamento no celular e na gaveta.
- Auditoria de UX e produto: animações em GPU com curva natural e reduced-motion, modais empilhados com foco/Esc por camada, abas acessíveis em Honorários/Relatório/Conta e gaveta do cliente, rolagem única por área.
- Máscaras e validação BR (telefone, CPF/CNPJ com dígito verificador, reais, percentual e datas), CTA de cadastro em seleção vazia, toast único com níveis, falha de rede sem deslogar.
- Edição de certidão, certificado e documento; filtros por cliente/competência; exportação de documentos e contratos; impressão do relatório; contato por telefone/WhatsApp/e-mail na ficha.
- Recuperação de senha com token em hash, limite de tentativas por IP e recibo com logo do escritório; testes unitários e e2e de cadastros e rolagem.

## 2.0.0

- Renomeado para Lelko, com identidade nova (vinho e cobre, Newsreader + Instrument Sans, selo Stamp), landing animada com prova por regime, login próprio e sidebar de competência.
- Honorários: recibo por recebimento, cancelamento de cobrança e reabertura sem perder o que foi recebido.
- Tarefas e obrigações canceladas fora das contagens; remarcar vencimento e prazo.
- Exportação CSV por área e backup JSON; ficha do cliente em gaveta que reúne todas as áreas.
- Demonstração travada em produção; testes de jornada entre telas, idiomas e e2e com dado criado na tela.

## 1.0.0

- Primeira versão (como Brivra): clientes por regime, obrigações por competência, calendário, documentos, tarefas, honorários, certidões, relatório, planos e lembretes.
