export const WORKOUT_TYPE_VALUE_TO_SPORT: Record<number, string> = {
  1: "Swim",
  2: "Bike",
  3: "Run",
  4: "Brick",
  5: "Crosstrain",
  6: "Race",
  7: "DayOff",
  8: "MtnBike",
  9: "Strength",
  10: "Custom",
  11: "XCSki",
  12: "Rowing",
  13: "Walk",
  29: "Strength",
  100: "Other",
};

export function sportFromTypeValue(value: number | string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const numeric = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(numeric)) return null;
  return WORKOUT_TYPE_VALUE_TO_SPORT[numeric] ?? null;
}
