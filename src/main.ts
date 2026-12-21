import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { createApp } from "./app.js";
import { Db } from "./db.js";
import { demoSeedAllowed, seedDemo } from "./seed.js";

const db = new Db(process.env.DATABASE_PATH ?? "./lelko.db");
if (process.env.SEED_DEMO === "1") {
  if (demoSeedAllowed(process.env))
    seedDemo(db, process.env.SEED_RESET === "1");
  else
    console.error(
      "SEED_DEMO ignorado: NODE_ENV=production exige ALLOW_DEMO_SEED=1 (nunca em produção real).",
    );
}
const app = createApp({ db });
app.use("/*", serveStatic({ root: "./dist-web/browser" }));
app.get("*", serveStatic({ path: "./dist-web/browser/index.html" }));
const port = Number(process.env.PORT ?? 4173);
serve({ fetch: app.fetch, port });
