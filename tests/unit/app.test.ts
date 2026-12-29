import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { SCREENSHOTS } from "../../src/data/screenshots.ts";
import { imageSize } from "../../tools/lib/images.ts";

const asset = (path: string): string => fileURLToPath(new URL(`../../public/${path}`, import.meta.url));

test("the app icons have their sizes", () => {
  for (const [path, side] of [
    ["app/icon-192.png", 192],
    ["app/icon-512.png", 512],
    ["app/icon-maskable-512.png", 512],
    ["apple-touch-icon.png", 180],
  ] as const) {
    assert.deepEqual(imageSize(asset(path)), { width: side, height: side }, path);
  }
});

test("the favicon holds its three sizes", () => {
  const data = readFileSync(asset("favicon.ico"));
  assert.deepEqual(
    Array.from({ length: data.readUInt16LE(4) }, (_, index) => data.readUInt8(6 + 16 * index)),
    [16, 32, 48],
  );
});

test("the screenshots of the install dialog have their sizes", () => {
  for (const { form, width, height, scale } of SCREENSHOTS) {
    for (const language of ["en", "es"]) {
      assert.deepEqual(imageSize(asset(`app/screenshot-${form}-${language}.png`)), { width: width * scale, height: height * scale });
    }
  }
});
