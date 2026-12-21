import type { Option } from "./types";

export type FieldType =
  | "text"
  | "email"
  | "password"
  | "document"
  | "money"
  | "number"
  | "date"
  | "month"
  | "textarea"
  | "select"
  | "photo"
  | "file"
  | "checklist";

export interface Field {
  key: string;
  label: string;
  type: FieldType;
  options?: Option[];
  required?: boolean;
  hint?: string;
  half?: boolean;
  /** valor mínimo em centavos para campos money */
  minMoney?: number;
}

export interface ModalSpec {
  title: string;
  intro?: string;
  fields: Field[];
  values: Record<string, string>;
  submit: string;
  danger?: boolean;
  run: (values: Record<string, string>) => Promise<void>;
}

export interface ConfirmSpec {
  title: string;
  body: string;
  confirm: string;
  danger?: boolean;
  run: () => Promise<void>;
}

export interface Toast {
  id: number;
  text: string;
  error: boolean;
  action?: { label: string; run: () => void };
}
