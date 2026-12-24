# Hero Card Game — Rules v2

Dec 5, 2026 · @Jonathan

A clean rebuild of the rules, one layer at a time. The [first rules draft](https://claude.ai/artifact/9a1zr64cxSrHQMEjDs84GT) stays as a reference.

## Core fantasy

Each player's hero is the commander of an army, and every unit holds a position: defense units guard the commander, offense units pressure the enemy. A unit can act outside its position, but doing so leaves it out of position for a while.

## Design principles

Carried over unchanged from the first draft.

- **One card, one thing.** Each card has a single effect.
- **Removal trades equally.** Removal is a fair 1-for-1 trade, not a blowout.
- **No snowballing.** An early lead should not run away with the game.
- **Grind, don't burst.** Games are won by stacking small advantages.

## Turn structure

The game is played in rounds, and the active player alternates every round. "Your turn" means a round in which you are the active player.

1. The active player takes the first action of the round. Exception: in round 1 the first player acts first, but the second player is the active player and attacks first.
2. Players alternate single actions: playing a card, attacking, swapping a unit's stance, or using an ability. A player may pass instead.
3. The round ends when both players pass in a row.

- **Attacking:** only the active player can attack, once per round, with any number of their units.
- **Instants:** can be played at any time, including in response to the opponent, and use no action. Responses resolve last-played first. The hero power can also be used in response to an attack, and a unit frozen before its attack resolves doesn't attack. Hero life has no cap.

**Card wording:** "the enemy" always means the enemy hero; "an enemy" means any enemy unit or the hero.

**Statuses:**

- **Stunned:** the unit has 0 attack and can't attack or block.
- **Immune:** takes no damage.
- **Removed from the game:** the unit leaves play without dying, so no abilities, LTB effects or reactions trigger, and it leaves no corpse.

* **Frozen:** a frozen unit can't attack until the end of the round, but can still block. A frozen hero's hero power costs 1 more until then.

## Combat

Every unit is in Offense or Defense stance. Each stance does its own job for free; doing the other stance's job taps the unit.

|  | Offense stance | Defense stance |
| --- | --- | --- |
| Attacking | Chooses its target (a unit or the enemy hero); no tap | Declares an attack, the opponent chooses blockers; taps the unit |
| Blocking | Can't block | Blocks without tapping |
| Untaps | At the end of your turn | At the end of your opponent's turn |
| Healing | None, damage stays | Heals fully at the end of every round |

- **Tapped:** a tapped unit can't be activated: no attacking, blocking, stance swaps or abilities.
- **Entering play:** the player chooses the stance a unit enters in. Units can attack the round they enter. **Haste** lets a unit attack in the same action that plays it; that attack is your one attack for the round.
- **Swapping stance:** costs one action and taps the unit, so it can’t attack, block or swap again until it untaps.
- **Blocking:** one blocker stops one attacker, and each unit can block only once.
- **Taunt:** Offense attackers must target an enemy taunt unit while one is untapped. A tapped taunt unit doesn't taunt.
- **Retaliation:** the target of an attack always deals its damage back to the attacker.

## Resources

| Resource | Rule |
| --- | --- |
| Hero life | 20, also the maximum: healing above 20 is lost (to be tested) |
| Mana | Grows by 1 each round, up to 10 |
| Deck | 20 cards, at most 2 copies of each card (all-singleton decks are allowed, but less consistent) |
| Opening hand | 4 cards |
| Draw | 1 card at the start of each round; the first player skips their first draw |

**Mulligan:** after seeing their 4-card opening hand, each player may once put all four on the bottom of their deck and draw four new cards. The first player decides first.

**Running out of cards** (carried over from the first draft): if your deck is empty, your draw at the start of each round deals 1 damage to your hero instead, flat. Draws from cards and abilities just do nothing. A player with no cards in their deck, hand or play area loses; if both reach that at once, the player who went first loses.

## Heroes

Each hero (class) has one hero power and two quests, one for each of its two aspects from the World Bible. Both quests build on the same hero power but use it differently. The aspect, and with it the quest, is chosen when building the deck. Completing a quest should win the game within about 2–3 rounds.

- **Hero power:** works as in Hearthstone: costs mana, usable once per round.

| Quest stage | Reward |
| --- | --- |
| 1 | A one-time effect, often on the board |
| 2 | An upgrade to the hero power |
| 3 | A permanent passive effect meant to close out the game |

## Domain identities

Each domain rates 1–5 in five categories, with every rating used once per category and once per domain. Every domain gets one signature strength (5), one clear weakness (1) and the same total of 15. Speed is not a domain trait: in every domain, DPS is the fast deck and Tank the slow one.

| Domain | Interaction | Value | Board | Large units | Buffs |
| --- | --- | --- | --- | --- | --- |
| Holy | 3 | 2 | 4 | 1 | **5** |
| Arcane | **5** | 4 | 3 | 2 | 1 |
| Nature | 1 | 3 | 2 | **5** | 4 |
| Corruption | 4 | **5** | 1 | 3 | 2 |
| Body | 2 | 1 | **5** | 4 | 3 |

- **Interaction:** removal, counters and instants that answer the opponent.
- **Value:** getting more than one card's worth from a card (draw, death triggers, recursion).
- **Board:** how many units a deck puts and keeps on the board.
- **Large units:** how big and sturdy individual units are.
- **Buffs:** making your own units stronger.

| Domain | Strength | Weakness |
| --- | --- | --- |
| Holy | The best buffs: a wide board of weak units becomes a threat when a board-wide buff lands | Few units that are big on their own; when behind with two or three units, buffs do little |
| Arcane | The best removal in the game | No way to buff its units |
| Nature | The most stat-efficient units | No removal outside of combat |
| Corruption | Huge value from self-harm | Struggles to keep several units, because of that self-harm |
| Body | The strongest board building | No ramp or other ways to cheat mana costs |

## Role identities

Roles set the deck's game plan in every domain; the domain sets how it carries that plan out.

| Role | Playstyle | Plan |
| --- | --- | --- |
| DPS | Aggro | Thrives on tempo and struggles without it |
| Support | Midrange | Wears the opponent down with constant pressure |
| Tank | Control | Answers everything the opponent has until nothing is left |

## Class concepts (rough)

Each class uses its domain's strength to carry out its role's plan.

| Class | Domain and role | Rough concept |
| --- | --- | --- |
| Paladin | Holy tank | Buffs and shields defenders until attacks just bounce off |
| Crusader | Holy DPS | Floods cheap units, then one early board buff makes them lethal |
| Priest | Holy support | Steady buffs and healing keep a wide board winning trades |
| Abjurer | Arcane tank | Counters and removes everything, wins with whatever is left |
| Wizard | Arcane DPS | Instants and burn to the face, with very few units |
| Bard | Arcane support | Disrupts the opponent's units (forced stance swaps, taps) while drawing |
| Monk | Nature tank | Huge, efficient defenders that remove attackers through fights |
| Shaman | Nature DPS | Immediate ramp with a drawback later (for example, +2 mana now, −2 next turn) to land big units early |
| Druid | Nature support | Units that grow and change stance (shapeshift) |
| Death Knight | Corruption tank | Drain and corpses to outlast, then convert life into damage |
| Warlock | Corruption DPS | Pays life for burst damage and fast threats |
| Plague Doctor | Corruption support | Death triggers and recursion, so every trade gives value |
| Warrior | Body tank | A wall of armored, equipped taunt units |
| Hunter | Body DPS | Many cheap units and weapons for early pressure |
| Alchemist | Body support | Equipment-like consumables that buff units at the right moment |

## Starter kit

The first playable set uses three domains (Arcane, Nature, Corruption) and six classes: two per role and two per domain. It splits into two complete lineups.

| Lineup | Tank | DPS | Support |
| --- | --- | --- | --- |
| A | Death Knight (Corruption) | Shaman (Nature) | Bard (Arcane) |
| B | Abjurer (Arcane) | Warlock (Corruption) | Druid (Nature) |

Hero power drafts:

- **Shaman:** 0 mana: gain 1 mana now, and 1 less mana next round (whoever's turn it is). This can take you above the 10 mana cap.

|  | Death Knight | Warlock |
| --- | --- | --- |
| Hero power | 1 mana, spend 1 corpse: gain 2 life | 1 mana: a friendly minion gets +1 attack until the end of the turn, plus +1 for each corpse spent |
| Quest | Gain 4, then 6, then 8 life | Deal 6, then 8, then 10 damage (any damage counts: enemy hero, minions, even your own hero) |
| Stage 1 | Whenever you gain a corpse, gain 1 life | Whenever you deal damage to the enemy, deal 1 more |
| Stage 2 | Hero power: spend 2 corpses to gain 4 life | Hero power gives +2 attack |
| Stage 3 | Whenever you gain life, deal that much damage to the enemy | Whenever you deal damage to the enemy, double it |

|  | Shaman | Druid |
| --- | --- | --- |
| Hero power | 0 mana: gain 1 temporary mana; 1 less mana next round | 2 mana: give a minion +1/+1 |
| Quest | Gain 2, then 3, then 4 temporary mana | Play 1, then 2, then 2 cards that cost 5 or more when played (cost changes count) |
| Stage 1 | Whenever you gain temporary mana, draw a card | Your minions that cost 5 or more get +2/+2 |
| Stage 2 | Hero power: gain 2 temporary mana; 2 less mana next round | Hero power gives +2/+2 |
| Stage 3 | Whenever you play a card, gain 1 temporary mana | Your minions cost 0 |

**Temporary mana** is extra mana for the current round only, with no cost next round. The Shaman's hero power adds its own drawback (less mana next round) on top.

|  | Abjurer | Bard |
| --- | --- | --- |
| Hero power | 2 mana: **freeze** an enemy; if it's already frozen, deal 2 damage to it | 3 mana: draw a card |
| Quest | Freeze 1, then 3, then 5 enemies | Draw 3, then 4, then 5 cards (any draw counts) |
| Stage 1 | Frozen enemies have 0 attack while frozen | Your first card each round costs 2 less |
| Stage 2 | Hero power deals 4 damage instead of 2 | Hero power costs 2 mana instead of 3 |
| Stage 3 | Frozen enemies also can't block | Whenever you play a card, draw a card |

Quest progress resets after each stage: each stage counts from 0. The starter kit uses one quest per class; the second aspect's quest comes with the full game.

## Deck sketches (draft)

What each starter domain's shared cards do, and how its two classes use them. Shared domain cards follow the domain's ratings; class cards push toward the class's plan.

### Arcane

Shared cards: counterspells (Arcane only), cheap and flexible removal, card draw and selection, small spellcaster units with spell-related effects. No buffs at all.

- **Abjurer (tank):** counters and hard removal to answer everything; ward effects that protect a few key units; wins late with a handful of sturdy constructs once the opponent is out of threats.
- **Bard (support):** pushes enemy units out of position (forced stance swaps, tapping enemy units) so his medium board keeps winning trades; steady card draw keeps the pressure going.

### Nature

Shared cards: permanent ramp (Nature only; "ramp X" gives X empty mana, so it's usable from next round, and can't go above 10; at 10 maximum mana, you draw a card for each mana you can't gain), temporary mana, large stat-efficient units, growth buffs, and fight effects as the only removal (a unit fights an enemy using its own stats).

- **Shaman (DPS):** borrowed mana (more now, less next round) to land big elementals early; units that can attack the round they enter.
- **Druid (support):** shapeshift: units that gain bonuses whenever they swap stance, and cards that swap stances without spending an action; growth buffs on a small, strong board.

### Corruption

Shared cards: self-harm for power, drain and lifesteal (vampires), undying (Corruption only), corpses, death triggers and Unholy spells. Few units at a time. **Corpses:** a Corruption player gains one whenever any unit dies, their own or the enemy's (being tested), and any Corruption card can spend them.

- **Death Knight (tank):** corpses, lifesteal and drain to outlast; undying taunt units; converts life gained into damage once his quest is done.
- **Warlock (DPS):** pays life for cheap burn and fast threats (demons); ends the game before his own life total becomes a problem.

## Open questions and next layers

Layers 1–5 are settled. Card baselines stay as in the first draft for now and get revisited once rough card concepts exist. Next: rough designs for how each domain and role plays.

- [ ] Settled: swapping into Defense stance doesn't heal on its own; Defense units heal at the end of your turn.
- [ ] Settled: layer 4, resources
- [ ] Settled: layer 5, heroes
- [ ] Layer 6, card baselines: stat and effect pricing
- [ ] Layer 7, content: domains, roles, then decks
