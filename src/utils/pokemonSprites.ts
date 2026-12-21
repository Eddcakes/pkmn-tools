import type { CSSProperties } from "react";

import { normalizeStoredPokemonSlug } from "@/utils/matchupDeck";
import {
  POKEMON_SPRITE_RECTS,
  POKEMON_SPRITE_SHEET_HEIGHT,
  POKEMON_SPRITE_SHEET_WIDTH
} from "@/utils/pokemonSpriteMap.generated";

export const SUBSTITUTE_SPRITE_SLUG = "substitute";

export interface PokemonSpriteFrame {
  slug: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isFallback: boolean;
}

export function getPokemonSpriteFrame(pokemon?: string): PokemonSpriteFrame {
  const normalized = normalizeStoredPokemonSlug(pokemon);
  const directRect =
    normalized !== undefined ? POKEMON_SPRITE_RECTS[normalized] : undefined;

  const isFallback = normalized === undefined || directRect === undefined;
  const slug =
    normalized !== undefined && directRect !== undefined
      ? normalized
      : SUBSTITUTE_SPRITE_SLUG;
  const [x, y, width, height] =
    directRect ?? POKEMON_SPRITE_RECTS[SUBSTITUTE_SPRITE_SLUG];

  return {
    slug,
    x,
    y,
    width,
    height,
    isFallback
  };
}

export function getPokemonSpriteStyle(
  sheetUrl: string,
  pokemon?: string
): CSSProperties {
  const { x, y, width, height } = getPokemonSpriteFrame(pokemon);
  const maxDim = Math.max(width, height);
  const boxWidthPercent = (width / maxDim) * 100;
  const boxHeightPercent = (height / maxDim) * 100;

  const bgWidthPercent = (POKEMON_SPRITE_SHEET_WIDTH / width) * 100;
  const bgHeightPercent = (POKEMON_SPRITE_SHEET_HEIGHT / height) * 100;

  const xSpan = POKEMON_SPRITE_SHEET_WIDTH - width;
  const ySpan = POKEMON_SPRITE_SHEET_HEIGHT - height;
  const xPercent = xSpan > 0 ? (x / xSpan) * 100 : 0;
  const yPercent = ySpan > 0 ? (y / ySpan) * 100 : 0;

  return {
    width: `${boxWidthPercent.toFixed(6)}%`,
    height: `${boxHeightPercent.toFixed(6)}%`,
    backgroundImage: `url("${sheetUrl}")`,
    backgroundRepeat: "no-repeat",
    backgroundSize: `${bgWidthPercent.toFixed(6)}% ${bgHeightPercent.toFixed(6)}%`,
    backgroundPosition: `${xPercent.toFixed(6)}% ${yPercent.toFixed(6)}%`
  };
}
