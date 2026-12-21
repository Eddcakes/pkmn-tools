import type { CSSProperties } from "react";

import { normalizeStoredPokemonSlug } from "@/utils/matchupDeck";
import {
  POKEMON_SPRITE_RECTS,
  POKEMON_SPRITE_SHEET_HEIGHT,
  POKEMON_SPRITE_SHEET_WIDTH
} from "@/utils/pokemonSpriteMap.generated";

export const SUBSTITUTE_SPRITE_SLUG = "substitute";

export interface PokemonSpriteFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PokemonSpriteLayout {
  frameStyle: CSSProperties;
  imageStyle: CSSProperties;
}

export function getPokemonSpriteFrame(pokemon?: string): PokemonSpriteFrame {
  const normalized = normalizeStoredPokemonSlug(pokemon);
  const rect =
    normalized !== undefined && Object.hasOwn(POKEMON_SPRITE_RECTS, normalized)
      ? POKEMON_SPRITE_RECTS[normalized]
      : POKEMON_SPRITE_RECTS[SUBSTITUTE_SPRITE_SLUG];

  const [x, y, width, height] = rect;
  return { x, y, width, height };
}

export function getPokemonSpriteLayout(pokemon?: string): PokemonSpriteLayout {
  const { x, y, width, height } = getPokemonSpriteFrame(pokemon);
  const maxDim = Math.max(width, height);

  return {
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
  };
}
