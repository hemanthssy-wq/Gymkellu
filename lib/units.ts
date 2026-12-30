import type { WeightUnit } from "@/types";

const LB_PER_KG = 2.2046226218;

/** Weights are always stored in kilograms and shown in the member's own unit. */
export function fromKg(kg: number, unit: WeightUnit) {
  const value = unit === "lb" ? kg * LB_PER_KG : kg;
  return Math.round(value * 10) / 10;
}

export function toKg(value: number, unit: WeightUnit) {
  return Math.round((unit === "lb" ? value / LB_PER_KG : value) * 100) / 100;
}

export function formatVolume(kg: number, unit: WeightUnit) {
  return `${Math.round(fromKg(kg, unit)).toLocaleString("en-GB")} ${unit}`;
}
