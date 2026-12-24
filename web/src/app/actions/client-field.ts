import type { Field } from "../core/modal.types";
import { clientOptions } from "../core/selectors";
import type { Store } from "../core/store";
import { openClient } from "./clients";

export function clientField(
  s: Store,
  opts: {
    half?: boolean;
    required?: boolean;
    placeholder?: boolean;
    value?: string;
  } = {},
): Field {
  return {
    key: "clientId",
    label: s.t("common.client"),
    type: "select",
    optionsFn: () =>
      opts.placeholder
        ? [{ value: "", label: "—" }, ...clientOptions(s)]
        : clientOptions(s),
    required: opts.required ?? true,
    half: opts.half,
    create: {
      label: s.t("cl.new"),
      run: (pick) => openClient(s, undefined, pick),
    },
  };
}
