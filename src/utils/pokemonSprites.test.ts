import { describe, expect, it } from "vitest";

import { POKEMON_VISIBLE_OPTIONS } from "@/utils/pokemon";
import {
  POKEMON_SPRITE_RECTS,
  POKEMON_SPRITE_SHEET_HEIGHT,
  POKEMON_SPRITE_SHEET_WIDTH
} from "@/utils/pokemonSpriteMap.generated";
import {
  getPokemonSpriteFrame,
  getPokemonSpriteStyle,
  SUBSTITUTE_SPRITE_SLUG
} from "@/utils/pokemonSprites";

describe("pokemonSprites", () => {
  it("resolves native sprite dimensions and falls back to substitute for missing or unknown values", () => {
    const dragapult = getPokemonSpriteFrame("  Dragapult ");
    const [dx, dy, dw, dh] = POKEMON_SPRITE_RECTS.dragapult;
    expect(dragapult).toEqual({
      slug: "dragapult",
      x: dx,
      y: dy,
      width: dw,
      height: dh,
      isFallback: false
    });

    const empty = getPokemonSpriteFrame("");
    expect(empty.slug).toBe(SUBSTITUTE_SPRITE_SLUG);
    expect(empty.isFallback).toBe(true);

    const unknown = getPokemonSpriteFrame("not-a-real-pokemon");
    expect(unknown.slug).toBe(SUBSTITUTE_SPRITE_SLUG);
    expect(unknown.isFallback).toBe(true);
  });

  it("computes aspect-preserving box and CSS background styles", () => {
    const [x, y, width, height] = POKEMON_SPRITE_RECTS.dragapult;
    const maxDim = Math.max(width, height);
    const style = getPokemonSpriteStyle("/sprites.webp", "dragapult");

    expect(style).toEqual({
      width: `${((width / maxDim) * 100).toFixed(6)}%`,
      height: `${((height / maxDim) * 100).toFixed(6)}%`,
      backgroundImage: 'url("/sprites.webp")',
      backgroundRepeat: "no-repeat",
      backgroundSize: `${((POKEMON_SPRITE_SHEET_WIDTH / width) * 100).toFixed(6)}% ${((POKEMON_SPRITE_SHEET_HEIGHT / height) * 100).toFixed(6)}%`,
      backgroundPosition: `${((x / (POKEMON_SPRITE_SHEET_WIDTH - width)) * 100).toFixed(6)}% ${((y / (POKEMON_SPRITE_SHEET_HEIGHT - height)) * 100).toFixed(6)}%`
    });
  });

  it("keeps the generated sprite map in sync and in-bounds for all visible Pokemon options", () => {
    const substituteRect = POKEMON_SPRITE_RECTS[SUBSTITUTE_SPRITE_SLUG];
    expect(substituteRect).toBeDefined();

    for (const option of POKEMON_VISIBLE_OPTIONS) {
      const slug = option.value.trim().toLowerCase();
      const rect = POKEMON_SPRITE_RECTS[slug];

      expect(rect, `Missing sprite rect for "${slug}"`).toBeDefined();
      const [x, y, width, height] = rect;
      expect(width).toBeGreaterThan(0);
      expect(height).toBeGreaterThan(0);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(POKEMON_SPRITE_SHEET_WIDTH);
      expect(y + height).toBeLessThanOrEqual(POKEMON_SPRITE_SHEET_HEIGHT);
    }
  });
});
