import { Component, Input } from "@angular/core";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleDashed,
  CircleMinus,
  Download,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  Gauge,
  Info,
  Landmark,
  LayoutList,
  ListChecks,
  LucideAngularModule,
  type LucideIconData,
  Mail,
  Menu,
  MoreHorizontal,
  Pencil,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Stamp,
  Trash2,
  Upload,
  Users,
  UserRound,
  Wallet,
  X,
  CalendarClock,
  LogOut,
  Undo2,
  Printer,
  KeyRound,
  FileBadge,
  Settings,
} from "lucide-angular";

const ICONS: Record<string, LucideIconData> = {
  alert: AlertTriangle,
  arrow: ArrowRight,
  ban: Ban,
  calendar: CalendarDays,
  check: Check,
  "check-circle": CheckCircle2,
  down: ChevronDown,
  left: ChevronLeft,
  right: ChevronRight,
  circle: Circle,
  dashed: CircleDashed,
  minus: CircleMinus,
  download: Download,
  eye: Eye,
  "eye-off": EyeOff,
  file: FileText,
  folder: FolderOpen,
  gauge: Gauge,
  info: Info,
  landmark: Landmark,
  list: LayoutList,
  tasks: ListChecks,
  mail: Mail,
  menu: Menu,
  more: MoreHorizontal,
  edit: Pencil,
  plus: Plus,
  receipt: Receipt,
  search: Search,
  shield: ShieldCheck,
  stamp: Stamp,
  trash: Trash2,
  upload: Upload,
  users: Users,
  user: UserRound,
  wallet: Wallet,
  x: X,
  clock: CalendarClock,
  logout: LogOut,
  undo: Undo2,
  print: Printer,
  key: KeyRound,
  cert: FileBadge,
  settings: Settings,
};

/** Ícone de pacote Lucide (ISC); todos os ícones de UI passam por aqui. */
@Component({
  selector: "app-icon",
  standalone: true,
  imports: [LucideAngularModule],
  template: `<lucide-icon
    [img]="data"
    [size]="size"
    [strokeWidth]="stroke"
    aria-hidden="true"
  />`,
  styles: [":host{display:inline-flex;flex:none;line-height:0}"],
})
export class Icon {
  @Input() name = "info";
  @Input() size = 16;
  @Input() stroke = 1.75;
  get data(): LucideIconData {
    return ICONS[this.name] ?? Info;
  }
}
