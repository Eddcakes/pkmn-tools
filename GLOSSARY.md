# pkmn-tools

A Pokémon TCG companion app for logging matchup outcomes, visualizing archetype win rates, and managing or comparing deck lists.

## Language

**Deck Archetype**:
The Pokémon identity of a deck — a required primary Pokémon plus an optional secondary Pokémon — used to group **Matchup Records** in the chart and label **Saved Decks**.
_Avoid_: Deck type, deck name

**Matchup Record**:
A single recorded Pokémon TCG game outcome (`win`, `loss`, or `tie`) between the player's deck and an opponent's deck, optionally tagged with format, latest set, and notes.
_Avoid_: Match log, game entry, battle record

**Matchup Settings**:
Per-player defaults (`defaultFormat`, `defaultSet`) and recently selected Pokémon slots used to speed up creating **Matchup Records**.
_Avoid_: User preferences, matchup config

**Saved Deck**:
A named Pokémon TCG deck list with a primary and optional secondary Pokémon identifier, stored for reuse in deck comparison.
_Avoid_: Deck profile, deck preset
