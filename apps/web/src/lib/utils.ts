import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(value);
}

export function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

export function occupancyRate(occupied: number, total: number) {
  if (!total) return 0;
  return (occupied / total) * 100;
}

/** David 28 Nov: lot dimensions on the map show as whole feet. */
export function formatFeet(value: number) {
  return Math.round(value);
}

/** Length/width fields in Add spaces — one decimal, no float noise from acre presets. */
export function formatFeetInput(value: number) {
  if (!Number.isFinite(value) || value <= 0) return "";
  return (Math.round(value * 10) / 10).toFixed(1);
}
