# Razio

Software para despachos contables organizado por período: clientes por régimen tributario, obligaciones y vencimientos, documentos, tareas, honorarios con recibo, certificaciones y certificados digitales.

[English](README.md) · [Português](README.pt-BR.md) · **[Español](README.es.md)**

<p align="center"><img src="docs/assets/logo.svg" width="72" alt="Razio"></p>

![Landing](capturas/landing-1440.png)
![Prueba por régimen](capturas/landing-prova-1440.png)
![Mesa del período](capturas/sistema-mesa-1440.png)
![Honorarios](capturas/sistema-honorarios-1440.png)
<p><img src="capturas/sistema-mesa-390.png" width="260" alt="Mesa 390"> <img src="capturas/landing-390.png" width="260" alt="Landing 390"></p>

| Clientes | Calendario | Informe |
| --- | --- | --- |
| <img src="capturas/sistema-clientes-1440.png" alt="Clientes" width="280"> | <img src="capturas/sistema-calendario-1440.png" alt="Calendario" width="280"> | <img src="capturas/sistema-relatorio-1440.png" alt="Informe" width="280"> |

| Login | Planes |
| --- | --- |
| <img src="capturas/login-1440.png" alt="Login" width="440"> | <img src="capturas/landing-planos-1440.png" alt="Planes" width="440"> |

<p><img src="capturas/sistema-clientes-390.png" width="260" alt="Clientes 390"> <img src="capturas/sistema-calendario-390.png" width="260" alt="Calendario 390"></p>

## Qué hace

- **Mesa del período**: las obligaciones del mes elegido (DAS, DCTFWeb, eSocial, EFD, SPED, DEFIS y otras) generadas por régimen (MEI, Simples, Presunto, Real) sin duplicar; iniciar, entregar con protocolo, reprogramar vencimiento, dispensar, cancelar y reabrir.
- **Clientes** con logo, CNPJ/CPF, responsable y ficha lateral que reúne obligaciones, tareas, honorario, documentos y vigencias.
- **Tareas** con checklist, reprogramar, concluir y cancelar (la cancelada sale de los recuentos de abiertas y atrasadas).
- **Documentos** por cliente, categoría y período, con descarga.
- **Honorarios**: contrato mensual, generación por período, cobro parcial, **recibo** imprimible/descargable, cancelación de cobro sin borrar lo ya cobrado y reajuste.
- **Certificaciones y certificados**: vigencia con aviso; solo metadatos del certificado, nunca archivo ni contraseña.
- **Informe y exportación**: entregas por cliente y responsable, CSV por área y copia JSON (con adjuntos opcionales).
- **Calendario** de vencimientos, **plan** con cobro por Pix, Stripe o Mercado Pago, equipo con roles.
- Interfaz en portugués, inglés y español (selector por bandera), componentes propios sin UI nativa, barra inferior en el móvil.

## Qué no es

- No envía obligaciones a sistemas del gobierno: genera la lista mensual a partir del catálogo de regímenes y controla vencimiento, protocolo de entrega, dispensa y cancelación.
- No guarda archivo ni contraseña de certificado: solo metadatos y vigencia, con aviso en los últimos 30 días.
- Sin SMTP ni proveedor de pago configurado, la operación responde con un error claro; no existe modo simulado.
- Pix, Stripe y Mercado Pago se usan para el cobro del plan de Razio; los honorarios de los clientes se registran en la app como cobro parcial y emiten recibo.

## Tecnología

Angular 20 · Hono · TypeScript · node:sqlite · Zod · Nodemailer · Lucide Angular · Vitest · Playwright.

- **Servidor** (`src/`): Hono sirve las rutas `/api` y la interfaz Angular compilada en `dist-web/browser`; los datos viven en un único archivo SQLite mediante `node:sqlite` (WAL, claves foráneas), con validación Zod, cookie de sesión, recibo en HTML y exportación CSV y JSON.
- **Interfaz** (`web/src/app/`): componentes Angular 20 standalone con store central, controles propios (combobox, calendario, selector de archivo, diálogos, menú y toast), mensajes de idioma en portugués, inglés y español (`core/i18n`).
- **Catálogo compartido** (`src/catalog.ts`): las plantillas de obligación por régimen las usan el servidor y la prueba por régimen de la landing, para que la simulación no diverja del producto.

