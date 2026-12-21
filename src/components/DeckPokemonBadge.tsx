import { PokemonSprite } from "@/components/PokemonSprite";
import {
  formatDeckDisplayLabel,
  normalizeStoredPokemonSlug
} from "@/utils/matchupDeck";

interface DeckPokemonBadgeProps {
  primaryPokemon: string;
  secondaryPokemon?: string;
}

const BADGE_SPRITE_CLASS =
  "size-6 shrink-0 rounded-full border border-white bg-white";

export function DeckPokemonBadge({
  primaryPokemon,
  secondaryPokemon
}: DeckPokemonBadgeProps) {
  const primary = normalizeStoredPokemonSlug(primaryPokemon);
  const secondary = normalizeStoredPokemonSlug(secondaryPokemon);
  const displayLabel = formatDeckDisplayLabel(primary, secondary);

  return (
    <span className="inline-flex items-center gap-2 rounded-md border border-gray-200 bg-gray-50 px-2 py-1 text-xs font-medium text-gray-700">
      <span className="flex items-center -space-x-1">
        {primary && (
          <PokemonSprite pokemon={primary} className={BADGE_SPRITE_CLASS} />
        )}
        {secondary && (
          <PokemonSprite pokemon={secondary} className={BADGE_SPRITE_CLASS} />
        )}
      </span>
      <span className="sr-only min-[480px]:not-sr-only">{displayLabel}</span>
    </span>
  );
}
