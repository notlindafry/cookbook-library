// Cleans the values in the sheet's "Cuisine" column before the app uses them.
// Cuisine cells are typed by hand, so they are treated as untrusted input: they
// end up in the filter UI, on recipe cards, and in the search model's prompt.
// Kept pure and in .mjs (like url-safety.mjs) so `npm test` covers it directly.

/** Longest cuisine value accepted. Anything longer is a data-entry error. */
export const MAX_CUISINE_LEN = 60;

/** Most distinct cuisine values sent to the UI or included in a model prompt. */
export const MAX_CUISINE_OPTIONS = 100;

// ASCII control characters (0x00–0x1F, 0x7F).
const CONTROL_RE = /[\u0000-\u001f\u007f]/g;

/**
 * Normalize one Cuisine cell. Returns the cleaned value with its casing as
 * typed, or undefined when the cell means "no cuisine": blank, "N/A" in any
 * case, not a string, or longer than MAX_CUISINE_LEN after cleaning (a value
 * that long is a data error, and truncating it would hide the error).
 */
export function normalizeCuisine(raw) {
  if (typeof raw !== "string") return undefined;
  const value = raw.replace(CONTROL_RE, " ").replace(/\s+/g, " ").trim();
  if (!value) return undefined;
  if (value.toLowerCase() === "n/a") return undefined;
  if (value.length > MAX_CUISINE_LEN) return undefined;
  return value;
}

/**
 * Distinct cuisine values, compared without regard to case, sorted, and capped
 * at MAX_CUISINE_OPTIONS. Each value is shown in its most common spelling (ties
 * go to the first seen), so one stray "caribbean" can't relabel "Caribbean".
 */
export function distinctCuisines(values) {
  const byKey = new Map(); // lowercased value -> Map(spelling -> count)
  for (const v of values) {
    if (typeof v !== "string" || !v) continue;
    const key = v.toLowerCase();
    if (!byKey.has(key)) byKey.set(key, new Map());
    const spellings = byKey.get(key);
    spellings.set(v, (spellings.get(v) ?? 0) + 1);
  }
  const out = [];
  for (const spellings of byKey.values()) {
    let best = "";
    let bestCount = 0;
    for (const [spelling, count] of spellings) {
      if (count > bestCount) {
        best = spelling;
        bestCount = count;
      }
    }
    out.push(best);
  }
  return out.sort((a, b) => a.localeCompare(b)).slice(0, MAX_CUISINE_OPTIONS);
}
