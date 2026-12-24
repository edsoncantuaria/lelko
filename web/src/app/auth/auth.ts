import { Component, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { api } from "../core/api";
import { Store } from "../core/store";
import { TPipe } from "../core/t.pipe";
import { Icon } from "../ui/icon";
import { Lang } from "../ui/lang";
import { Mark } from "../ui/mark";

/** Entrada, cadastro do escritório e recuperação de senha. */
@Component({
  selector: "app-auth",
  standalone: true,
  imports: [FormsModule, Icon, Lang, Mark, TPipe],
  templateUrl: "./auth.html",
  styleUrl: "./auth.css",
})
export class Auth {
  s = inject(Store);
  form = { firmName: "", name: "", email: "", password: "" };
  show = false;
  busy = false;
  error = "";
  info = "";

  mode(mode: "login" | "register" | "forgot") {
    this.s.authMode = mode;
    this.s.authNotice = "";
    this.error = "";
    this.info = "";
  }
  get emailBad() {
    return !!this.error && !/^\S+@\S+\.\S+$/.test(this.form.email);
  }
  private check(): string {
    const f = this.form;
    const mode = this.s.authMode;
    if (mode === "register" && f.firmName.trim().length < 2)
      return "auth.errFirm";
    if (mode === "register" && f.name.trim().length < 2) return "auth.errName";
    if (mode !== "reset" && !/^\S+@\S+\.\S+$/.test(f.email))
      return "auth.errEmail";
    if (mode !== "forgot" && !f.password) return "auth.errPassword";
    if ((mode === "register" || mode === "reset") && f.password.length < 8)
      return "auth.errPasswordShort";
    return "";
  }
  async submit() {
    if (this.busy) return;
    const problem = this.check();
    if (problem) {
      this.error = this.s.t(problem);
      return;
    }
    this.busy = true;
    this.error = "";
    this.s.authNotice = "";
    const f = this.form;
    try {
      switch (this.s.authMode) {
        case "login":
          await api("/api/auth/login", "POST", {
            email: f.email,
            password: f.password,
          });
          await this.enter();
          break;
        case "register":
          await api("/api/auth/register", "POST", f);
          await this.enter();
          break;
        case "forgot":
          await api("/api/auth/forgot", "POST", { email: f.email });
          this.info = this.s.t("auth.forgotSent");
          break;
        case "reset":
          await api("/api/auth/reset", "POST", {
            token: this.s.resetToken,
            password: f.password,
          });
          history.replaceState(null, "", location.pathname);
          this.s.resetToken = "";
          this.form.password = "";
          this.mode("login");
          this.info = this.s.t("auth.resetDone");
          break;
      }
    } catch (error) {
      this.error = this.s.errorText(error);
    } finally {
      this.busy = false;
    }
  }
  private async enter() {
    await this.s.refreshMe();
    await this.s.reload();
    this.form.password = "";
    this.s.view = "mesa";
    history.replaceState(null, "", `${location.pathname}#/mesa`);
  }
}
