import { describe, expect, it } from "vitest";

import { POKEMON_VISIBLE_OPTIONS } from "@/utils/deckArchetype";
import {
  POKEMON_SPRITE_RECTS,
  POKEMON_SPRITE_SHEET_HEIGHT,
  POKEMON_SPRITE_SHEET_WIDTH
} from "@/utils/pokemonSpriteMap.generated";
import {
  getPokemonSpriteFrame,
  getPokemonSpriteLayout,
  SUBSTITUTE_SPRITE_SLUG
} from "@/utils/pokemonSprites";

describe("pokemonSprites", () => {
  it("resolves native sprite dimensions and falls back to substitute for missing or unknown values", () => {
    const [dx, dy, dw, dh] = POKEMON_SPRITE_RECTS.dragapult;
    expect(getPokemonSpriteFrame("  Dragapult ")).toEqual({
      x: dx,
      y: dy,
      width: dw,
      height: dh
    });

    const [sx, sy, sw, sh] = POKEMON_SPRITE_RECTS[SUBSTITUTE_SPRITE_SLUG];
    const substituteFrame = { x: sx, y: sy, width: sw, height: sh };

    expect(getPokemonSpriteFrame("")).toEqual(substituteFrame);
    expect(getPokemonSpriteFrame("not-a-real-pokemon")).toEqual(
      substituteFrame
    );
    expect(getPokemonSpriteFrame("constructor")).toEqual(substituteFrame);
  });

  it("computes aspect-preserving frame and img positioning styles for landscape, portrait, and square sprites", () => {
    for (const slug of ["dragapult", "lucario-mega", SUBSTITUTE_SPRITE_SLUG]) {
      const [x, y, width, height] = POKEMON_SPRITE_RECTS[slug];
      const maxDim = Math.max(width, height);

      expect(getPokemonSpriteLayout(slug)).toEqual({
        frameStyle: {
          width: `${((width / maxDim) * 100).toFixed(6)}%`,
          height: `${((height / maxDim) * 100).toFixed(6)}%`
        },
        imageStyle: {
          width: `${((POKEMON_SPRITE_SHEET_WIDTH / width) * 100).toFixed(6)}%`,
          height: `${((POKEMON_SPRITE_SHEET_HEIGHT / height) * 100).toFixed(6)}%`,
          left: `${(-(x / width) * 100).toFixed(6)}%`,
          top: `${(-(y / height) * 100).toFixed(6)}%`
        }
      });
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
