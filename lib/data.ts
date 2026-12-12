import Papa from "papaparse";
import type { Recipe } from "./types";
import { normalizeCuisine } from "@/scripts/lib/cuisine.mjs";

interface SheetMeta {
  /** 0-based column index of each writable/keyable field in the source sheet. */
  nameCol: number | null;
  triedTagCol: number | null;
  notesCol: number | null;
  linkCol: number | null;
  rejectedLinksCol: number | null;
  /** Row number (1-based) of the first data row (header is assumed at row 1). */
  firstDataRow: number;
}

interface CacheEntry {
  recipes: Recipe[];
  meta: SheetMeta;
  fetchedAt: number;
}

let cache: CacheEntry | null = null;

function ttlMs(): number {
  const seconds = Number(process.env.SHEET_CACHE_TTL_SECONDS ?? 300);
  return (Number.isFinite(seconds) && seconds > 0 ? seconds : 300) * 1000;
}

function mapHeader(raw: string): keyof Recipe | null {
  const h = raw.toLowerCase().replace(/\s+/g, " ").trim();
  // Exact match, so a future header such as "Cuisine notes" is not captured.
  if (h === "cuisine") return "cuisine";
  if (h.includes("book")) return "book";
  if (h.includes("author")) return "author";
  if (h.includes("recipe name") || h === "name" || h === "recipe") return "name";
  if (h.includes("page")) return "page";
  if (h.includes("category")) return "category";
  if (h.includes("main ingredient") || h === "ingredient" || h === "ingredients")
    return "ingredients";
  // Must precede the "link" check below: "Rejected links" also contains "link".
  if (h.includes("rejected")) return "rejectedLinks";
  if (h.includes("link") || h.includes("url")) return "link";
  if (h.includes("tried")) return "triedTags";
  if (h.includes("note") || h.includes("prep")) return "notes";
  return null;
}

function rowToRecipe(
  row: Record<string, string>,
  headerMap: Map<string, keyof Recipe>,
  id: number,
  rowNumber: number,
): Recipe | null {
  const recipe: Recipe = {
    id,
    book: "",
    author: "",
    name: "",
    page: "",
    category: "",
    ingredients: [],
    link: "",
    triedTags: [],
    notes: "",
    rejectedLinks: [],
    row: rowNumber,
  };

  for (const [rawHeader, value] of Object.entries(row)) {
    const field = headerMap.get(rawHeader);
    if (!field) continue;
    const clean = (value ?? "").trim();
    if (field === "ingredients") {
      recipe.ingredients = clean
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (field === "triedTags") {
      // A recipe can hold more than one verdict; they're stored comma-separated
      // in the cell. No verdict value contains a comma, so this is unambiguous.
      recipe.triedTags = clean
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (field === "rejectedLinks") {
      // URLs can't contain spaces, so whitespace/newlines safely separate them.
      recipe.rejectedLinks = clean
        .split(/\s+/)
        .map((s) => s.trim())
        .filter(Boolean);
    } else if (field === "cuisine") {
      // Hand-typed cell: cleaned and bounded before it reaches the UI or a prompt.
      const cuisine = normalizeCuisine(clean);
      if (cuisine) recipe.cuisine = cuisine;
    } else if (field !== "id" && field !== "row") {
      (recipe[field] as string) = clean;
    }
  }

  // Only trust http(s) links (guards against javascript:/data: URLs in a cell).
  if (recipe.link && !/^https?:\/\//i.test(recipe.link)) recipe.link = "";

  // Skip blank rows and non-data rows (legend/summary tables).
  if (!recipe.name && !recipe.book) return null;

  return recipe;
}

async function fetchAndParse(
  url: string,
): Promise<{ recipes: Recipe[]; meta: SheetMeta }> {
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) {
    throw new Error(
      `Failed to fetch sheet CSV (HTTP ${res.status}). Check that SHEET_CSV_URL is a valid published/exported CSV link.`,
    );
  }
  const text = await res.text();

  // Note: we do NOT skip empty lines, so row numbers stay aligned with the
  // source sheet (header assumed at row 1, data from row 2) for write-back.
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: false,
  });

  const fields = parsed.meta.fields ?? [];
  const headerMap = new Map<string, keyof Recipe>();
  const colIndex: Partial<Record<keyof Recipe, number>> = {};
  fields.forEach((f, i) => {
    const mapped = mapHeader(f);
    if (mapped && !headerMap.has(f) && colIndex[mapped] === undefined) {
      headerMap.set(f, mapped);
      colIndex[mapped] = i;
    }
  });

  if (!headerMap.size) {
    throw new Error(
      "Could not recognize any columns in the sheet. Expected headers like Book title, Author, Recipe name, Category, Main ingredient.",
    );
  }

  const recipes: Recipe[] = [];
  let id = 0;
  parsed.data.forEach((row, i) => {
    const recipe = rowToRecipe(row, headerMap, id, i + 2);
    if (recipe) {
      recipes.push(recipe);
      id += 1;
    }
  });

  const meta: SheetMeta = {
    nameCol: colIndex.name ?? null,
    triedTagCol: colIndex.triedTags ?? null,
    notesCol: colIndex.notes ?? null,
    linkCol: colIndex.link ?? null,
    rejectedLinksCol: colIndex.rejectedLinks ?? null,
    firstDataRow: 2,
  };

  return { recipes, meta };
}

export async function getRecipes(forceRefresh = false): Promise<Recipe[]> {
  return (await getCatalogue(forceRefresh)).recipes;
}

export async function getSheetMeta(): Promise<SheetMeta> {
  return (await getCatalogue(false)).meta;
}

async function getCatalogue(
  forceRefresh: boolean,
): Promise<{ recipes: Recipe[]; meta: SheetMeta }> {
  const url = process.env.SHEET_CSV_URL;
  if (!url) {
    throw new Error(
      "SHEET_CSV_URL is not set. Add your published/exported Google Sheet CSV link to the environment.",
    );
  }

  const now = Date.now();
  if (!forceRefresh && cache && now - cache.fetchedAt < ttlMs()) {
    return { recipes: cache.recipes, meta: cache.meta };
  }

  try {
    const { recipes, meta } = await fetchAndParse(url);
    cache = { recipes, meta, fetchedAt: now };
    return { recipes, meta };
  } catch (err) {
    if (cache) return { recipes: cache.recipes, meta: cache.meta };
    throw err;
  }
}

/** Invalidate the in-memory cache (e.g. after a write-back). */
export function invalidateCache(): void {
  cache = null;
}
