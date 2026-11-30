import { translate as tr, useLanguage, getLanguage } from "@/i18n";
import {
  Apple, Bed, Bike, BookOpen, Brain, Briefcase, CircleCheck, Coffee, Droplets, Dumbbell, Footprints,
  Heart, Languages, Leaf, Lightbulb, Moon, Music, Palette, PenLine, PiggyBank, Smartphone, Sparkles,
  Sun, Sunrise, Target, Timer, Users, Utensils, type LucideIcon,
} from "lucide-react";
import type { CSSProperties } from "react";

import type { TrackingType } from "./scoring";

export const HABIT_ICONS: Record<string, LucideIcon> = {
  "circle-check": CircleCheck, sunrise: Sunrise, sun: Sun, moon: Moon, bed: Bed, dumbbell: Dumbbell,
  bike: Bike, footprints: Footprints, droplets: Droplets, apple: Apple, utensils: Utensils, coffee: Coffee,
  "book-open": BookOpen, brain: Brain, lightbulb: Lightbulb, languages: Languages, "pen-line": PenLine,
  briefcase: Briefcase, target: Target, timer: Timer, smartphone: Smartphone, heart: Heart, leaf: Leaf,
  music: Music, palette: Palette, "piggy-bank": PiggyBank, users: Users, sparkles: Sparkles,
};

export const HABIT_COLORS = ["green", "teal", "sky", "blue", "violet", "rose", "amber", "slate"] as const;
export const COLOR_LABELS: Record<string, string> = {
  green: "เขียว", teal: "เขียวน้ำทะเล", sky: "ฟ้า", blue: "น้ำเงิน", violet: "ม่วง", rose: "ชมพู", amber: "เหลืองอำพัน", slate: "เทา",
};

export const habitColorVar = (color: string) => `var(--habit-${HABIT_COLORS.includes(color as never) ? color : "green"})`;

export const habitTint = (color: string): CSSProperties => ({
  color: habitColorVar(color),
  backgroundColor: `color-mix(in oklab, ${habitColorVar(color)} 14%, transparent)`,
});

export const TRACKING_LABELS: Record<TrackingType, string> = {
  checkbox: "เช็กลิสต์ (สำเร็จ / ไม่สำเร็จ)",
  percentage: "เปอร์เซ็นต์",
  number: "ตัวเลข",
  duration: "ระยะเวลา (นาที)",
  count: "จำนวนครั้ง",
};

export const TRACKING_SHORT: Record<TrackingType, string> = {
  checkbox: "เช็กลิสต์", percentage: "เปอร์เซ็นต์", number: "ตัวเลข", duration: "ระยะเวลา", count: "จำนวนครั้ง",
};

export function defaultUnit(t: TrackingType): string | null {
  return t === "percentage" ? "%" : t === "duration" ? tr("นาที") : t === "count" ? tr("ครั้ง") : null;
}

export function formatNumber(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "–";
  return n.toLocaleString(getLanguage(), { maximumFractionDigits: digits });
}

export function formatPct(n: number | null | undefined): string {
  return n === null || n === undefined ? "–" : `${formatNumber(n)}%`;
}

export function formatTarget(h: { tracking_type: TrackingType; target: number; unit: string | null; direction: string }): string {
  if (h.tracking_type === "checkbox") return tr("ทำให้สำเร็จ");
  const prefix = h.direction === "at_most" ? tr("ไม่เกิน ") : "";
  return `${prefix}${formatNumber(Number(h.target))} ${tr(h.unit ?? "")}`.trim();
}

export function formatValue(h: { tracking_type: TrackingType; unit: string | null }, value: number): string {
  if (h.tracking_type === "checkbox") return value >= 1 ? tr("สำเร็จ") : tr("ไม่สำเร็จ");
  return `${formatNumber(value)} ${h.unit ?? ""}`.trim();
}

export function HabitIcon({ icon, color, className = "size-9" }: { icon: string; color: string; className?: string }) {
  useLanguage();
  const Icon = HABIT_ICONS[icon] ?? CircleCheck;
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-xl ${className}`} style={habitTint(color)}>
      <Icon className="size-[55%]" strokeWidth={2} />
    </span>
  );
}
