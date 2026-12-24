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
    } @else if (s.bootError) {
      <div class="boot-error" role="alert">
        <h1>{{ s.t("common.errorTitle") }}</h1>
        <p>{{ s.bootError }}</p>
        <button type="button" class="btn btn-primary" (click)="s.retry()">
          {{ s.t("common.retry") }}
        </button>
      </div>
    } @else if (s.me) {
      <app-shell />
    } @else if (s.screen === "auth") {
      <app-auth />
    } @else {
      <app-landing />
    }
  `,
  styles: [
    ".boot{min-height:100dvh;background:var(--bg)}",
    ".boot-error{min-height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;background:var(--bg)}",
    ".boot-error h1{font-size:24px;font-weight:600;letter-spacing:-0.025em}",
    ".boot-error p{color:var(--muted);max-width:44ch}",
  ],
})
export class App implements OnInit {
  s = inject(Store);
  ngOnInit() {
    void this.s.boot();
  }
}
