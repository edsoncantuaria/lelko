import type { Db } from "./db.js";
import { dueDateFor, templatesFor } from "./domain.js";
import { hashPassword, id, nowIso, todaySP } from "./util.js";

/** Em produção a demonstração só liga com a trava explícita ALLOW_DEMO_SEED=1. */
export function demoSeedAllowed(env: NodeJS.ProcessEnv): boolean {
  return env.NODE_ENV !== "production" || env.ALLOW_DEMO_SEED === "1";
}

/** Dados fictícios rotulados, só com SEED_DEMO=1. Nunca ligados por padrão. */
export function seedDemo(db: Db, reset = false) {
  if (reset) {
    for (const table of [
      "charges",
      "certidoes",
      "fee_payments",
      "fee_charges",
      "fee_contracts",
      "tasks",
      "documents",
      "obligations",
      "certificates",
      "clients",
      "sessions",
      "users",
      "firms",
    ])
      db.run(`DELETE FROM ${table}`);
  }
  if (
    db.get("SELECT id FROM users WHERE email = ?", "capturas@lelko.example.com")
  )
    return;
  const today = todaySP();
  const [year, month] = today.split("-").map(Number);
  const competence = `${year}-${String(month).padStart(2, "0")}`;
  const prev = new Date(Date.UTC(year, month - 2, 1));
  const prevCompetence = `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, "0")}`;
  const addDays = (days: number) => {
    const d = new Date(`${today}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const firmId = id("esc");
  const ownerId = id("usr");
  const fiscalId = id("usr");
  const folhaId = id("usr");
  db.run(
    "INSERT INTO firms (id, name, document, plan, created_at) VALUES (?,?,?,'escritorio',?)",
    firmId,
    "Escritório Exemplo (dados fictícios)",
    "00.000.000/0001-00",
    nowIso(),
  );
  const users: [string, string, string, string][] = [
    [ownerId, "Helena Exemplo", "capturas@lelko.example.com", "socio"],
    [fiscalId, "Marina Duarte", "marina@lelko.example.com", "fiscal"],
    [folhaId, "Rafael Sales", "rafael@lelko.example.com", "folha"],
  ];
  for (const [userId, name, email, role] of users)
    db.run(
      `INSERT INTO users (id, firm_id, name, email, password_hash, role, created_at)
       VALUES (?,?,?,?,?,?,?)`,
      userId,
      firmId,
      name,
      email,
      hashPassword("lelko-exemplo-2026"),
      role,
      nowIso(),
    );

  const clients: [string, string, string, string, string][] = [
    [
      "Padaria Trigo Exemplo LTDA",
      "11.111.111/0001-11",
      "simples",
      "Comércio de alimentos",
      fiscalId,
    ],
    [
      "Clínica Vida Exemplo LTDA",
      "22.222.222/0001-22",
      "presumido",
      "Saúde",
      ownerId,
    ],
    [
      "Metalúrgica Aço Exemplo SA",
      "33.333.333/0001-33",
      "real",
      "Indústria",
      fiscalId,
    ],
    [
      "Studio Foto Exemplo ME",
      "44.444.444/0001-44",
      "mei",
      "Serviços",
      folhaId,
    ],
    [
      "Transportes Rota Exemplo LTDA",
      "55.555.555/0001-55",
      "presumido",
      "Transporte",
      ownerId,
    ],
    [
      "Loja Casa Exemplo LTDA",
      "66.666.666/0001-66",
      "simples",
      "Varejo",
      folhaId,
    ],
  ];
  const clientIds: string[] = [];
  for (const [name, document, regime, segment, responsibleId] of clients) {
    const clientId = id("cli");
    clientIds.push(clientId);
    db.run(
      `INSERT INTO clients (id, firm_id, name, document, regime, segment, email, contact_name,
       responsible_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      clientId,
      firmId,
      name,
      document,
      regime,
      segment,
      `contato@${document.slice(0, 2)}exemplo.example.com`,
      "Responsável Exemplo",
      responsibleId,
      nowIso(),
    );
    for (const comp of [prevCompetence, competence]) {
      for (const template of templatesFor(regime, comp)) {
        const due = dueDateFor(template, comp);
        const delivered =
          comp === prevCompetence && template.code !== "EFD-CONTRIB";
        db.run(
          `INSERT INTO obligations (id, firm_id, client_id, code, name, competence, due_date,
           status, responsible_id, delivered_at, protocol, created_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
          id("obr"),
          firmId,
          clientId,
          template.code,
          template.name,
          comp,
          due,
          delivered ? "entregue" : "pendente",
          responsibleId,
          delivered ? due : "",
          delivered ? `REC-${template.code}-${comp}` : "",
          nowIso(),
        );
      }
    }
  }

  const certs: [number, string, string, number][] = [
    [0, "A1", "AC Exemplo", 18],
    [1, "e-CNPJ", "AC Exemplo", 240],
    [2, "A3", "AC Exemplo", -5],
    [4, "A1", "AC Exemplo", 90],
  ];
  for (const [index, kind, issuer, days] of certs)
    db.run(
      `INSERT INTO certificates (id, firm_id, client_id, kind, issuer, serial, holder, issued_at,
       expires_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      id("cer"),
      firmId,
      clientIds[index],
      kind,
      issuer,
      `SERIE-${index + 1}000`,
      clients[index][0],
      addDays(days - 365),
      addDays(days),
      nowIso(),
    );

  const certidoes: [number, string, number][] = [
    [0, "federal", 12],
    [0, "fgts", 45],
    [1, "estadual", 120],
    [2, "trabalhista", -3],
    [4, "municipal", 25],
    [5, "federal", 160],
  ];
  for (const [index, kind, days] of certidoes)
    db.run(
      `INSERT INTO certidoes (id, firm_id, client_id, kind, number, issued_at, expires_at, created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
      id("ctd"),
      firmId,
      clientIds[index],
      kind,
      `CND-${kind.toUpperCase()}-${index + 1}`,
      addDays(days - 180),
      addDays(days),
      nowIso(),
    );

  const tasks: [number, string, number, string, string][] = [
    [0, "Fechar o faturamento do mês", 2, "em_andamento", fiscalId],
    [1, "Conferir a folha e os eventos do eSocial", 4, "aberta", folhaId],
    [2, "Apurar PIS/COFINS não cumulativo", -1, "aberta", fiscalId],
    [4, "Revisar os conhecimentos de transporte", 6, "aberta", ownerId],
    [5, "Conciliar o caixa e o banco", 8, "concluida", folhaId],
  ];
  for (const [index, title, days, status, responsibleId] of tasks)
    db.run(
      `INSERT INTO tasks (id, firm_id, client_id, title, competence, due_date, status,
       responsible_id, checklist, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      id("tar"),
      firmId,
      clientIds[index],
      title,
      competence,
      addDays(days),
      status,
      responsibleId,
      JSON.stringify([
        {
          label: "Receber os documentos do cliente",
          done: status !== "aberta",
        },
        { label: "Conferir os valores", done: status === "concluida" },
        { label: "Entregar e guardar o protocolo", done: false },
      ]),
      nowIso(),
    );

  const fees = [89000, 189000, 349000, 24900, 219000, 119000];
  let receipt = 0;
  const pay = (
    chargeId: string,
    clientId: string,
    cents: number,
    on: string,
    balance: number,
  ) =>
    db.run(
      `INSERT INTO fee_payments (id, firm_id, charge_id, client_id, amount_cents, paid_on, number,
       balance_cents, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
      id("pag"),
      firmId,
      chargeId,
      clientId,
      cents,
      on,
      `${year}-${String(++receipt).padStart(4, "0")}`,
      balance,
      nowIso(),
    );
  clients.forEach((_, index) => {
    db.run(
      `INSERT INTO fee_contracts (id, firm_id, client_id, monthly_cents, due_day, started_at,
       readjust_percent, created_at) VALUES (?,?,?,?,10,?,4.5,?)`,
      id("ctr"),
      firmId,
      clientIds[index],
      fees[index],
      `${year}-01-01`,
      nowIso(),
    );
    const prevId = id("hon");
    const prevPaid = index === 3 ? 0 : fees[index];
    db.run(
      `INSERT INTO fee_charges (id, firm_id, client_id, competence, amount_cents, paid_cents,
       due_date, paid_at, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
      prevId,
      firmId,
      clientIds[index],
      prevCompetence,
      fees[index],
      prevPaid,
      `${prevCompetence}-10`,
      index === 3 ? "" : `${prevCompetence}-09`,
      nowIso(),
    );
    if (prevPaid)
      pay(prevId, clientIds[index], prevPaid, `${prevCompetence}-09`, 0);
    const curId = id("hon");
    const curPaid = index === 1 ? Math.floor(fees[index] / 2) : 0;
    db.run(
      `INSERT INTO fee_charges (id, firm_id, client_id, competence, amount_cents, paid_cents,
       due_date, created_at) VALUES (?,?,?,?,?,?,?,?)`,
      curId,
      firmId,
      clientIds[index],
      competence,
      fees[index],
      curPaid,
      `${competence}-10`,
      nowIso(),
    );
    if (curPaid)
      pay(curId, clientIds[index], curPaid, today, fees[index] - curPaid);
  });

  const pdf = "data:application/pdf;base64,JVBERi0xLjQKJUVPRgo=";
  const docs: [number, string, string][] = [
    [0, "fiscal", "notas-de-saida-exemplo.pdf"],
    [1, "folha", "folha-de-pagamento-exemplo.pdf"],
    [2, "contabil", "balancete-exemplo.pdf"],
    [4, "societario", "contrato-social-exemplo.pdf"],
  ];
  for (const [index, category, name] of docs)
    db.run(
      `INSERT INTO documents (id, firm_id, client_id, competence, category, name, data, created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
      id("doc"),
      firmId,
      clientIds[index],
      competence,
      category,
      name,
      pdf,
      nowIso(),
    );
}
