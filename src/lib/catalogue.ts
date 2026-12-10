export function categoryKey(value: string) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function catalogueOptions(values: string[]) {
  const options = new Map<string, string>();
  for (const raw of values) {
    const label = raw.trim();
    const key = categoryKey(label);
    if (key && !options.has(key)) options.set(key, label);
  }
  return [...options.values()].sort((a, b) => a.localeCompare(b));
}

export function expandCategories(selected: string | undefined, values: string[]) {
  const keys = new Set(selected?.split(",").map(categoryKey));
  return values.filter((value) => keys.has(categoryKey(value)));
}

export function positiveInteger(input: string | undefined) {
  if (typeof input !== "string" || !/^\d+$/.test(input)) return undefined;
  const number = Number(input);
  return number > 0 && number <= 2147483647 ? number : undefined;
}
