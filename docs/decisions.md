# Decisões

- **Angular 20 + Hono + node:sqlite**: framework de mercado diferente dos sistemas vizinhos do portfólio, servidor único servindo API e interface, banco em arquivo sem serviço externo.
- **Obrigações geradas por catálogo de regime**: a competência gera DAS, DCTFWeb, EFD, folha/eSocial, SPED e anuais com a data-base federal mais comum; a conferência de dia útil e feriado municipal continua sendo de quem entrega, e a obrigação avulsa cobre o resto. Geração idempotente por cliente, código e competência.
- **Certificado sem senha**: só metadados e validade, com alerta de 30 dias. Guardar senha de certificado criaria um cofre que o produto não precisa ser.
- **Sem provedor, erro claro**: SMTP, Pix, Stripe e Mercado Pago vêm de variáveis de ambiente; sem configuração a operação responde 503 explicando o que falta. Dados fictícios só com `SEED_DEMO=1`, rotulados.
- **Identidade**: fundo neutro `#F7F8FA`/branco, Inter 13px, acento oliva fino `#3F6212`, topbar textual com faixa de competência e calendário mensal como tela principal.
