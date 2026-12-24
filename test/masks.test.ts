import { describe, expect, it } from "vitest";
import {
  documentErrorKey,
  isValidCnpj,
  isValidCpf,
  isValidIsoDate,
  isValidMonth,
  isValidPhone,
  maskPhone,
  moneyInput,
  parseDecimal,
  parseMoney,
  percentInput,
  phoneDigits,
  telHref,
  whatsappHref,
} from "../web/src/app/core/format.js";

describe("máscaras e validações brasileiras", () => {
  it("formata telefone fixo e celular, inclusive colado com +55/55", () => {
    expect(maskPhone("11987654321")).toBe("(11) 98765-4321");
    expect(maskPhone("+55 (11) 98765-4321")).toBe("(11) 98765-4321");
    expect(maskPhone("5511987654321")).toBe("(11) 98765-4321");
    expect(maskPhone("1134567890")).toBe("(11) 3456-7890");
    expect(maskPhone("553134567890")).toBe("(31) 3456-7890");
    expect(phoneDigits("+55 11 98765-4321")).toBe("11987654321");
    expect(telHref("(11) 98765-4321")).toBe("tel:+5511987654321");
    expect(whatsappHref("+55 (11) 98765-4321")).toBe(
      "https://wa.me/5511987654321",
    );
    expect(isValidPhone("(11) 98765-4321")).toBe(true);
    expect(isValidPhone("(11) 3456-7890")).toBe(true);
    expect(isValidPhone("(11) 3456")).toBe(false);
  });
  it("valida dígitos verificadores de CPF e CNPJ", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("111.444.777-35")).toBe(true);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("12.345.678/0001-95")).toBe(true);
    expect(isValidCnpj("11.111.111/0001-11")).toBe(false);
    expect(documentErrorKey("")).toBe("");
    expect(documentErrorKey("123")).toBe("form.document");
    expect(documentErrorKey("529.982.247-25")).toBe("");
    expect(documentErrorKey("111.111.111-11")).toBe("form.cpf");
    expect(documentErrorKey("11.222.333/0001-81")).toBe("");
    expect(documentErrorKey("11.111.111/0001-11")).toBe("form.cnpj");
  });
  it("rejeita datas impossíveis e competências inválidas", () => {
    expect(isValidIsoDate("2026-02-28")).toBe(true);
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2026-02-31")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidMonth("2026-12")).toBe(true);
    expect(isValidMonth("2026-13")).toBe(false);
    expect(isValidMonth("2026")).toBe(false);
  });
  it("interpreta valores em reais e formata centavos", () => {
    expect(parseMoney("1.234,56")).toBe(123456);
    expect(parseMoney("1000,00")).toBe(100000);
    expect(parseMoney("R$ 400,00")).toBe(40000);
    expect(parseMoney("400")).toBe(40000);
    expect(parseMoney("")).toBe(0);
    expect(moneyInput(123456)).toBe("1.234,56");
    expect(parseDecimal("4,5")).toBeCloseTo(4.5);
    expect(parseDecimal("-12,25")).toBeCloseTo(-12.25);
    expect(parseDecimal("abc")).toBeNaN();
    expect(percentInput(4.5)).toBe("4,5");
  });
});
