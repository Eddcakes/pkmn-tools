import { preload } from "react-dom";

import pokemonSpriteSheet from "@/assets/pokemon-sprites.webp";
import { getPokemonSpriteLayout } from "@/utils/pokemonSprites";

interface PokemonSpriteProps {
  pokemon?: string;
  className?: string;
}

const SPRITE_SHEET_URL =
  typeof pokemonSpriteSheet === "string"
    ? pokemonSpriteSheet
    : pokemonSpriteSheet.src;

export function PokemonSprite({
  pokemon,
  className = "size-6"
}: PokemonSpriteProps) {
  preload(SPRITE_SHEET_URL, { as: "image" });

  const { frameStyle, imageStyle } = getPokemonSpriteLayout(pokemon);

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center overflow-hidden ${className}`.trim()}
    >
      <span
        className="relative block shrink-0 overflow-hidden"
        style={frameStyle}
      >
        <img
          src={SPRITE_SHEET_URL}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute max-w-none select-none"
          style={imageStyle}
        />
      </span>
    </span>
  );
}
