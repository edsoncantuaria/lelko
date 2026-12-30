import { Component, Input, inject } from "@angular/core";
import { Icon } from "./icon";
import { stateInfo } from "../core/selectors";
import { Store } from "../core/store";

/** Situação com forma (ícone) e cor, nunca só cor. */
@Component({
  selector: "app-status",
  standalone: true,
  imports: [Icon],
  template: `<app-icon [name]="info.icon" [size]="14" stroke="2" />{{ text }}`,
  styleUrl: "./status.css",
  host: {
    "[class]": "'tone-' + info.tone",
    "[class.stamped]": "info.label.startsWith('st.delivered')",
  },
})
export class Status {
  private store = inject(Store);
  @Input() state: unknown = "";
  get info() {
    return stateInfo(this.state);
  }
  get text() {
    return this.store.t(this.info.label);
  }
}
