import assert from "node:assert/strict";
import { test } from "node:test";
import { applyLook } from "./pipeline.ts";
import { DEFAULT_LOOK } from "./types.ts";
import type { FilterId } from "./types.ts";

/**
 * A fixed 2×2 RGBA image: red, green, blue, mid grey.
 * Every expectation below is written out by hand so a change in rounding or
 * colour maths is caught rather than silently matching a snapshot.
 */
const WIDTH = 2;
const HEIGHT = 2;
const SOURCE = new Uint8ClampedArray([
  255, 0, 0, 255,
  0, 255, 0, 255,
  0, 0, 255, 255,
  128, 128, 128, 255,
]);

function grade(filter: FilterId): number[] {
  const look = { ...DEFAULT_LOOK, filter };
  return Array.from(applyLook(SOURCE, WIDTH, HEIGHT, look));
}

test("bw converts through Rec. 709 luma with contrast", () => {
  assert.deepEqual(grade("bw"), [
    44, 44, 44, 255,
    190, 190, 190, 255,
    3, 3, 3, 255,
    128, 128, 128, 255,
  ]);
});

test("sepia uses the classic channel matrix", () => {
  assert.deepEqual(grade("sepia"), [
    100, 89, 69, 255,
    196, 175, 136, 255,
    48, 43, 33, 255,
    173, 154, 120, 255,
  ]);
});

test("warm lifts red, keeps green, and pulls blue down", () => {
  assert.deepEqual(grade("warm"), [
    255, 3, 0, 255,
    8, 255, 0, 255,
    8, 3, 230, 255,
    148, 134, 115, 255,
  ]);
});

test("grading returns a copy and never mutates the source", () => {
  const original = new Uint8ClampedArray(SOURCE);
  const graded = applyLook(SOURCE, WIDTH, HEIGHT, {
    ...DEFAULT_LOOK,
    filter: "grain",
    brightness: 24,
    contrast: 30,
    vignette: true,
  });

  assert.notStrictEqual(graded, SOURCE);
  assert.deepEqual(Array.from(SOURCE), Array.from(original));
});

test("grain is seeded, so repeated renders match exactly", () => {
  assert.deepEqual(grade("grain"), grade("grain"));
});
