# pkmn-tools

A Pokémon TCG app for logging matchup outcomes, viewing deck win rates, and comparing deck lists.

## Language

**Deck Archetype**:
The Pokémon identity of a deck, formed by a required primary Pokémon and an optional secondary Pokémon. It groups **Matchup Records** in the chart and labels **Saved Decks**.
_Avoid_: Deck type, deck name

**Matchup Record**:
A recorded Pokémon TCG game outcome of `win`, `loss`, or `tie` between the player's deck and an opponent's deck, with optional format, latest set, and notes.
_Avoid_: Match log, game entry, battle record

**Matchup Settings**:
Per-player defaults for format and latest set, plus the five most recent Pokémon selected per slot when creating **Matchup Records**.
_Avoid_: User preferences, matchup config

**Saved Deck**:
A named Pokémon TCG deck list with a required primary Pokémon and an optional secondary Pokémon, stored for reuse in deck comparison.
_Avoid_: Deck profile, deck preset
