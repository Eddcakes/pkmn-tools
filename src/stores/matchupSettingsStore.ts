import {
  createReactiveValueStore,
  type KeyValueStorage
} from "./reactiveStorage";

export interface MatchupSettings {
  defaultFormat?: string;
  defaultSet?: string;
  recentUserPrimary: string[];
  recentUserSecondary: string[];
  recentOpponentPrimary: string[];
  recentOpponentSecondary: string[];
}

export interface RecentPokemonSelections {
  userPrimary?: string;
  userSecondary?: string;
  opponentPrimary?: string;
  opponentSecondary?: string;
}

export interface MatchupSettingsRemoteAdapter {
  upsert: (settings: MatchupSettings) => Promise<void>;
}

export interface MatchupSettingsStoreOptions {
  storage?: KeyValueStorage | null;
}

export const MATCHUP_SETTINGS_STORAGE_KEY = "pokemon-matchup-settings";

const MAX_RECENT_POKEMON = 5;

export const DEFAULT_MATCHUP_SETTINGS: MatchupSettings = {
  defaultFormat: undefined,
  defaultSet: undefined,
  recentUserPrimary: [],
  recentUserSecondary: [],
  recentOpponentPrimary: [],
  recentOpponentSecondary: []
};

function normalizeFormat(format?: unknown): string | undefined {
  if (typeof format !== "string") {
    return undefined;
  }

  const normalized = format.trim();
  return normalized || undefined;
}

function normalizeSet(setValue?: unknown): string | undefined {
  if (typeof setValue !== "string") {
    return undefined;
  }

  const normalized = setValue.trim().toUpperCase();
  return normalized || undefined;
}

function normalizeRecentPokemonList(values: unknown): string[] {
  if (!Array.isArray(values)) {
    return [];
  }

  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const value of values) {
    if (typeof value !== "string") {
      continue;
    }

    const trimmed = value.trim();
    if (!trimmed) {
      continue;
    }

    const dedupeKey = trimmed.toLowerCase();
    if (seen.has(dedupeKey)) {
      continue;
    }

    seen.add(dedupeKey);
    normalized.push(trimmed);

    if (normalized.length >= MAX_RECENT_POKEMON) {
      break;
    }
  }

  return normalized;
}

function prependRecentPokemon(
  existing: string[],
  nextValue?: string
): string[] {
  if (!nextValue) {
    return existing;
  }

  const trimmed = nextValue.trim();
  if (!trimmed) {
    return existing;
  }

  const dedupeKey = trimmed.toLowerCase();
  const filtered = existing.filter(
    (value) => value.toLowerCase() !== dedupeKey
  );

  return [trimmed, ...filtered].slice(0, MAX_RECENT_POKEMON);
}

export function normalizeMatchupSettings(raw: unknown): MatchupSettings {
  if (!raw || typeof raw !== "object") {
    return DEFAULT_MATCHUP_SETTINGS;
  }

  const candidate = raw as Record<string, unknown>;
  return {
    defaultFormat: normalizeFormat(candidate.defaultFormat),
    defaultSet: normalizeSet(
      candidate.defaultSet ?? candidate.defaultLatestSet
    ),
    recentUserPrimary: normalizeRecentPokemonList(candidate.recentUserPrimary),
    recentUserSecondary: normalizeRecentPokemonList(
      candidate.recentUserSecondary
    ),
    recentOpponentPrimary: normalizeRecentPokemonList(
      candidate.recentOpponentPrimary
    ),
    recentOpponentSecondary: normalizeRecentPokemonList(
      candidate.recentOpponentSecondary
    )
  };
}

export function updateRecentPokemonSettings(
  settings: MatchupSettings,
  selections: RecentPokemonSelections
): MatchupSettings {
  return {
    ...settings,
    recentUserPrimary: prependRecentPokemon(
      settings.recentUserPrimary,
      selections.userPrimary
    ),
    recentUserSecondary: prependRecentPokemon(
      settings.recentUserSecondary,
      selections.userSecondary
    ),
    recentOpponentPrimary: prependRecentPokemon(
      settings.recentOpponentPrimary,
      selections.opponentPrimary
    ),
    recentOpponentSecondary: prependRecentPokemon(
      settings.recentOpponentSecondary,
      selections.opponentSecondary
    )
  };
}

function parseStoredSettings(raw: string): MatchupSettings {
  return normalizeMatchupSettings(JSON.parse(raw));
}

export function createMatchupSettingsStore(
  options: MatchupSettingsStoreOptions = {}
) {
  const valueStore = createReactiveValueStore<MatchupSettings>({
    key: MATCHUP_SETTINGS_STORAGE_KEY,
    storage: options.storage,
    fallback: DEFAULT_MATCHUP_SETTINGS,
    parse: parseStoredSettings,
    errorLabel: "matchup settings"
  });

  const save = async (
    nextSettings: MatchupSettings,
    remote?: MatchupSettingsRemoteAdapter
  ): Promise<MatchupSettings> => {
    const normalized = normalizeMatchupSettings(nextSettings);
    const previousRaw = valueStore.getRaw();
    valueStore.write(normalized);

    if (remote) {
      try {
        await remote.upsert(normalized);
      } catch (error) {
        valueStore.restoreRaw(previousRaw);
        throw error;
      }
    }

    return normalized;
  };

  const replace = (nextSettings: Partial<MatchupSettings>): void => {
    valueStore.write(normalizeMatchupSettings(nextSettings));
  };

  return {
    getSnapshot: valueStore.getSnapshot,
    getServerSnapshot: valueStore.getServerSnapshot,
    subscribe: valueStore.subscribe,
    save,
    replace
  };
}

export type MatchupSettingsStore = ReturnType<
  typeof createMatchupSettingsStore
>;

export const matchupSettingsStore = createMatchupSettingsStore();
