import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clampStickerSize,
  getSticker,
  MAX_STICKER_SIZE,
  MIN_STICKER_SIZE,
  stickerLayout,
  STICKERS,
  type Sticker,
} from "./stickers.ts";

test("there are twelve original stickers in the catalogue", () => {
  assert.equal(STICKERS.length, 12);
  assert.equal(new Set(STICKERS.map((sticker) => sticker.id)).size, 12);
  assert.ok(STICKERS.every((sticker) => getSticker(sticker.id)?.src));
});

test("sticker geometry scales linearly with the canvas", () => {
  const sticker: Sticker = {
    id: "layout-test",
    stickerId: "rainbow",
    x: 0.3,
    y: 0.6,
    size: 0.25,
    rotation: 22,
  };
  const definition = getSticker("rainbow");
  assert.ok(definition);

  const one = stickerLayout(sticker, 400, 600, definition);
  const two = stickerLayout(sticker, 800, 1200, definition);

  assert.equal(two.cx, one.cx * 2);
  assert.equal(two.cy, one.cy * 2);
  assert.equal(two.width, one.width * 2);
  assert.equal(two.height, one.height * 2);
  assert.equal(one.width, 100);
  assert.equal(one.height, 100 / (definition.width / definition.height));
  assert.equal(one.rotation, 22);
});

test("sticker size is clamped to touch-friendly bounds", () => {
  assert.equal(clampStickerSize(0), MIN_STICKER_SIZE);
  assert.equal(clampStickerSize(10), MAX_STICKER_SIZE);
  assert.equal(clampStickerSize(0.2), 0.2);
});