## Identidad

Neutros fríos claros y superficies blancas con texto grafito; esmeralda `#0E7A5F` solo en la acción principal, el elemento activo y el sello; Manrope en títulos e interfaz, JetBrains Mono en etiquetas y metadatos; iconos Lucide, con un check sobre la base de un sello en un cuadrado esmeralda como marca.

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
| `ALLOW_DEMO_SEED` | Habilita explícitamente la demo rotulada con `NODE_ENV=production`; déjelo vacío en producción |
| `PORT`, `DATABASE_PATH`, `APP_URL` | Puerto, archivo SQLite (disco persistente) y URL pública de los enlaces de recuperación |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Recuperación de contraseña y recordatorios |
| `PIX_KEY`, `PIX_CITY` | Cobro del plan por Pix |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe (`/api/webhooks/stripe`; suscriba los eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`) |
| `MERCADOPAGO_ACCESS_TOKEN`, `MERCADOPAGO_WEBHOOK_SECRET` | Mercado Pago (`/api/webhooks/mercadopago`) |

Sin SMTP ni proveedor configurado, la operación responde con un error claro; no existe modo simulado.

## Verificación

```bash
npm run check      # tipos, lint y formato
npm test           # Vitest: API, recorrido entre pantallas e idiomas
npm run test:e2e   # Playwright: landing, flujo con datos creados en pantalla, reingreso, aislamiento y 390
npm run build
npm run screenshots
```

## API y webhooks

- Salud: `GET /api/health`. Sesión: cookie `lelko_session` (httpOnly, 30 días; Secure cuando `APP_URL` empieza con `https://`).
- Acceso: `POST /api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/forgot`, `/api/auth/reset`.
- Rutas de la app en `/api` para clientes, obligaciones, tareas, documentos, certificaciones (`certidoes`), certificados, honorarios, recibos, informe, exportaciones, equipo y plan; toda consulta queda limitada al despacho de la sesión.
- Recibo: `GET /api/fees/payments/:id/receipt` devuelve HTML autónomo para imprimir; `?download=1` lo envía como adjunto.
- Exportaciones: `GET /api/export/:kind` (CSV: `clientes`, `obrigacoes`, `tarefas`, `honorarios`, `recibos`, `certidoes`, `certificados`) y `GET /api/export/backup` (JSON; `?files=1` incluye adjuntos; contraseñas y sesiones no se incluyen).
- Webhooks de pago: `POST /api/webhooks/stripe` verifica `Stripe-Signature` con `STRIPE_WEBHOOK_SECRET`; `POST /api/webhooks/mercadopago` verifica `x-signature` y `x-request-id` con `MERCADOPAGO_WEBHOOK_SECRET`. Ambos marcan el cobro como pagado, responden 401 con firma inválida e ignoran identificadores de evento repetidos.

## Despliegue

`npm run build` genera `dist/` (servidor) y `dist-web/browser/` (interfaz). Ejecute `node dist/main.js` detrás de un proxy HTTPS y mantenga `DATABASE_PATH` en disco persistente; el esquema se crea y migra al iniciar. El workflow `.github/workflows/ci.yml` ejecuta la misma verificación.

## Licencia

[MIT](LICENSE) © Edson Cantuaria. Iconos: [Lucide](https://lucide.dev) (ISC); banderas: flag-icons (MIT).

## Ecosistema

Funciona completo por sí solo. Integración declarada, donde hay flujo real: el lead de captación entra por el hub de conversación (Ostiva) y se convierte en cliente aquí (`lead.criado`); el honorario cobrado y la obligación concluida salen como evento firmado por el bus de webhooks (Nuncia), por ejemplo `cobranca.paga` y `tarefa.concluida`. Hoy el producto se puede conectar mediante la API HTTP y los webhooks firmados de pago; el conector entre productos aún no está implementado y ninguna pantalla depende de él.
