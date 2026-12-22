import { describe, expect, it } from "vitest";

import { POKEMON_VISIBLE_OPTIONS } from "@/utils/deckArchetype";
import {
  POKEMON_SPRITE_RECTS,
  POKEMON_SPRITE_SHEET_HEIGHT,
  POKEMON_SPRITE_SHEET_WIDTH
} from "@/utils/pokemonSpriteMap.generated";
import {
  getPokemonSpriteLayout,
  SUBSTITUTE_SPRITE_SLUG
} from "@/utils/pokemonSprites";

function parsePercent(value: string | number | undefined): number {
  expect(typeof value).toBe("string");
  expect(value).toMatch(/^-?\d+(?:\.\d+)?%$/);
  return Number.parseFloat(String(value));
}

describe("pokemonSprites", () => {
  it("normalizes known Pokemon inputs and falls back to the substitute layout for missing or unknown values", () => {
    const dragapultLayout = getPokemonSpriteLayout("dragapult");
    const substituteLayout = getPokemonSpriteLayout(SUBSTITUTE_SPRITE_SLUG);

    expect(getPokemonSpriteLayout("  Dragapult ")).toEqual(dragapultLayout);
    expect(dragapultLayout).not.toEqual(substituteLayout);

    expect(getPokemonSpriteLayout(undefined)).toEqual(substituteLayout);
    expect(getPokemonSpriteLayout("")).toEqual(substituteLayout);
    expect(getPokemonSpriteLayout("not-a-real-pokemon")).toEqual(
      substituteLayout
    );
  });

  it("fits landscape, portrait, and square sprites inside a square frame while cropping to each sprite rect", () => {
    const cases = [
      { slug: "dragapult", orientation: "landscape" },
      { slug: "lucario-mega", orientation: "portrait" },
      { slug: SUBSTITUTE_SPRITE_SLUG, orientation: "square" }
    ] as const;

    for (const { slug, orientation } of cases) {
      const [x, y, width, height] = POKEMON_SPRITE_RECTS[slug];
      const { frameStyle, imageStyle } = getPokemonSpriteLayout(slug);

      const frameW = parsePercent(frameStyle.width);
      const frameH = parsePercent(frameStyle.height);
      const imgW = parsePercent(imageStyle.width);
      const imgH = parsePercent(imageStyle.height);
      const imgLeft = parsePercent(imageStyle.left);
      const imgTop = parsePercent(imageStyle.top);

      // Frame fills the longest dimension and preserves native aspect ratio.
      expect(Math.max(frameW, frameH)).toBeCloseTo(100, 4);
      expect(frameW / frameH).toBeCloseTo(width / height, 4);

      if (orientation === "landscape") {
        expect(frameW).toBeCloseTo(100, 4);
        expect(frameH).toBeLessThan(100);
      } else if (orientation === "portrait") {
        expect(frameH).toBeCloseTo(100, 4);
        expect(frameW).toBeLessThan(100);
      } else {
        expect(frameW).toBeCloseTo(100, 4);
        expect(frameH).toBeCloseTo(100, 4);
      }

      // Scaled sheet crops the exact sprite rect at (x, y, width, height).
      expect(POKEMON_SPRITE_SHEET_WIDTH / (imgW / 100)).toBeCloseTo(width, 4);
      expect(POKEMON_SPRITE_SHEET_HEIGHT / (imgH / 100)).toBeCloseTo(height, 4);
      expect(-(imgLeft / 100) * width).toBeCloseTo(x, 4);
      expect(-(imgTop / 100) * height).toBeCloseTo(y, 4);
    }
  });

  it("keeps the generated sprite map in sync, in bounds, and non-overlapping", () => {
    const slugs = [
      SUBSTITUTE_SPRITE_SLUG,
      ...POKEMON_VISIBLE_OPTIONS.map((option) =>
        option.value.trim().toLowerCase()
      )
    ];

    const rects: [string, number, number, number, number][] = [];

    for (const slug of slugs) {
      const rect = POKEMON_SPRITE_RECTS[slug];
      expect(rect, `Missing sprite rect for "${slug}"`).toBeDefined();

      const [x, y, width, height] = rect;
      expect(width).toBeGreaterThan(0);
      expect(height).toBeGreaterThan(0);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(POKEMON_SPRITE_SHEET_WIDTH);
      expect(y + height).toBeLessThanOrEqual(POKEMON_SPRITE_SHEET_HEIGHT);
      rects.push([slug, x, y, width, height]);
    }

    // Sort by x so overlap checks only scan active horizontal neighbors.
    rects.sort((a, b) => a[1] - b[1]);
    for (let i = 0; i < rects.length; i += 1) {
      const [, ax, ay, aw, ah] = rects[i];
      for (let j = i + 1; j < rects.length; j += 1) {
        const [, bx, by, , bh] = rects[j];
        if (bx >= ax + aw) {
          break;
        }
        const overlapsY = ay < by + bh && by < ay + ah;
        expect(overlapsY).toBe(false);
      }
    }
  });
});
