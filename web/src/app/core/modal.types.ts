import type { Option } from "./types";

export type FieldType =
  | "text"
  | "email"
  | "password"
  | "document"
  | "phone"
  | "money"
  | "percent"
  | "number"
  | "date"
  | "month"
  | "textarea"
  | "select"
  | "photo"
  | "file"
  | "checklist";

export interface FieldCreate {
  label: string;
  run: (picked: (id: string) => void) => void;
}

export interface Field {
  key: string;
  label: string;
  type: FieldType;
  options?: Option[];
  /** Opções recalculadas a cada render (refletem cadastros criados no meio do fluxo). */
  optionsFn?: () => Option[];
  required?: boolean;
  hint?: string;
  half?: boolean;
  /** Campos secundários ficam recolhidos em "Mais detalhes". */
  more?: boolean;
  /** Valor mínimo em centavos para campos money. */
  minMoney?: number;
  /** Valor máximo em centavos para campos money. */
  maxMoney?: number;
  /** Limites para campos numéricos. */
  min?: number;
  max?: number;
  /** Validação específica; retorna chave de erro ou vazio. */
  validate?: (value: string) => string;
  /** CTA de cadastro quando a lista de opções está vazia. */
  create?: FieldCreate;
}

export interface ModalSpec {
  title: string;
  intro?: string;
  fields: Field[];
  values: Record<string, string>;
  submit: string;
  danger?: boolean;
  /** Validação cruzada (datas, regras de negócio). */
  validate?: (values: Record<string, string>) => Record<string, string>;
  run: (values: Record<string, string>) => Promise<unknown>;
}

export interface ConfirmSpec {
  title: string;
  body: string;
  confirm: string;
  /** parágrafos extras abaixo do corpo; números de cartão saem em mono */
  details?: string[];
  danger?: boolean;
  run: () => Promise<void>;
}

export type ToastLevel = "info" | "ok" | "error";

export interface Toast {
  id: number;
  text: string;
  level: ToastLevel;
  action?: { label: string; run: () => void };
}
