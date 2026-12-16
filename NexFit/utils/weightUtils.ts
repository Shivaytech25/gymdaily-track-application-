import AsyncStorage from "@react-native-async-storage/async-storage";

export type WeightUnit = "kg" | "lb";

export const WEIGHT_UNITS_STORAGE_KEY = "@nexfit_units";
export const KG_TO_LB = 2.2046226218;

export async function getSavedWeightUnit(): Promise<WeightUnit> {
  try {
    const saved = await AsyncStorage.getItem(WEIGHT_UNITS_STORAGE_KEY);
    return saved === "lb" ? "lb" : "kg";
  } catch {
    return "kg";
  }
}

export function kgToDisplayWeight(
  kg: number,
  unit: WeightUnit,
  decimals = 1,
): number {
  const converted = unit === "lb" ? kg * KG_TO_LB : kg;
  const factor = 10 ** decimals;
  return Math.round(converted * factor) / factor;
}

export function displayWeightToKg(value: number, unit: WeightUnit): number {
  if (unit === "kg") {
    return Math.round(value * 100) / 100;
  }
  return Math.round((value / KG_TO_LB) * 100) / 100;
}

export function formatWeightValue(
  kg: number | null | undefined,
  unit: WeightUnit,
  decimals = 1,
): string {
  if (kg == null || !Number.isFinite(kg)) {
    return `— ${unit}`;
  }
  return `${kgToDisplayWeight(kg, unit, decimals).toFixed(decimals)} ${unit}`;
}
