import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  timeout: 60000,
  use: { baseURL: "http://127.0.0.1:4321", locale: "pt-BR" },
  webServer: {
    command: "npm run build && node dist/main.js",
    url: "http://127.0.0.1:4321/api/health",
    reuseExistingServer: false,
    timeout: 240000,
    env: { PORT: "4321", DATABASE_PATH: "/tmp/lelko-e2e.db", SEED_DEMO: "1", SEED_RESET: "1" },
  },
});
