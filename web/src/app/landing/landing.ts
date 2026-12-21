import { Component, OnInit, inject } from "@angular/core";
import { dueDateFor, templatesFor } from "../../../../src/catalog";
import { api } from "../core/api";
import { money, monthName, shiftMonth, todayIso } from "../core/format";
import { Store } from "../core/store";
import { TPipe } from "../core/t.pipe";
import type { Plan } from "../core/types";
import { Icon } from "../ui/icon";
import { Lang } from "../ui/lang";
import { Mark } from "../ui/mark";
import { Reveal } from "../ui/reveal";
import { Shuffle } from "../ui/shuffle";
import { RegimeProof } from "./regime-proof";

interface Sheet {
  comp: string;
  month: string;
  year: string;
  count: number;
  state: "closed" | "open" | "next";
}

const SECTIONS = [
  "obligations",
  "documents",
  "tasks",
  "fees",
  "certs",
  "report",
] as const;

/** Landing: hero vinho, faixa de folhas de competência, prova por regime, jornada e planos. */
@Component({
  selector: "app-landing",
  standalone: true,
  imports: [Icon, Lang, Mark, RegimeProof, Reveal, Shuffle, TPipe],
  templateUrl: "./landing.html",
  styleUrl: "./landing.css",
})
export class Landing implements OnInit {
  s = inject(Store);
  plans: Plan[] = [];
  sections = SECTIONS;
  steps = ["client", "generate", "deliver", "bill"] as const;
  armed = false;
  stripRegime = "simples";

  async ngOnInit() {
    try {
      this.plans = (await api<{ plans: Plan[] }>("/api/plans")).plans;
    } catch {
      this.plans = [];
    }
  }
  /** Seis folhas: três já fechadas, a atual e duas à frente, contadas pelo catálogo real do regime. */
  get sheets(): Sheet[] {
    const now = todayIso().slice(0, 7);
    return [-3, -2, -1, 0, 1, 2].map((delta) => {
      const comp = shiftMonth(now, delta);
      const [year, m] = comp.split("-");
      return {
        comp,
        month: monthName(this.s.lang, Number(m), "short"),
        year,
        count: this.armed ? templatesFor(this.stripRegime, comp).length : 0,
        state: delta < 0 ? "closed" : delta === 0 ? "open" : "next",
      };
    });
  }
  due(comp: string) {
    return dueDateFor(templatesFor(this.stripRegime, comp)[0], comp)
      .slice(5)
      .split("-")
      .reverse()
      .join("/");
  }
  price = (cents: number) => money(this.s.lang, cents);
  scrollTo(id: string) {
    document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }
  start() {
    this.s.openAuth("register");
  }
  login() {
    this.s.openAuth("login");
  }
}
