# Contribuindo

1. Rode `npm ci` (Node 22.5+).
2. Faça a mudança com teste quando houver comportamento novo.
3. Rode o gate completo: `npm run check && npm test && npm run test:e2e && npm run build`.
4. Se a mudança for visual, regenere as capturas com `npm run screenshots` e confira em 1440 e 390.
