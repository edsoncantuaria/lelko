import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
} from "@angular/core";
import { Avatar } from "./avatar";
import { Icon } from "./icon";
import { TPipe } from "../core/t.pipe";

const LIMITS = { photo: 1_000_000, file: 2_000_000 };

/** Botão de arquivo próprio; o seletor do sistema só abre por trás dele. */
@Component({
  selector: "app-file",
  standalone: true,
  imports: [Avatar, Icon, TPipe],
  template: `
    <div class="row">
      @if (kind === "photo") {
        <app-avatar [src]="value" [name]="name" [size]="48" />
      }
      <div class="col">
        <div class="actions">
          <button type="button" class="btn btn-ghost" (click)="input.click()">
            <app-icon name="upload" [size]="15" />
            {{
              (value
                ? "file.replace"
                : kind === "photo"
                  ? "file.chooseImage"
                  : "file.chooseFile"
              ) | t
            }}
          </button>
          @if (value) {
            <button type="button" class="btn btn-text" (click)="clear()">
              <app-icon name="x" [size]="14" /> {{ "file.remove" | t }}
            </button>
          }
        </div>
        <span class="meta">{{
          fileName ||
            ((kind === "photo" ? "file.photoHint" : "file.fileHint") | t)
        }}</span>
        @if (error) {
          <span class="err" role="alert">{{ error | t }}</span>
        }
      </div>
    </div>
    <input
      #input
      type="file"
      hidden
      [accept]="
        kind === 'photo'
          ? 'image/png,image/jpeg,image/webp'
          : 'application/pdf,image/png,image/jpeg,image/webp'
      "
      (change)="onFile($event)"
    />
  `,
  styles: [
    `
      .row {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .col {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
      }
      .actions {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .meta {
        font-size: 12px;
        color: var(--muted);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .err {
        font-size: 12px;
        color: var(--late);
      }
    `,
  ],
})
export class FilePicker {
  @Input() kind: "photo" | "file" = "photo";
  @Input() value = "";
  @Input() fileName = "";
  @Input() name = "";
  @Output() picked = new EventEmitter<{ data: string; name: string }>();
  @ViewChild("input") input!: ElementRef<HTMLInputElement>;
  error = "";

  clear() {
    this.error = "";
    this.picked.emit({ data: "", name: "" });
  }
  onFile(event: Event) {
    const el = event.target as HTMLInputElement;
    const file = el.files?.[0];
    el.value = "";
    if (!file) return;
    this.error = "";
    const okType =
      this.kind === "photo"
        ? /^image\/(png|jpeg|webp)$/.test(file.type)
        : /^(application\/pdf|image\/(png|jpeg|webp))$/.test(file.type);
    if (!okType) {
      this.error = this.kind === "photo" ? "file.badImage" : "file.badFile";
      return;
    }
    if (file.size > LIMITS[this.kind]) {
      this.error = this.kind === "photo" ? "file.bigImage" : "file.bigFile";
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      this.picked.emit({ data: String(reader.result ?? ""), name: file.name });
    reader.readAsDataURL(file);
  }
}
