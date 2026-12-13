export type Row = Record<string, string | number | boolean | null>;
export interface Field {
  key: string;
  label: string;
  type:
    | "text"
    | "money"
    | "number"
    | "date"
    | "textarea"
    | "picker"
    | "photo"
    | "file"
    | "password";
  options?: { value: string; label: string }[];
  hint?: string;
}
export interface ChecklistItem {
  label: string;
  done: boolean;
}
