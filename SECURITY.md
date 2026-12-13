# Segurança

- Senhas de conta são guardadas com scrypt e sal; sessões são cookies `httpOnly`.
- A senha do certificado digital do cliente nunca é pedida nem guardada: só metadados (tipo, emissor, série, validade).
- Webhooks de pagamento só são aceitos com assinatura válida (Stripe e Mercado Pago) e são idempotentes.
- Segredos vivem só em variáveis de ambiente; nenhum segredo entra no repositório.
- Para relatar uma vulnerabilidade, abra uma issue privada com o mantenedor descrevendo o impacto e a reprodução.
