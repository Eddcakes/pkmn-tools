import { POKEMON_VISIBLE_OPTIONS } from "./pokemon";

export { POKEMON_VISIBLE_OPTIONS };

export interface PokemonOption {
  value: string;
  label: string;
}

export interface PokemonOptionGroup {
  label: string;
  options: PokemonOption[];
}

export interface MatchupPokemonGroups {
  userPrimary: PokemonOptionGroup[];
  userSecondary: PokemonOptionGroup[];
  opponentPrimary: PokemonOptionGroup[];
  opponentSecondary: PokemonOptionGroup[];
}

const POKEMON_LABEL_BY_SLUG = new Map(
  POKEMON_VISIBLE_OPTIONS.map((option) => [option.value, option.label])
);

const POKEMON_SLUG_LOOKUP = new Map(
  POKEMON_VISIBLE_OPTIONS.flatMap((option) => [
    [option.value.toLowerCase(), option.value],
    [option.label.toLowerCase(), option.value]
  ])
);

export function normalizePokemonSlug(
  value?: string | null
): string | undefined {
  const normalized = value?.trim().toLowerCase();
  return normalized ? POKEMON_SLUG_LOOKUP.get(normalized) : undefined;
}

function getPokemonLabel(value?: string): string | undefined {
  const slug = normalizePokemonSlug(value);
  return slug ? POKEMON_LABEL_BY_SLUG.get(slug) : undefined;
}

export function formatDeckArchetype(
  primaryPokemon?: string,
  secondaryPokemon?: string
): string {
  const primary = normalizePokemonSlug(primaryPokemon);
  if (!primary) return "";
  const secondary = normalizePokemonSlug(secondaryPokemon);
  return secondary ? `${primary} + ${secondary}` : primary;
}

export function formatDeckDisplayLabel(
  primaryPokemon?: string,
  secondaryPokemon?: string
): string {
  const primary = getPokemonLabel(primaryPokemon);
  if (!primary) return "";
  const secondary = getPokemonLabel(secondaryPokemon);
  return secondary ? `${primary} + ${secondary}` : primary;
}

export function buildPokemonGroups(
  recentValues: string[]
): PokemonOptionGroup[] {
  const seen = new Set<string>();
  const recentOptions: PokemonOption[] = [];

  for (const rawValue of recentValues) {
    const slug = normalizePokemonSlug(rawValue);
    const label = slug ? POKEMON_LABEL_BY_SLUG.get(slug) : undefined;
    if (!slug || !label || seen.has(slug)) continue;
    seen.add(slug);
    recentOptions.push({ value: slug, label });
  }

  return [
    ...(recentOptions.length > 0
      ? [{ label: "Recent", options: recentOptions }]
      : []),
    { label: "All Pokemon", options: POKEMON_VISIBLE_OPTIONS }
  ];
}
