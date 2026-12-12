import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeCuisine,
  distinctCuisines,
  MAX_CUISINE_LEN,
  MAX_CUISINE_OPTIONS,
} from "./cuisine.mjs";

// normalizeCuisine cleans one hand-typed Cuisine cell from the sheet.

test("keeps a normal value as typed", () => {
  assert.equal(normalizeCuisine("Pacific Islander"), "Pacific Islander");
  assert.equal(normalizeCuisine("Tex-Mex and Southwestern"), "Tex-Mex and Southwestern");
});

test("trims and collapses whitespace", () => {
  assert.equal(normalizeCuisine("  East   African "), "East African");
  assert.equal(normalizeCuisine("Southeast\tAsian"), "Southeast Asian");
});

test("treats blank and N/A as no cuisine", () => {
  assert.equal(normalizeCuisine(""), undefined);
  assert.equal(normalizeCuisine("   "), undefined);
  assert.equal(normalizeCuisine("N/A"), undefined);
  assert.equal(normalizeCuisine("n/a"), undefined);
  assert.equal(normalizeCuisine(" N/A "), undefined);
});

test("strips control characters", () => {
  assert.equal(normalizeCuisine("Carib\u0000bean"), "Carib bean");
  assert.equal(normalizeCuisine("Caribbean\u007f"), "Caribbean");
  assert.equal(normalizeCuisine("\u001bCaribbean"), "Caribbean");
});

test("rejects values longer than the limit", () => {
  assert.equal(normalizeCuisine("x".repeat(MAX_CUISINE_LEN)), "x".repeat(MAX_CUISINE_LEN));
  assert.equal(normalizeCuisine("x".repeat(MAX_CUISINE_LEN + 1)), undefined);
});

test("rejects non-string input", () => {
  assert.equal(normalizeCuisine(undefined), undefined);
  assert.equal(normalizeCuisine(null), undefined);
  assert.equal(normalizeCuisine(42), undefined);
  assert.equal(normalizeCuisine(["Caribbean"]), undefined);
});

// distinctCuisines builds the filter options and the list given to the model.

test("dedupes without regard to case, keeping the most common spelling", () => {
  assert.deepEqual(distinctCuisines(["Caribbean", "caribbean", "CARIBBEAN"]), ["Caribbean"]);
  assert.deepEqual(distinctCuisines(["caribbean", "Caribbean", "Caribbean"]), ["Caribbean"]);
});

test("sorts and skips empty or non-string values", () => {
  assert.deepEqual(
    distinctCuisines(["Thai", "", undefined, "Caribbean", "East African", null]),
    ["Caribbean", "East African", "Thai"],
  );
});

test("caps the number of options", () => {
  const many = Array.from({ length: MAX_CUISINE_OPTIONS + 25 }, (_, i) => `Cuisine ${String(i).padStart(3, "0")}`);
  assert.equal(distinctCuisines(many).length, MAX_CUISINE_OPTIONS);
});
