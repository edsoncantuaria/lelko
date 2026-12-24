const esc = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ] ?? ch,
  );
const brl = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const br = (iso: string) => iso.split("-").reverse().join("/");

export interface ReceiptData {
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
  firmLogo?: string;
}

/** Recibo de honorários em HTML autônomo, imprimível e baixável. */
export function receiptHtml(r: ReceiptData): string {
  const [y, m] = r.competence.split("-");
  const quitado = r.balanceCents === 0;
  const logoHtml = r.firmLogo
    ? '<img class="logo" src="' + esc(r.firmLogo) + '" alt="">'
    : "";
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>Recibo ${esc(r.number)}</title>
<style>
body{margin:0;background:#f1e8e0;color:#2a151c;font:15px/1.5 "Instrument Sans",system-ui,sans-serif}
main{max-width:640px;margin:32px auto;background:#faf7f2;border:1px solid #e4d5cc;padding:40px}
h1{font:600 28px/1.1 Newsreader,Georgia,serif;margin:0 0 4px}
.logo{width:48px;height:48px;object-fit:contain;border-radius:8px;display:block;margin-bottom:8px}
.muted{color:#6b4a52}.row{display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-top:1px solid #e4d5cc}
.total{font:600 24px/1 Newsreader,Georgia,serif}
button{margin-top:24px;background:#b87333;color:#fff;border:0;padding:10px 18px;font:600 14px inherit;cursor:pointer}
@media print{body{background:#fff}main{border:0;margin:0}button{display:none}}
</style></head><body><main>
${logoHtml}
<p class="muted">${esc(r.firmName)}${r.firmDocument ? " · " + esc(r.firmDocument) : ""}</p>
<h1>Recibo nº ${esc(r.number)}</h1>
<p class="muted">Emitido em ${br(r.paidOn)}</p>
<div class="row"><span>Recebido de</span><strong>${esc(r.clientName)}${r.clientDocument ? " · " + esc(r.clientDocument) : ""}</strong></div>
<div class="row"><span>Referente a</span><strong>Honorários contábeis · competência ${m}/${y}</strong></div>
<div class="row"><span>Valor da cobrança</span><span>${brl(r.chargeCents)}</span></div>
<div class="row"><span>Valor recebido</span><span class="total">${brl(r.amountCents)}</span></div>
<div class="row"><span>Saldo após este recibo</span><strong>${quitado ? "Quitado" : brl(r.balanceCents)}</strong></div>
<button onclick="window.print()">Imprimir</button>
</main></body></html>`;
}
