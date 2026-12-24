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
body{margin:0;padding:0 16px;background:#f6f7f6;color:#111614;font:14.5px/1.5 "Plus Jakarta Sans Variable","Plus Jakarta Sans",system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:640px;margin:32px auto;background:#fff;border:1px solid rgb(17 22 20 / .1);border-top:3px solid #0e7a5f;border-radius:4px;box-shadow:0 1px 2px rgb(17 17 16 / .05),0 18px 40px -24px rgb(17 17 16 / .28);padding:40px}
h1{font-size:26px;font-weight:700;line-height:1.2;letter-spacing:-.025em;margin:16px 0 4px}
.logo{width:48px;height:48px;object-fit:contain;border-radius:4px;display:block;margin-bottom:12px}
p{margin:0 0 4px}
.muted{color:#56615c}.row{display:flex;justify-content:space-between;gap:16px;padding:12px 0;border-top:1px solid rgb(17 22 20 / .1)}
.row>:last-child{text-align:right}
h1+.muted{margin-bottom:24px;font:500 12px/1.5 "JetBrains Mono Variable",ui-monospace,monospace;letter-spacing:.04em}
.total{font-size:22px;font-weight:700;line-height:1.2;letter-spacing:-.025em;color:#0b6450}
button{margin-top:24px;min-height:40px;background:#0e7a5f;color:#fff;border:0;border-radius:3px;padding:0 18px;font:600 14px/1 "Plus Jakarta Sans Variable","Plus Jakarta Sans",system-ui,sans-serif;cursor:pointer}
button:hover{background:#0b6450}
button:focus-visible{outline:2px solid #0e7a5f;outline-offset:2px}
@media print{body{background:#fff;padding:0}main{border:0;box-shadow:none;margin:0 auto}button{display:none}}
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
