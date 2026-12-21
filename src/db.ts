import { DatabaseSync } from "node:sqlite";

export class Db {
  private db: DatabaseSync;
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");
    this.migrate();
  }
  run(sql: string, ...params: (string | number | null)[]) {
    return this.db.prepare(sql).run(...params);
  }
  get<T>(sql: string, ...params: (string | number | null)[]): T | undefined {
    return this.db.prepare(sql).get(...params) as T | undefined;
  }
  all<T>(sql: string, ...params: (string | number | null)[]): T[] {
    return this.db.prepare(sql).all(...params) as T[];
  }
  tx<T>(fn: () => T): T {
    this.db.exec("BEGIN");
    try {
      const out = fn();
      this.db.exec("COMMIT");
      return out;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  private migrate() {
    this.db.exec(`
CREATE TABLE IF NOT EXISTS firms (id TEXT PRIMARY KEY, name TEXT NOT NULL, document TEXT NOT NULL DEFAULT '', logo TEXT NOT NULL DEFAULT '', plan TEXT NOT NULL DEFAULT 'essencial', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, firm_id TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'contador', photo TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS password_resets (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS clients (id TEXT PRIMARY KEY, firm_id TEXT NOT NULL, name TEXT NOT NULL, document TEXT NOT NULL DEFAULT '', regime TEXT NOT NULL DEFAULT 'simples', segment TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', contact_name TEXT NOT NULL DEFAULT '', contact_photo TEXT NOT NULL DEFAULT '', responsible_id TEXT NOT NULL DEFAULT '', logo TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS certificates (id TEXT PRIMARY KEY, firm_id TEXT NOT NULL, client_id TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'A1', issuer TEXT NOT NULL DEFAULT '', serial TEXT NOT NULL DEFAULT '', holder TEXT NOT NULL DEFAULT '', issued_at TEXT NOT NULL DEFAULT '', expires_at TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS obligations (id TEXT PRIMARY KEY, firm_id TEXT NOT NULL, client_id TEXT NOT NULL, code TEXT NOT NULL, name TEXT NOT NULL, competence TEXT NOT NULL, due_date TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pendente', responsible_id TEXT NOT NULL DEFAULT '', delivered_at TEXT NOT NULL DEFAULT '', protocol TEXT NOT NULL DEFAULT '', amount_cents INTEGER NOT NULL DEFAULT 0, notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, UNIQUE(client_id, code, competence));
CREATE TABLE IF NOT EXISTS documents (id TEXT PRIMARY KEY, firm_id TEXT NOT NULL, client_id TEXT NOT NULL, competence TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'outros', name TEXT NOT NULL, data TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, firm_id TEXT NOT NULL, client_id TEXT NOT NULL DEFAULT '', title TEXT NOT NULL, competence TEXT NOT NULL DEFAULT '', due_date TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'aberta', responsible_id TEXT NOT NULL DEFAULT '', checklist TEXT NOT NULL DEFAULT '[]', notes TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS fee_contracts (id TEXT PRIMARY KEY, firm_id TEXT NOT NULL, client_id TEXT NOT NULL UNIQUE, monthly_cents INTEGER NOT NULL, due_day INTEGER NOT NULL DEFAULT 10, started_at TEXT NOT NULL DEFAULT '', readjust_percent REAL NOT NULL DEFAULT 0, readjust_at TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS fee_charges (id TEXT PRIMARY KEY, firm_id TEXT NOT NULL, client_id TEXT NOT NULL, competence TEXT NOT NULL, amount_cents INTEGER NOT NULL, paid_cents INTEGER NOT NULL DEFAULT 0, due_date TEXT NOT NULL, paid_at TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, UNIQUE(client_id, competence));
CREATE TABLE IF NOT EXISTS fee_payments (id TEXT PRIMARY KEY, firm_id TEXT NOT NULL, charge_id TEXT NOT NULL, client_id TEXT NOT NULL, amount_cents INTEGER NOT NULL, paid_on TEXT NOT NULL, number TEXT NOT NULL, balance_cents INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS certidoes (id TEXT PRIMARY KEY, firm_id TEXT NOT NULL, client_id TEXT NOT NULL, kind TEXT NOT NULL, number TEXT NOT NULL DEFAULT '', issued_at TEXT NOT NULL DEFAULT '', expires_at TEXT NOT NULL, data TEXT NOT NULL DEFAULT '', data_name TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS charges (id TEXT PRIMARY KEY, firm_id TEXT NOT NULL, purpose TEXT NOT NULL, ref_id TEXT NOT NULL, provider TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', amount_cents INTEGER NOT NULL, installments INTEGER NOT NULL DEFAULT 1, checkout_url TEXT NOT NULL DEFAULT '', pix_code TEXT NOT NULL DEFAULT '', external_id TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, paid_at TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS webhook_events (id TEXT PRIMARY KEY, provider TEXT NOT NULL, event_id TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(provider, event_id));
`);
    this.addColumn("fee_charges", "canceled_at", "TEXT NOT NULL DEFAULT ''");
    this.addColumn("fee_charges", "cancel_reason", "TEXT NOT NULL DEFAULT ''");
  }
  /** Migração aditiva para bancos criados antes da coluna existir. */
  private addColumn(table: string, column: string, definition: string) {
    const cols = this.all<{ name: string }>(`PRAGMA table_info(${table})`);
    if (!cols.some((c) => c.name === column))
      this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}
