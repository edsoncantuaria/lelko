import type { Hono } from "hono";
import type { Context } from "./context.js";
import { receiptHtml } from "./receipt.js";
import { HttpError } from "./util.js";

/** Recibo de cada recebimento de honorário: inline para imprimir, anexo para baixar. */
export function registerRecibos(app: Hono, ctx: Context) {
  const { db, auth, param } = ctx;
  app.get("/api/fees/payments/:id/receipt", (c) => {
    const me = auth(c);
    const row = db.get<{
      number: string;
      paidOn: string;
      amountCents: number;
      balanceCents: number;
      competence: string;
      chargeCents: number;
      clientName: string;
      clientDocument: string;
      firmName: string;
      firmDocument: string;
      firmLogo: string;
    }>(
      `SELECT p.number, p.paid_on AS paidOn, p.amount_cents AS amountCents,
       p.balance_cents AS balanceCents, f.competence, f.amount_cents AS chargeCents,
       cl.name AS clientName, cl.document AS clientDocument,
       fi.name AS firmName, fi.document AS firmDocument, fi.logo AS firmLogo
       FROM fee_payments p JOIN fee_charges f ON f.id = p.charge_id
       JOIN clients cl ON cl.id = p.client_id JOIN firms fi ON fi.id = p.firm_id
       WHERE p.id = ? AND p.firm_id = ?`,
      param(c),
      me.firmId,
    );
    if (!row) throw new HttpError(404, "Recibo não encontrado.");
    const html = receiptHtml(row);
    const headers: Record<string, string> = {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    };
    if (c.req.query("download") === "1")
      headers["Content-Disposition"] =
        `attachment; filename="recibo-${row.number}.html"`;
    return new Response(html, { headers });
  });
}
