export type Row = Record<string, string | number | boolean | null>;
export interface ChecklistItem {
  label: string;
  done: boolean;
}
export type Task = Row & { checklist: ChecklistItem[] };
export interface Option {
  value: string;
  label: string;
}
export interface Plan {
  key: string;
  name: string;
  priceCents: number;
  maxClients: number;
  maxUsers: number;
}
export interface Billing {
  plan: string;
  plans: Plan[];
  stripeModoTeste: boolean;
  usage: { clients: number; users: number };
  charges: Row[];
}
export type ViewKey =
  | "mesa"
  | "calendario"
  | "tarefas"
  | "documentos"
  | "clientes"
  | "certidoes"
  | "certificados"
  | "honorarios"
  | "relatorio"
  | "conta";
export const VIEWS: ViewKey[] = [
  "mesa",
  "calendario",
  "tarefas",
  "documentos",
  "clientes",
  "certidoes",
  "certificados",
  "honorarios",
  "relatorio",
  "conta",
];
