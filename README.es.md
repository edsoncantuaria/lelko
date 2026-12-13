# Brivra

Yo administro mi estudio contable: clientes por régimen tributario, obligaciones y vencimientos por período, documentos, tareas, honorarios, certificados de deuda y certificados digitales en un solo calendario.

[Português](README.pt-BR.md) · [English](README.en.md)

![Mi calendario de vencimientos](capturas/calendario-1440.png)
![Mis clientes y certificados](capturas/clientes-1440.png)
![Mis obligaciones del período](capturas/obrigacoes-1440.png)
![Mi informe de entregas](capturas/relatorio-1440.png)

## Qué hago aquí

- **Clientes** con logo, régimen tributario brasileño (MEI, Simples Nacional, lucro presunto, lucro real), responsable del estudio, foto de contacto y certificado digital con alerta de validez. Guardo solo los metadatos del certificado — nunca su contraseña.
- **Obligaciones fiscales** generadas por período y régimen: DAS/DAS-MEI, DCTFWeb, nómina y eSocial, EFD-Reinf, FGTS Digital, EFD Contribuições, EFD ICMS/IPI, IRPJ/CSLL, DEFIS, DASN-SIMEI, SPED ECD y ECF, con vencimiento, responsable, protocolo y situación. Generar de nuevo no duplica.
- **Calendario de vencimientos** del mes con panel del día, alertas de validez y recordatorios por correo (SMTP).
- **Documentos** por cliente y período, con categoría, búsqueda y descarga.
- **Tareas** por período con checklist, responsable, plazo y atraso.
- **Honorarios**: contrato mensual por cliente, cobro del período, recepción parcial, mora y reajuste porcentual.
- **Certificados de deuda** (federal, estadual, municipal, FGTS, laboral, quiebra) con validez, alerta y archivo.
- **Informe de entregas** por período, cliente y responsable, con honorarios y validades.
- **Planes** con límite de clientes y usuarios y cobro Pix, Stripe o Mercado Pago de 1 a 12 cuotas, con pago parcial y webhook firmado.
- Interfaz en portugués, inglés y español, en primera persona, con componentes propios (sin UI nativa visible) y barra inferior en el celular.

## Stack

Angular 20 (TypeScript) + Hono + `node:sqlite`, Vitest y Playwright. Correo y pagos se configuran por variables de entorno; sin configuración, la operación falla con un error claro — nunca un modo de demostración.

## Cómo lo ejecuto

Requiere Node.js 22.5 o más nuevo.

```bash
npm ci
npm run build
npm start          # http://localhost:4173
```

Datos ficticios rotulados opcionales (nunca activados por defecto): `SEED_DEMO=1 npm start`.

## Configuración

Ver `.env.example`: `PORT`, `DATABASE_PATH`, `APP_URL`, `SMTP_*` para recuperación de contraseña y recordatorios, `PIX_KEY`/`PIX_CITY`, `STRIPE_SECRET_KEY`/`STRIPE_WEBHOOK_SECRET` (webhook en `/api/webhooks/stripe`) y `MERCADOPAGO_ACCESS_TOKEN`/`MERCADOPAGO_WEBHOOK_SECRET` (webhook en `/api/webhooks/mercadopago`).

## Verificación

```bash
npm run check
npm test
npm run test:e2e
npm run build
npm run screenshots
```

## Despliegue

`npm run build` genera `dist/` (servidor) y `dist-web/browser/` (interfaz). Ejecutá `node dist/main.js` detrás de tu proxy HTTPS con `DATABASE_PATH` en disco persistente. `.github/workflows/ci.yml` ejecuta el mismo gate en Node 24.22.3.

Licencia: [MIT](LICENSE).
