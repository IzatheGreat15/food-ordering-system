"use client";

import Image from "next/image";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Link2,
  Menu,
  Minus,
  Package,
  Pencil,
  Plus,
  StickyNote,
  Truck,
  X,
} from "lucide-react";
import { useRef } from "react";
import type { OrderStatus } from "@/lib/types";

/* ---------- icons (lucide) ---------- */

const ICONS = {
  minus: Minus,
  plus: Plus,
  left: ChevronLeft,
  right: ChevronRight,
  cal: CalendarDays,
  link: Link2,
  truck: Truck,
  check: Check,
  note: StickyNote,
  box: Package,
  edit: Pencil,
  menu: Menu,
  close: X,
  grid: LayoutGrid,
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 18,
  strokeWidth = 1.8,
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
}) {
  const Cmp = ICONS[name];
  return (
    <Cmp
      size={size}
      strokeWidth={strokeWidth}
      aria-hidden="true"
      className="shrink-0"
    />
  );
}

/* ---------- buttons ---------- */

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors active:scale-[.98] disabled:opacity-40 disabled:active:scale-100";

export const primaryBtn = `${base} bg-accent text-white hover:bg-accent-hover`;
export const outlineBtn = `${base} border border-gray-300 bg-surface text-ink hover:bg-gray-50`;

/* ---------- small pieces ---------- */

export function Logo({ size = 34 }: { size?: number }) {
  return (
    <Image
      src="/logo.png"
      alt="Kenzo YumFoods"
      width={size}
      height={size}
      className="shrink-0 rounded-lg object-contain"
      style={{ width: size, height: size }}
    />
  );
}

export function Avatar({ text, size = 34 }: { text: string; size?: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-fg"
      style={{ width: size, height: size }}
    >
      {text}
    </div>
  );
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(16,24,40,.04)] ${className}`}
    >
      {children}
    </div>
  );
}

export function Breadcrumb({ parts }: { parts: string[] }) {
  return (
    <p className="text-sm text-muted">
      {parts.map((p, i) => (
        <span key={p}>
          {i > 0 && <span className="mx-1.5">›</span>}
          <span className={i === parts.length - 1 ? "text-ink" : ""}>{p}</span>
        </span>
      ))}
    </p>
  );
}

const PILLS = {
  packed: ["bg-ok-bg text-ok-fg", "bg-[#16a34a]", "Packed"],
  not_yet: ["bg-warn-bg text-warn-fg", "bg-[#d97706]", "Not packed"],
  needs_repack: ["bg-accent-soft text-accent-fg", "bg-accent", "Needs repack"],
  sold: ["bg-err-bg text-err-fg", "bg-[#dc2626]", "Sold out"],
  delivered: ["bg-info-bg text-info-fg", "bg-[#2563eb]", "Delivered"],
} as const;

export function Pill({
  kind,
  label,
}: {
  kind: OrderStatus | "sold" | "delivered";
  label?: string;
}) {
  const [cls, dot, text] = PILLS[kind];
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-[12.5px] font-medium ${cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label ?? text}
    </span>
  );
}

/** Amber "heads-up" tag, e.g. "Only 5 left". */
export function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md bg-warn-bg px-2.5 text-[12.5px] font-medium text-warn-fg">
      <span className="h-1.5 w-1.5 rounded-full bg-[#d97706]" />
      {children}
    </span>
  );
}

export function Tabs<T extends string>({
  items,
  active,
  onChange,
}: {
  items: { key: T; label: string }[];
  active: T;
  onChange: (k: T) => void;
}) {
  return (
    <div className="flex gap-6" role="tablist">
      {items.map((t) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={active === t.key}
          onClick={() => onChange(t.key)}
          className={`-mb-px h-11 border-b-2 px-0.5 text-sm font-medium ${
            active === t.key
              ? "border-accent text-ink"
              : "border-transparent text-muted"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Segment<T extends string>({
  items,
  active,
  onChange,
  className = "",
}: {
  items: { key: T; label: React.ReactNode }[];
  active: T;
  onChange: (k: T) => void;
  className?: string;
}) {
  return (
    <div
      className={`flex gap-0.5 overflow-x-auto rounded-lg bg-track p-1 ${className}`}
      role="tablist"
    >
      {items.map((t) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={active === t.key}
          onClick={() => onChange(t.key)}
          className={`h-7 shrink-0 rounded-md px-3 text-sm font-medium ${
            active === t.key
              ? "bg-pop text-ink shadow-[0_1px_2px_rgba(16,24,40,.12)]"
              : "text-muted"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** ‹ Tue, Dec 29 › with a tappable label that opens the date picker. */
export function DatePill({
  label,
  value,
  onPrev,
  onNext,
  onPick,
}: {
  label: string;
  value: string;
  onPrev: () => void;
  onNext: () => void;
  onPick: (iso: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const arrow =
    "flex h-9 w-9 items-center justify-center rounded-md text-ink hover:bg-pop";
  return (
    <div className="relative inline-flex h-11 items-center gap-1 rounded-lg bg-thead p-1">
      <button onClick={onPrev} aria-label="Previous day" className={arrow}>
        <Icon name="left" strokeWidth={2} />
      </button>
      <button
        onClick={() => {
          try {
            ref.current?.showPicker();
          } catch {
            ref.current?.focus();
          }
        }}
        aria-label={`${label}. Pick another date`}
        className="flex h-9 items-center gap-2 rounded-md px-2 text-sm font-medium hover:bg-pop"
      >
        <Icon name="cal" size={16} />
        {label}
      </button>
      <button onClick={onNext} aria-label="Next day" className={arrow}>
        <Icon name="right" strokeWidth={2} />
      </button>
      <input
        ref={ref}
        type="date"
        value={value}
        onChange={(e) => e.target.value && onPick(e.target.value)}
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-full h-0 w-0 opacity-0"
      />
    </div>
  );
}
