import {
  Banknote,
  Briefcase,
  Car,
  Coffee,
  CreditCard,
  Ellipsis,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Plane,
  PlusCircle,
  Receipt,
  Scale,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Utensils,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export const ICON_MAP: Record<string, LucideIcon> = {
  banknote: Banknote,
  landmark: Landmark,
  smartphone: Smartphone,
  wallet: Wallet,
  "credit-card": CreditCard,
  utensils: Utensils,
  coffee: Coffee,
  car: Car,
  "shopping-bag": ShoppingBag,
  receipt: Receipt,
  "gamepad-2": Gamepad2,
  "heart-pulse": HeartPulse,
  ellipsis: Ellipsis,
  scale: Scale,
  briefcase: Briefcase,
  sparkles: Sparkles,
  "plus-circle": PlusCircle,
  home: Home,
  gift: Gift,
  "graduation-cap": GraduationCap,
  plane: Plane,
  tag: Tag,
};

export const WALLET_ICON_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "wallet", label: "Dompet" },
  { value: "banknote", label: "Tunai" },
  { value: "landmark", label: "Bank" },
  { value: "smartphone", label: "E-Wallet" },
  { value: "credit-card", label: "Kartu" },
];

export const CATEGORY_ICON_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "utensils", label: "Makan" },
  { value: "coffee", label: "Kopi" },
  { value: "car", label: "Transport" },
  { value: "shopping-bag", label: "Belanja" },
  { value: "receipt", label: "Tagihan" },
  { value: "gamepad-2", label: "Hiburan" },
  { value: "heart-pulse", label: "Kesehatan" },
  { value: "home", label: "Rumah" },
  { value: "gift", label: "Hadiah" },
  { value: "graduation-cap", label: "Pendidikan" },
  { value: "plane", label: "Perjalanan" },
  { value: "briefcase", label: "Kerja" },
  { value: "sparkles", label: "Bonus" },
  { value: "plus-circle", label: "Lainnya" },
  { value: "scale", label: "Penyesuaian" },
  { value: "tag", label: "Label" },
  { value: "ellipsis", label: "Umum" },
];

export const COLOR_SWATCHES: string[] = [
  "#10b981",
  "#0ea5e9",
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#f43f5e",
  "#f97316",
  "#eab308",
  "#14b8a6",
  "#64748b",
];

export function getIconComponent(name: string | null | undefined): LucideIcon {
  if (!name) return Tag;
  return ICON_MAP[name] ?? Tag;
}
