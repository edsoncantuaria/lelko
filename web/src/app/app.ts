import { Component, OnInit, inject } from "@angular/core";
import { Auth } from "./auth/auth";
import { Store } from "./core/store";
import { Landing } from "./landing/landing";
import { Shell } from "./shell/shell";

/** Raiz: decide entre landing, entrada e app do escritório. */
@Component({
  selector: "app-root",
  standalone: true,
  imports: [Auth, Landing, Shell],
  template: `
    @if (s.booting) {
      <div class="boot" role="status" aria-live="polite">
        <span class="sr-only">{{ s.t("common.loading") }}</span>
      </div>
    } @else if (s.me) {
      <app-shell />
    } @else if (s.screen === "auth") {
      <app-auth />
    } @else {
      <app-landing />
    }
  `,
  styles: [".boot{min-height:100dvh;background:var(--wine-900)}"],
})
export class App implements OnInit {
  s = inject(Store);
  ngOnInit() {
    void this.s.boot();
  }
}
