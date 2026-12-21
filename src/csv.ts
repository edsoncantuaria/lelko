/** CSV para planilha brasileira: separador ';', BOM UTF-8 e proteção contra fórmula. */
export function toCsv(headers: string[], rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    const text = String(v ?? "");
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return /[;"\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const lines = [headers, ...rows].map((r) => r.map(cell).join(";"));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
