import { preload } from "react-dom";

import pokemonSpriteSheet from "@/assets/pokemon-sprites.webp";
import { normalizeStoredPokemonSlug } from "@/utils/matchupDeck";
import { getPokemonLabel } from "@/utils/pokemon";
import { getPokemonSpriteStyle } from "@/utils/pokemonSprites";

interface PokemonSpriteProps {
  pokemon?: string;
  alt?: string;
  className?: string;
}

const SPRITE_SHEET_URL =
  typeof pokemonSpriteSheet === "string"
    ? pokemonSpriteSheet
    : pokemonSpriteSheet.src;

export function PokemonSprite({
  pokemon,
  alt,
  className = "size-6"
}: PokemonSpriteProps) {
  preload(SPRITE_SHEET_URL, { as: "image" });

  const normalized = normalizeStoredPokemonSlug(pokemon);
  const altText =
    alt ??
    (normalized ? (getPokemonLabel(normalized) ?? normalized) : "Substitute");

  return (
    /* oxlint-disable jsx-a11y/prefer-tag-over-role -- CSS spritesheet tile rendered via background-image */
    <span
      role="img"
      aria-label={altText}
      className={`inline-flex items-center justify-center overflow-hidden ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className="block shrink-0"
        style={getPokemonSpriteStyle(SPRITE_SHEET_URL, normalized)}
      />
    </span>
    /* oxlint-enable jsx-a11y/prefer-tag-over-role */
  );
}
