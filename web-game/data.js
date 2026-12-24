/* Card and hero data for the starter kit. Mirrors Card List v2 and Rules v2. */
(function (root) {
  const C = (o) => o;
  const CARDS = [
    // ---------- Arcane ----------
    C({ id: 'flamestrike', name: 'Flamestrike', domain: 'Arcane', type: 'spell', cost: 7, text: 'Deal 5 damage to all enemy minions.' }),
    C({ id: 'blizzard', name: 'Blizzard', domain: 'Arcane', type: 'spell', cost: 6, text: 'Deal 2 damage to all enemy minions and **freeze** them.' }),
    C({ id: 'pw_cancel', name: 'Power Word: Cancel', domain: 'Arcane', type: 'spell', cost: 5, target: 'minion', text: 'Remove a minion from the game. No abilities, LTB effects or reactions trigger.' }),
    C({ id: 'pw_command', name: 'Power Word: Command', domain: 'Arcane', type: 'instant', cost: 2, target: 'unit', text: "Return a unit to its owner's hand." }),
    C({ id: 'speed', name: 'Power Chord: Speed', domain: 'Arcane', type: 'spell', cost: 5, text: 'Shuffle a copy of every card you played this game into your deck (except Power Chord: Speed).' }),
    C({ id: 'scry', name: 'Scry', domain: 'Arcane', type: 'spell', cost: 1, text: 'Look at the top 3 cards of your deck. Draw one, put one on top of your deck and one on the bottom.' }),
    C({ id: 'fire_elemental', name: 'Fire Elemental', domain: 'Arcane', type: 'minion', cost: 2, atk: 2, hp: 2, tribe: 'Elemental', text: 'Your spells deal 1 more damage. **LTB:** draw a card.' }),
    C({ id: 'cursed_statue', name: 'Cursed Statue', domain: 'Arcane', type: 'minion', cost: 3, atk: 0, hp: 7, text: 'At the start of the next turn, destroy all units.' }),
    C({ id: 'lightning_elemental', name: 'Lightning Elemental', domain: 'Arcane', type: 'minion', cost: 4, atk: 3, hp: 2, tribe: 'Elemental', text: 'Your cards cost 1 less.' }),
    C({ id: 'water_elemental', name: 'Water Elemental', domain: 'Arcane', type: 'minion', cost: 5, atk: 3, hp: 6, tribe: 'Elemental', text: 'Whenever this damages a unit, **freeze** that unit.' }),
    C({ id: 'titan', name: 'Titan of Knowledge', domain: 'Arcane', type: 'minion', cost: 10, atk: 8, hp: 8, text: 'Costs 1 less for each card in your hand.' }),
    C({ id: 'earth_elemental', name: 'Earth Elemental', domain: 'Arcane', type: 'minion', cost: 6, atk: 3, hp: 3, tribe: 'Elemental', text: '**ETB:** give your other minions +1/+1 and **taunt**.' }),
    C({ id: 'harmony', name: 'Power Chord: Harmony', domain: 'Arcane', type: 'instant', cost: 3, text: 'Restore 5 health to your hero.' }),
    C({ id: 'ward', name: 'Ward', domain: 'Arcane', type: 'instant', cost: 3, text: 'The next time you would take lethal damage, your hero is immune until the next turn.' }),
    C({ id: 'dissonance', name: 'Power Chord: Dissonance', domain: 'Arcane', type: 'spell', cost: 3, text: '**Freeze** all enemy units.' }),
    C({ id: 'pw_harm', name: 'Power Word: Harm', domain: 'Arcane', type: 'instant', cost: 4, target: 'any', text: 'Deal 6 damage.' }),
    C({ id: 'pyroblast', name: 'Pyroblast', domain: 'Arcane', type: 'spell', cost: 9, target: 'any', text: 'Deal 10 damage.' }),
    C({ id: 'frost_lance', name: 'Frost Lance', domain: 'Arcane', type: 'spell', cost: 3, target: 'enemy', text: 'Deal 3 damage to an enemy and **freeze** it.' }),
    C({ id: 'shatter', name: 'Shatter', domain: 'Arcane', type: 'instant', cost: 1, target: 'enemy', text: "**Freeze** an enemy. If it's already frozen, deal 4 damage to it." }),
    C({ id: 'apprentice_librarian', name: 'Patient Librarian', domain: 'Arcane', type: 'minion', cost: 4, atk: 4, hp: 1, text: '**ETB:** gain +1 health for each card in your hand.' }),
    // ---------- Nature ----------
    C({ id: 'return_to_nature', name: 'Return to Nature', domain: 'Nature', type: 'spell', cost: 6, text: 'Destroy all units. Your opponent creates a 2/2 token for each unit destroyed.' }),
    C({ id: 'stampede', name: 'Stampede', domain: 'Nature', type: 'spell', cost: 4, text: 'Deal 2 damage to all enemies.' }),
    C({ id: 'recycle', name: 'Recycle', domain: 'Nature', type: 'instant', cost: 5, target: 'unit', text: 'Destroy a unit. Your opponent draws a card.' }),
    C({ id: 'survival', name: 'Survival of the Fittest', domain: 'Nature', type: 'instant', cost: 3, target: 'unit', text: 'Deal damage to a unit equal to the attack of your highest-attack unit.' }),
    C({ id: 'natures_call', name: "Nature's Call", domain: 'Nature', type: 'spell', cost: 2, text: 'Draw a card. If it costs 5 or more, reveal it and draw another.' }),
    C({ id: 'grove_tender', name: 'Grove Tender', domain: 'Nature', type: 'minion', cost: 4, atk: 1, hp: 3, text: "At the end of your turn, if your maximum mana is higher than your opponent's or at its cap, draw a card." }),
    C({ id: 'mana_spirit', name: 'Mana Spirit', domain: 'Nature', type: 'minion', cost: 3, atk: 3, hp: 1, text: '**LTB:** ramp 1.' }),
    C({ id: 'sleeping_wyrm', name: 'Sleeping Wyrm', domain: 'Nature', type: 'minion', cost: 1, atk: 6, hp: 6, text: "Can't attack, block or be targeted until your maximum mana is 5 or more." }),
    C({ id: 'keeper', name: 'Keeper of the Grove', domain: 'Nature', type: 'minion', cost: 5, atk: 4, hp: 4, modes: ['+3 attack and haste', '+3 health and taunt'], text: '**ETB:** choose one: +3 attack and **haste**; or +3 health and **taunt**.' }),
    C({ id: 'packmaster', name: 'Packmaster', domain: 'Nature', type: 'minion', cost: 6, atk: 4, hp: 3, target: 'otherUnit', optionalTarget: true, text: '**ETB:** give another unit +3/+3.' }),
    C({ id: 'pack_leader', name: 'Pack Leader', domain: 'Nature', type: 'minion', cost: 6, atk: 2, hp: 2, text: '**ETB:** summon two 2/2 tokens.' }),
    C({ id: 'ancient', name: 'Ancient of the Grove', domain: 'Nature', type: 'minion', cost: 9, atk: 6, hp: 9, kw: ['taunt', 'elusive'], text: "**Taunt.** Can't be targeted by spells or abilities." }),
    C({ id: 'blossom', name: 'Blossom', domain: 'Nature', type: 'instant', cost: 0, text: 'Gain 1 temporary mana.' }),
    C({ id: 'bloom', name: 'Bloom', domain: 'Nature', type: 'instant', cost: 0, text: 'Gain 2 temporary mana. You have 2 less mana next round.' }),
    C({ id: 'natures_gift', name: "Nature's Gift", domain: 'Nature', type: 'spell', cost: 3, text: 'Ramp 1.' }),
    C({ id: 'natures_blessing', name: "Nature's Blessing", domain: 'Nature', type: 'spell', cost: 5, text: 'Ramp 2.' }),
    C({ id: 'growth', name: 'Growth', domain: 'Nature', type: 'spell', cost: 2, target: 'unit', text: 'Give a unit +2/+2.' }),
    C({ id: 'adaptive_growth', name: 'Adaptive Growth', domain: 'Nature', type: 'spell', cost: 3, target: 'minion', modes: ['+2/+4', '+4/+2'], text: 'Choose one: give a minion +2/+4; or give a minion +4/+2.' }),
    C({ id: 'force_of_nature', name: 'Force of Nature', domain: 'Nature', type: 'spell', cost: 3, text: 'Give all your units +2 attack this turn.' }),
    C({ id: 'growing_organism', name: 'Growing Organism', domain: 'Nature', type: 'minion', cost: 2, atk: 2, hp: 2, text: 'At the end of each turn, this gets +1/+1.' }),
    // ---------- Corruption ----------
    C({ id: 'doom', name: 'Doom', domain: 'Corruption', type: 'spell', cost: 10, tribe: 'Unholy', text: 'Destroy all units.' }),
    C({ id: 'corpse_explosion', name: 'Corpse Explosion', domain: 'Corruption', type: 'spell', cost: 6, tribe: 'Unholy', x: 'corpses', text: 'Spend up to X corpses. Deal 3+X damage to all enemies.' }),
    C({ id: 'siphon_life', name: 'Siphon Life', domain: 'Corruption', type: 'spell', cost: 1, costLabel: 'X+1', tribe: 'Unholy', x: 'mana', target: 'any', text: '**Lifesteal.** Deal X damage.' }),
    C({ id: 'soulfire', name: 'Soulfire', domain: 'Corruption', type: 'instant', cost: 1, tribe: 'Unholy', target: 'any', discard: 1, text: 'Deal 4 damage. Discard a card.' }),
    C({ id: 'sanguine_indulgence', name: 'Sanguine Indulgence', domain: 'Corruption', type: 'spell', cost: 4, tribe: 'Unholy', text: 'Draw 2 cards. Costs 2 less if you gained 3 or more life this turn.' }),
    C({ id: 'grave_knowledge', name: 'Grave Knowledge', domain: 'Corruption', type: 'spell', cost: 3, tribe: 'Unholy', x: 'corpses2', text: 'Spend 2X corpses. Draw 1+X cards.' }),
    C({ id: 'infernal_imp', name: 'Infernal Imp', domain: 'Corruption', type: 'minion', cost: 1, atk: 3, hp: 2, tribe: 'Demon', text: '**ETB:** deal 2 damage to your hero.' }),
    C({ id: 'vampire_spawn', name: 'Vampire Spawn', domain: 'Corruption', type: 'minion', cost: 1, atk: 0, hp: 1, tribe: 'Undead', text: 'At the end of your turn, deal 1 damage to the enemy hero and restore 1 health to your hero.' }),
    C({ id: 'vampire_knight', name: 'Vampire Knight', domain: 'Corruption', type: 'minion', cost: 3, atk: 3, hp: 3, tribe: 'Undead', kw: ['lifesteal'], text: '**Lifesteal**' }),
    C({ id: 'sanguinary_guard', name: 'Sanguinary Guard', domain: 'Corruption', type: 'minion', cost: 5, atk: 2, hp: 4, tribe: 'Undead', kw: ['taunt', 'undying'], text: '**Taunt, Undying.** **LTB:** restore 2 health to your hero.' }),
    C({ id: 'voidwalker', name: 'Voidwalker', domain: 'Corruption', type: 'minion', cost: 6, atk: 4, hp: 4, tribe: 'Demon', kw: ['taunt'], text: '**Taunt.** **LTB:** summon two 2/1 tokens.' }),
    C({ id: 'vampire_lord', name: 'Vampire Lord', domain: 'Corruption', type: 'minion', cost: 9, atk: 6, hp: 6, tribe: 'Undead', text: '**ETB:** draw 2 cards. This turn, they cost health instead of mana.' }),
    C({ id: 'priest_blood', name: 'Priest of the Blood Rite', domain: 'Corruption', type: 'minion', cost: 2, atk: 2, hp: 2, tribe: 'Undead', text: 'Whenever you gain life, gain 1 more.' }),
    C({ id: 'lord_of_the_pit', name: 'Lord of the Pit', domain: 'Corruption', type: 'minion', cost: 5, atk: 4, hp: 6, tribe: 'Demon', kw: ['haste'], discard: 2, text: '**Haste.** **ETB:** discard two cards.' }),
    C({ id: 'demonic_powers', name: 'Demonic Powers', domain: 'Corruption', type: 'instant', cost: 1, tribe: 'Unholy', x: 'corpses', target: 'minion', text: 'Give a minion +3/+3, plus +1/+1 for each corpse you spend. It dies at the end of the turn.' }),
    C({ id: 'sanguine_strike', name: 'Sanguine Strike', domain: 'Corruption', type: 'instant', cost: 0, corpseCost: 3, costLabel: '3 corpses', tribe: 'Unholy', target: 'any', text: '**Lifesteal.** Deal 4 damage. Costs corpses instead of mana.' }),
    C({ id: 'pit_overseer', name: 'Pit Overseer', domain: 'Corruption', type: 'minion', cost: 3, atk: 2, hp: 2, tribe: 'Demon', text: 'Your other minions have +1 attack.' }),
    C({ id: 'frenzied_ghoul', name: 'Frenzied Ghoul', domain: 'Corruption', type: 'minion', cost: 1, atk: 1, hp: 1, tribe: 'Undead', target: 'otherMinion', optionalTarget: true, text: '**ETB:** give another minion +2 attack until the end of the turn.' }),
    C({ id: 'volatile_fiend', name: 'Volatile Fiend', domain: 'Corruption', type: 'minion', cost: 2, atk: 2, hp: 1, tribe: 'Demon', text: '**LTB:** deal 2 damage to the enemy.' }),
    C({ id: 'body_bagger', name: 'Body Bagger', domain: 'Corruption', type: 'minion', cost: 1, atk: 1, hp: 1, tribe: 'Undead', text: '**ETB:** gain 1 corpse.' }),
    // ---------- Neutral ----------
    C({ id: 'hushing_librarian', name: 'Hushing Librarian', domain: 'Neutral', type: 'minion', cost: 3, atk: 2, hp: 1, target: 'otherUnit', optionalTarget: true, text: '**ETB:** a target unit loses all keywords, abilities, stat buffs and status effects (like freeze), returning to its base stats.' }),
  ];
  const TOKENS = {
    wolf: { id: 'wolf', name: 'Wolf', domain: 'Nature', type: 'minion', cost: 0, atk: 2, hp: 2, token: true, text: '' },
    sapling: { id: 'sapling', name: 'Sapling', domain: 'Nature', type: 'minion', cost: 0, atk: 2, hp: 2, token: true, text: '' },
    voidling: { id: 'voidling', name: 'Voidling', domain: 'Corruption', type: 'minion', cost: 0, atk: 2, hp: 1, tribe: 'Demon', token: true, text: '' },
  };
  const HEROES = {
    death_knight: { id: 'death_knight', name: 'Death Knight', domain: 'Corruption', role: 'Tank', quest: 'lifegain', needs: [4, 6, 8],
      power: '1 mana, spend 1 corpse: gain 2 life.', questText: 'Gain 4, then 6, then 8 life.',
      stages: ['Whenever you gain a corpse, gain 1 life.', 'Hero power: spend 2 corpses to gain 4 life.', 'Whenever you gain life, deal that much damage to the enemy hero.'] },
    warlock: { id: 'warlock', name: 'Warlock', domain: 'Corruption', role: 'DPS', quest: 'damage', needs: [6, 8, 10],
      power: '1 mana: a friendly minion gets +1 attack this turn, plus +1 for each corpse you spend.', questText: 'Deal 6, then 8, then 10 damage (any damage counts).',
      stages: ['Whenever you deal damage to the enemy hero, deal 1 more.', 'Hero power gives +2 attack.', 'Damage you deal to the enemy hero is doubled.'] },
    shaman: { id: 'shaman', name: 'Shaman', domain: 'Nature', role: 'DPS', quest: 'temp', needs: [2, 3, 4],
      power: '0 mana: gain 1 temporary mana; 1 less mana next round.', questText: 'Gain 2, then 3, then 4 temporary mana.',
      stages: ['Whenever you gain temporary mana, draw a card.', 'Hero power: gain 2 temporary mana; 2 less next round.', 'Whenever you play a card, gain 1 temporary mana.'] },
    druid: { id: 'druid', name: 'Druid', domain: 'Nature', role: 'Support', quest: 'bigcard', needs: [1, 2, 2],
      power: '2 mana: give a friendly minion +1/+1.', questText: 'Play 1, then 2, then 2 cards that cost 5 or more.',
      stages: ['Minions you play for 5 or more get +2/+2.', 'Hero power gives +2/+2.', 'Your minions cost 0.'] },
    abjurer: { id: 'abjurer', name: 'Abjurer', domain: 'Arcane', role: 'Tank', quest: 'freeze', needs: [1, 3, 5],
      power: "2 mana: freeze an enemy; if it's already frozen, deal 2 damage to it.", questText: 'Freeze 1, then 3, then 5 enemies.',
      stages: ['Frozen enemies have 0 attack.', 'Hero power deals 4 damage instead of 2.', "Frozen enemies can't block."] },
    bard: { id: 'bard', name: 'Bard', domain: 'Arcane', role: 'Support', quest: 'draw', needs: [3, 4, 5],
      power: '3 mana: draw a card.', questText: 'Draw 3, then 4, then 5 cards (any draw).',
      stages: ['Your first card each round costs 2 less.', 'Your hero power costs 2.', 'Whenever you play a card, draw a card.'] },
  };
  const dbl = (ids) => ids.flatMap((i) => [i, i]);
  const DECKS = [
    { id: 'dk', name: 'Death Knight', hero: 'death_knight', cards: dbl(['vampire_spawn', 'body_bagger', 'priest_blood', 'vampire_knight', 'sanguine_indulgence', 'sanguinary_guard', 'corpse_explosion', 'vampire_lord', 'siphon_life', 'sanguine_strike']) },
    { id: 'warlock', name: 'Warlock', hero: 'warlock', cards: dbl(['infernal_imp', 'frenzied_ghoul', 'soulfire', 'demonic_powers', 'volatile_fiend', 'pit_overseer', 'hushing_librarian', 'grave_knowledge', 'lord_of_the_pit', 'corpse_explosion']) },
    { id: 'shaman', name: 'Shaman', hero: 'shaman', cards: dbl(['blossom', 'bloom', 'growing_organism', 'growth', 'mana_spirit', 'survival', 'force_of_nature', 'hushing_librarian', 'keeper', 'pack_leader']) },
    { id: 'druid', name: 'Druid', hero: 'druid', cards: dbl(['sleeping_wyrm', 'natures_call', 'natures_gift', 'grove_tender', 'recycle', 'keeper', 'natures_blessing', 'packmaster', 'ancient']).concat(['return_to_nature', 'stampede']) },
    { id: 'abjurer', name: 'Abjurer', hero: 'abjurer', cards: dbl(['shatter', 'fire_elemental', 'cursed_statue', 'harmony', 'ward', 'dissonance', 'frost_lance', 'pw_harm', 'blizzard', 'flamestrike']) },
    { id: 'bard', name: 'Bard', hero: 'bard', cards: dbl(['scry', 'flamestrike', 'harmony', 'ward', 'lightning_elemental', 'apprentice_librarian', 'pw_cancel', 'speed', 'earth_elemental', 'titan']) },
  ];
  const BY_ID = {};
  for (const c of CARDS) BY_ID[c.id] = c;
  for (const k in TOKENS) BY_ID[k] = TOKENS[k];
  const out = { CARDS, TOKENS, HEROES, DECKS, BY_ID };
  if (typeof module !== 'undefined' && module.exports) module.exports = out;
  else root.GameData = out;
})(typeof globalThis !== 'undefined' ? globalThis : this);
