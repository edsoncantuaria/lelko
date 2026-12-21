# Lelko

Software para despachos contables organizado por período: clientes por régimen tributario, obligaciones y vencimientos, documentos, tareas, honorarios con recibo, certificaciones y certificados digitales.

[Português](README.md) · [English](README.en.md) · [Español](README.es.md)

<p align="center"><img src="docs/assets/logo.svg" width="72" alt="Lelko"></p>

![Landing](capturas/landing-1440.png)
![Prova por regime](capturas/landing-prova-1440.png)
![Mesa de competência](capturas/sistema-mesa-1440.png)
![Honorários](capturas/sistema-honorarios-1440.png)
<p><img src="capturas/sistema-mesa-390.png" width="260" alt="Mesa 390"> <img src="capturas/landing-390.png" width="260" alt="Landing 390"></p>

## Qué hace

- **Mesa del período**: las obligaciones del mes elegido (DAS, DCTFWeb, eSocial, EFD, SPED, DEFIS y otras) generadas por régimen (MEI, Simples, Presunto, Real) sin duplicar; iniciar, entregar con protocolo, reprogramar, dispensar, cancelar y reabrir.
- **Clientes** con logo, CNPJ/CPF, responsable y ficha lateral que reúne obligaciones, tareas, honorarios, documentos y vigencias.
- **Tareas** con checklist, reprogramar, concluir y cancelar (la cancelada sale de los recuentos de abiertas y atrasadas).
- **Documentos** por cliente, categoría y período, con descarga.
- **Honorarios**: contrato mensual, generación por período, cobro parcial, **recibo** imprimible/descargable, cancelación de cobro sin borrar lo ya cobrado y reajuste.
- **Certificaciones y certificados**: aviso de vigencia; solo metadatos del certificado, nunca archivo ni contraseña.
- **Informe y exportación**: entregas por cliente y responsable, CSV por área y copia JSON (con adjuntos opcionales).
- **Calendario** de vencimientos, **plan** con cobro por Pix, Stripe o Mercado Pago, roles del equipo.
- Interfaz en portugués, inglés y español (selector por bandera), componentes propios sin UI nativa, barra inferior en el móvil.

## Identidad

Vino profundo `#3D1220` en el campo y la barra lateral del período, cobre `#B87333` solo en la acción principal, el elemento activo y el sello; Newsreader en títulos e Instrument Sans en la interfaz; iconos Lucide, con el glifo Stamp en un sello de esquina doblada como marca.

## Cómo ejecutar

Node.js 22.5 o superior.

```bash
npm ci
npm run build
npm start          # http://localhost:4173
```

Datos ficticios rotulados, solo para explorar (nunca por defecto): `SEED_DEMO=1 npm start` (usuario `capturas@lelko.example.com`, contraseña en `src/seed.ts`).

## Configuración y producción

Copie `.env.example`. En producción:

| Variable | Para qué |
| --- | --- |
| `NODE_ENV=production` | Bloquea la demo: `SEED_DEMO` se ignora sin `ALLOW_DEMO_SEED=1` |
| `PORT`, `DATABASE_PATH`, `APP_URL` | Puerto, archivo SQLite (disco persistente) y URL pública de los enlaces de recuperación |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Recuperación de contraseña y recordatorios |
| `PIX_KEY`, `PIX_CITY` | Cobro del plan por Pix |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe (`/api/webhooks/stripe`) |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | Mercado Pago (`/api/webhooks/mercadopago`) |

Sin SMTP ni proveedor configurado, la operación responde con un error claro; no existe modo simulado.

## Verificación

```bash
npm run check
npm test           # Vitest: API, recorrido entre pantallas e idiomas
npm run test:e2e   # Playwright: landing, flujo con datos creados en pantalla, reingreso, aislamiento y 390
npm run build
npm run screenshots
```

## Despliegue

`npm run build` genera `dist/` (servidor) y `dist-web/browser/` (interfaz). Ejecute `node dist/main.js` detrás de un proxy HTTPS. `.github/workflows/ci.yml` corre el mismo gate.

Licencia: [MIT](LICENSE). Iconos: [Lucide](https://lucide.dev) (ISC); banderas: flag-icons (MIT).
