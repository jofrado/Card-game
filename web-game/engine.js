/* Rules engine. Deterministic: the same seed and the same actions always give the same game.
   State is plain JSON so it can be cloned, hashed and sent. */
(function (root) {
  const D = (typeof module !== 'undefined' && module.exports) ? require('./data.js') : root.GameData;
  const CARD = (id) => D.BY_ID[id];
  const H = D.HEROES;
  const CAP = 10;

  // ---------- randomness ----------
  function rnd(s) {
    let t = (s.rng = (s.rng + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(s, a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  }

  // ---------- small helpers ----------
  const P = (s, i) => s.players[i];
  const hero = (s, i) => H[P(s, i).hero];
  const stage = (s, i) => P(s, i).quest.stage;
  const isHero = (s, i, id) => P(s, i).hero === id;
  const isSpell = (card) => card.type === 'spell' || card.type === 'instant';
  function log(s, msg) { s.logN = (s.logN || 0) + 1; s.log.push({ r: s.round, m: msg }); if (s.log.length > 120) s.log.shift(); }
  function nm(cid) { return CARD(cid).name; }
  function pname(s, i) { return P(s, i).name; }

  function findUnit(s, uid) {
    for (let i = 0; i < 2; i++) { const b = P(s, i).board; for (let k = 0; k < b.length; k++) if (b[k].uid === uid) return b[k]; }
    return null;
  }
  function hasKw(u, k) { return !u.silenced && u.kw.indexOf(k) >= 0; }
  function isDormant(s, u) { return u.cid === 'sleeping_wyrm' && !u.silenced && P(s, u.owner).maxMana < 5; }
  function isFrozen(s, u) { return u.frozenUntil >= s.round; }
  function isFrozenHero(s, i) { return P(s, i).frozenUntil >= s.round; }
  function druidDouble(s, i) { return 1; }
  function capOf(s, i) { return CAP; }

  function unitAtk(s, u) {
    const c = CARD(u.cid);
    let a = c.atk + u.pa + u.ta;
    if (!u.silenced || true) {
      for (const o of P(s, u.owner).board) if (o !== u && o.cid === 'pit_overseer' && !o.silenced) a += 1;
    }
    a *= druidDouble(s, u.owner);
    const en = 1 - u.owner;
    if (isHero(s, en, 'abjurer') && stage(s, en) >= 1 && isFrozen(s, u)) a = 0;
    return Math.max(0, a);
  }
  function unitMaxHp(s, u) { return (CARD(u.cid).hp + u.ph) * druidDouble(s, u.owner); }
  function unitHp(s, u) { return unitMaxHp(s, u) - u.dmg; }

  function targetableBy(s, u) { return !isDormant(s, u) && !hasKw(u, 'elusive'); }

  // ---------- core effects ----------
  function addQuest(s, i, kind, n) {
    const p = P(s, i); const h = hero(s, i);
    if (h.quest !== kind || p.quest.stage >= 3 || n <= 0) return;
    p.quest.progress += n;
    if (p.quest.progress >= h.needs[p.quest.stage]) {
      p.quest.stage += 1; p.quest.progress = 0;
      log(s, pname(s, i) + ' completed quest stage ' + p.quest.stage + ': ' + h.stages[p.quest.stage - 1]);
    }
  }

  function damage(s, src, tgt, amt, o) {
    o = o || {};
    if (amt <= 0 || s.over) return 0;
    let dealt = 0;
    if (tgt.kind === 'hero') {
      const p = P(s, tgt.p);
      if (src != null && src !== tgt.p && isHero(s, src, 'warlock')) {
        if (stage(s, src) >= 1) amt += 1;
        if (stage(s, src) >= 3) amt *= 2;
      }
      if (p.immuneUntil >= s.round) { log(s, pname(s, tgt.p) + ' was immune.'); return 0; }
      if (p.ward && p.life - amt <= 0) {
        p.ward = false; p.immuneUntil = s.round + 1;
        log(s, 'Ward saves ' + pname(s, tgt.p) + ' from lethal damage.');
        return 0;
      }
      p.life -= amt; dealt = amt;
    } else {
      const u = findUnit(s, tgt.uid);
      if (!u) return 0;
      u.dmg += amt; dealt = amt;
      if (o.srcUnit && o.srcUnit.cid === 'water_elemental' && !o.srcUnit.silenced) freeze(s, o.srcUnit.owner, tgt);
    }
    if (src != null) addQuest(s, src, 'damage', dealt);
    if (o.lifesteal && src != null) gainLife(s, src, dealt);
    return dealt;
  }

  const MAX_LIFE = 20;
  function gainLife(s, i, n, cap) {
    if (n <= 0 || s.over) return 0;
    const p = P(s, i);
    let total = n;
    for (const u of p.board) if (u.cid === 'priest_blood' && !u.silenced) total += 1;
    total = Math.min(total, MAX_LIFE - p.life);
    if (total <= 0) return 0;
    p.life += total; p.r.lifeGained += total;
    addQuest(s, i, 'lifegain', total);
    if (isHero(s, i, 'death_knight') && stage(s, i) >= 3) damage(s, i, { kind: 'hero', p: 1 - i }, total);
    return total;
  }

  function draw(s, i, n, o) {
    o = o || {};
    const p = P(s, i); const got = [];
    for (let k = 0; k < n; k++) {
      if (!p.deck.length) { if (o.fatigue) { log(s, pname(s, i) + ' had no cards left and took 1 damage.'); damage(s, null, { kind: 'hero', p: i }, 1); } break; }
      const c = p.deck.shift();
      if (o.health) c.health = s.round;
      p.hand.push(c); got.push(c);
      addQuest(s, i, 'draw', 1);
    }
    return got;
  }

  function gainTemp(s, i, n) {
    const p = P(s, i); p.mana += n;
    addQuest(s, i, 'temp', n);
    if (isHero(s, i, 'shaman') && stage(s, i) >= 1) draw(s, i, 1);
  }
  function ramp(s, i, n) {
    const p = P(s, i); const g = Math.min(Math.max(0, capOf(s, i) - p.maxMana), n);
    p.maxMana += g;
    if (n - g > 0) { log(s, pname(s, i) + ' is at full mana and draws ' + (n - g) + ' instead.'); draw(s, i, n - g); }
  }

  function freeze(s, src, tgt) {
    if (tgt.kind === 'hero') P(s, tgt.p).frozenUntil = s.round;
    else { const u = findUnit(s, tgt.uid); if (!u) return; u.frozenUntil = s.round; }
    if (src != null) addQuest(s, src, 'freeze', 1);
  }
  function tgtFrozen(s, tgt) {
    if (tgt.kind === 'hero') return isFrozenHero(s, tgt.p);
    const u = findUnit(s, tgt.uid); return !!u && isFrozen(s, u);
  }

  function gainCorpse(s, i, n) {
    const p = P(s, i);
    if (p.domain !== 'Corruption') return;
    p.corpses += n;
    if (isHero(s, i, 'death_knight') && stage(s, i) >= 1) for (let k = 0; k < n; k++) gainLife(s, i, 1);
  }

  function summon(s, i, cid, stance, extra) {
    const c = CARD(cid);
    const u = { uid: s.uid++, cid, owner: i, pa: 0, ph: 0, ta: 0, dmg: 0, stance: stance === 'off' ? 'off' : 'def', tapped: false, frozenUntil: -1,
      kw: (c.kw || []).slice(), silenced: false, token: !!c.token, dieEOT: false, entered: s.round };
    if (extra) Object.assign(u, extra);
    P(s, i).board.push(u);
    return u;
  }

  function silence(s, u) { u.silenced = true; u.kw = []; u.pa = 0; u.ph = 0; u.ta = 0; u.dieEOT = false; u.frozenUntil = -1; }

  function removeUnit(s, u) {
    const b = P(s, u.owner).board; const k = b.indexOf(u); if (k >= 0) b.splice(k, 1);
  }

  function kill(s, u) {
    removeUnit(s, u);
    log(s, nm(u.cid) + ' dies.');
    gainCorpse(s, 0, 1); gainCorpse(s, 1, 1);
    const i = u.owner;
    if (!u.silenced) {
      switch (u.cid) {
        case 'fire_elemental': draw(s, i, 1); break;
        case 'mana_spirit': ramp(s, i, 1); break;
        case 'sanguinary_guard': gainLife(s, i, 2, true); break;
        case 'voidwalker': summon(s, i, 'voidling', 'def'); summon(s, i, 'voidling', 'def'); break;
        case 'volatile_fiend': damage(s, i, { kind: 'hero', p: 1 - i }, 2); break;
      }
      if (hasKw(u, 'undying')) {
        const n = summon(s, i, u.cid, u.stance);
        n.kw = n.kw.filter((k) => k !== 'undying');
        log(s, nm(u.cid) + ' returns (undying).');
      }
    }
  }

  function cleanup(s) {
    for (let guard = 0; guard < 50; guard++) {
      let dead = null;
      for (let i = 0; i < 2 && !dead; i++) for (const u of P(s, i).board) if (u.destroy || u.dmg >= unitMaxHp(s, u)) { dead = u; break; }
      if (!dead) break;
      kill(s, dead);
    }
    checkWin(s);
  }

  function checkWin(s) {
    if (s.winner != null) return;
    const dead = [0, 1].filter((i) => P(s, i).life <= 0);
    const empty = [0, 1].filter((i) => { const p = P(s, i); return !p.deck.length && !p.hand.length && !p.board.length; });
    const losers = dead.length ? dead : empty;
    if (!losers.length) return;
    s.winner = losers.length === 2 ? 1 - s.first : 1 - losers[0];
    s.over = true;
    log(s, pname(s, s.winner) + ' won!');
  }

  // ---------- costs ----------
  function cardCost(s, i, c) {
    const card = CARD(c.cid); const p = P(s, i);
    let cost = card.cost;
    if (card.id === 'titan') cost -= (p.hand.length - 1);
    if (card.id === 'sanguine_indulgence' && p.r.lifeGained >= 3) cost -= 2;
    for (const u of p.board) if (u.cid === 'lightning_elemental' && !u.silenced) cost -= 1;
    if (isHero(s, i, 'bard') && stage(s, i) >= 1 && !p.r.bardDiscount) cost -= 2;
    if (card.type === 'minion' && isHero(s, i, 'druid') && stage(s, i) >= 3) cost = 0;
    return Math.max(0, cost);
  }
  const paysHealth = (s, c) => c.health === s.round;

  function xRange(s, i, card, c) {
    const p = P(s, i);
    if (card.x === 'corpses') return [0, p.corpses];
    if (card.x === 'corpses2') return [0, Math.floor(p.corpses / 2)];
    if (card.x === 'mana') {
      const base = cardCost(s, i, c);
      if (paysHealth(s, c)) return [0, Math.max(0, p.life - 1 - base)];
      return [0, Math.max(0, p.mana - base)];
    }
    return null;
  }

  // ---------- targeting ----------
  function targetsFor(s, i, spec, opts) {
    opts = opts || {};
    const out = [];
    const units = (pl) => P(s, pl).board.filter((u) => targetableBy(s, u));
    const add = (pl, heroToo) => { if (heroToo) out.push({ kind: 'hero', p: pl }); for (const u of units(pl)) out.push({ kind: 'unit', uid: u.uid }); };
    switch (spec) {
      case 'any': add(0, true); add(1, true); break;
      case 'enemy': add(1 - i, true); break;
      case 'unit': case 'minion': case 'otherUnit': case 'otherMinion': add(0, false); add(1, false); break;
      case 'friendlyMinion': add(i, false); break;
    }
    return out;
  }
  const sameTgt = (a, b) => a && b && a.kind === b.kind && (a.kind === 'hero' ? a.p === b.p : a.uid === b.uid);
  function validTarget(s, i, spec, t) { return targetsFor(s, i, spec).some((x) => sameTgt(x, t)); }

  // ---------- playability ----------
  function canActNow(s, i, instant) {
    if (s.over) return false;
    if (s.pending) {
      if (s.pending.type === 'block') return instant && s.pending.player === i;
      return false;
    }
    if (s.haste) return false;
    return s.priority === i;
  }

  function canAfford(s, i, c, x) {
    const card = CARD(c.cid); const p = P(s, i);
    x = x || 0;
    if (card.corpseCost && p.corpses < card.corpseCost) return false;
    if (card.x === 'corpses' && x > p.corpses) return false;
    if (card.x === 'corpses2' && x * 2 > p.corpses) return false;
    let cost = cardCost(s, i, c) + (card.x === 'mana' ? x : 0);
    if (paysHealth(s, c)) return p.life > cost;
    return p.mana >= cost;
  }

  function canPlayCard(s, i, c) {
    const card = CARD(c.cid);
    if (!canActNow(s, i, card.type === 'instant')) return false;
    if (!canAfford(s, i, c, 0)) return false;
    if (card.target && !card.optionalTarget && !targetsFor(s, i, card.target).length) return false;
    if (card.id === 'ward' && P(s, i).ward) return false;
    return true;
  }

  // ---------- hero power ----------
  function powerCost(s, i) {
    const base = { death_knight: 1, warlock: 1, shaman: 0, druid: 2, abjurer: 2, bard: P(s, i).hero === 'bard' && stage(s, i) >= 2 ? 2 : 3 }[P(s, i).hero];
    return base + (isFrozenHero(s, i) ? 1 : 0);
  }
  function powerSpec(s, i) { return { warlock: 'friendlyMinion', druid: 'friendlyMinion', abjurer: 'enemy' }[P(s, i).hero] || null; }
  function canPower(s, i) {
    const p = P(s, i);
    const responding = s.pending && s.pending.type === 'block' && s.pending.player === i;
    if (!(responding || canActNow(s, i, false)) || p.r.power) return false;
    if (p.mana < powerCost(s, i)) return false;
    const h = p.hero; const st = stage(s, i);
    if (h === 'death_knight' && p.corpses < (st >= 2 ? 2 : 1)) return false;
    const spec = powerSpec(s, i);
    if (spec && !targetsFor(s, i, spec).length) return false;
    return true;
  }

  // ---------- combat helpers ----------
  function canAttackWith(s, u) { return !u.tapped && !isFrozen(s, u) && !isDormant(s, u); }
  function enemyTaunts(s, i) { return P(s, 1 - i).board.filter((u) => hasKw(u, 'taunt') && !u.tapped && !isDormant(s, u)); }
  function eligibleBlockers(s, d) {
    const att = 1 - d;
    return P(s, d).board.filter((u) => u.stance === 'def' && !u.tapped && !isDormant(s, u) &&
      !(isHero(s, att, 'abjurer') && stage(s, att) >= 3 && isFrozen(s, u)));
  }
  // taunt units still standing after the listed attackers resolve in order (predicted from current stats)
  function tauntsAfter(s, i, list) {
    const alive = new Map(enemyTaunts(s, i).map((t) => [t.uid, unitHp(s, t)]));
    for (const e of list) {
      const u = findUnit(s, e.uid);
      if (!u || u.stance !== 'off' || !e.target || e.target.kind !== 'unit' || !alive.has(e.target.uid)) continue;
      const hp = alive.get(e.target.uid) - unitAtk(s, u);
      if (hp <= 0) alive.delete(e.target.uid); else alive.set(e.target.uid, hp);
    }
    return Array.from(alive.keys());
  }
  function canAttack(s, i) {
    if (s.over || s.pending || s.active !== i || s.priority !== i || P(s, i).r.attacked) return false;
    return P(s, i).board.some((u) => canAttackWith(s, u));
  }

  // ---------- turn structure ----------
  function startRound(s) {
    s.round += 1;
    s.priority = s.round === 1 ? s.first : s.active; s.passes = 0; s.haste = null;
    for (let i = 0; i < 2; i++) {
      const p = P(s, i);
      p.maxMana = Math.min(capOf(s, i), p.maxMana + 1);
      p.mana = Math.max(0, p.maxMana - p.nextDebt); p.nextDebt = 0;
      p.r = { power: false, attacked: false, spells: 0, lifeGained: 0, bardDiscount: false };
    }
    log(s, '— Round ' + s.round + ': ' + pname(s, s.active) + "'s turn —");
    const due = s.delayed.filter((d) => d.round === s.round);
    s.delayed = s.delayed.filter((d) => d.round !== s.round);
    for (const d of due) {
      const st = findUnit(s, d.uid);
      if (st && !st.silenced) { log(s, 'Cursed Statue destroys all units!'); for (let i = 0; i < 2; i++) for (const u of P(s, i).board) u.destroy = true; }
    }
    cleanup(s);
    if (s.over) return;
    for (let i = 0; i < 2; i++) {
      if (s.round === 1 && i === s.first) continue;
      draw(s, i, 1, { fatigue: true });
    }
    const a = P(s, s.active);
    if (a.speed) draw(s, s.active, a.speed);
    cleanup(s);
  }

  function endRound(s) {
    const A = s.active, B = 1 - A;
    for (const u of P(s, A).board.slice()) {
      if (u.silenced || !findUnit(s, u.uid)) continue;
      if (u.cid === 'vampire_spawn') { damage(s, A, { kind: 'hero', p: B }, 1); gainLife(s, A, 1, true); }
      if (u.cid === 'grove_tender' && (P(s, A).maxMana > P(s, B).maxMana || P(s, A).maxMana >= capOf(s, A))) draw(s, A, 1);
    }
    for (let i = 0; i < 2; i++) for (const u of P(s, i).board) if (u.cid === 'growing_organism' && !u.silenced) { u.pa += 1; u.ph += 1; }
    cleanup(s);
    for (let i = 0; i < 2; i++) for (const u of P(s, i).board) { u.ta = 0; if (u.dieEOT) u.destroy = true; }
    cleanup(s);
    if (s.over) return;
    for (let i = 0; i < 2; i++) for (const u of P(s, i).board) if (u.stance === 'def') u.dmg = 0;
    for (const u of P(s, A).board) if (u.stance === 'off') u.tapped = false;
    for (const u of P(s, B).board) if (u.stance === 'def') u.tapped = false;
    s.active = B;
    startRound(s);
  }

  function endAction(s, i) {
    s.passes = 0; s.priority = 1 - i; s.haste = null;
    cleanup(s);
  }

  // ---------- playing cards ----------
  function playCard(s, i, a) {
    const p = P(s, i);
    const hi = p.hand.findIndex((c) => c.uid === a.uid);
    if (hi < 0) return 'Card not in hand';
    const c = p.hand[hi]; const card = CARD(c.cid);
    if (!canActNow(s, i, card.type === 'instant')) return 'Not your action';
    let x = 0;
    const xr = xRange(s, i, card, c);
    if (xr) { x = Math.max(xr[0], Math.min(xr[1], a.x | 0)); }
    if (!canAfford(s, i, c, x)) return 'Not enough resources';
    if (card.id === 'ward' && p.ward) return 'You already have a Ward active';
    let t = a.target || null;
    if (card.target) {
      const valid = targetsFor(s, i, card.target);
      if (t && !valid.some((v) => sameTgt(v, t))) return 'Invalid target';
      if (!t && !card.optionalTarget) return 'Choose a target';
      if (!t && card.optionalTarget && valid.length && card.type !== 'minion') return 'Choose a target';
    }
    // pay
    let cost = cardCost(s, i, c) + (card.x === 'mana' ? x : 0);
    const health = paysHealth(s, c);
    p.hand.splice(hi, 1);
    if (health) { p.life -= cost; } else { p.mana -= cost; }
    if (card.corpseCost) p.corpses -= card.corpseCost;
    if (card.x === 'corpses') p.corpses -= x;
    if (card.x === 'corpses2') p.corpses -= 2 * x;
    const spell = isSpell(card);
    if (spell) p.r.spells += 1;
    if (isHero(s, i, 'bard') && stage(s, i) >= 1) p.r.bardDiscount = true;
    (p.played = p.played || []).push(card.id);
    const tName = t ? (t.kind === 'hero' ? (t.p === i ? 'their own hero' : pname(s, t.p)) : (findUnit(s, t.uid) ? nm(findUnit(s, t.uid).cid) : '')) : '';
    log(s, pname(s, i) + ' played ' + card.name + (card.x ? ' (X=' + x + ')' : '') + (tName ? ' on ' + tName : '') + '.');
    const sd = spell ? p.board.filter((u) => u.cid === 'fire_elemental' && !u.silenced).length : 0;
    const enemy = 1 - i;
    const tgtU = t && t.kind === 'unit' ? findUnit(s, t.uid) : null;
    const discardChosen = (n) => {
      const picks = (a.discard || []).map((uid) => p.hand.find((h) => h.uid === uid)).filter(Boolean);
      for (const h of p.hand) { if (picks.length >= n) break; if (picks.indexOf(h) < 0) picks.push(h); }
      for (const h of picks.slice(0, n)) { p.hand.splice(p.hand.indexOf(h), 1); log(s, pname(s, i) + ' discarded ' + nm(h.cid) + '.'); }
    };
    let keepPriority = card.type === 'instant';

    if (card.type === 'minion') {
      const u = summon(s, i, c.cid, a.stance);
      if (cost >= 5 && isHero(s, i, 'druid') && stage(s, i) >= 1) { u.pa += 2; u.ph += 2; }
      switch (c.cid) {
        case 'earth_elemental': for (const o of p.board) if (o !== u) { o.pa += 1; o.ph += 1; if (o.kw.indexOf('taunt') < 0 && !o.silenced) o.kw.push('taunt'); } break;
        case 'apprentice_librarian': u.ph += p.hand.length; break;
        case 'keeper': if ((a.mode | 0) === 1) { u.ph += 3; u.kw.push('taunt'); } else { u.pa += 3; u.kw.push('haste'); } break;
        case 'packmaster': if (tgtU) { tgtU.pa += 3; tgtU.ph += 3; } break;
        case 'pack_leader': summon(s, i, 'wolf', u.stance); summon(s, i, 'wolf', u.stance); break;
        case 'vampire_lord': draw(s, i, 2, { health: true }); break;
        case 'lord_of_the_pit': discardChosen(2); break;
        case 'infernal_imp': damage(s, i, { kind: 'hero', p: i }, 2); break;
        case 'body_bagger': gainCorpse(s, i, 1); break;
        case 'frenzied_ghoul': if (tgtU) tgtU.ta += 2; break;
        case 'hushing_librarian': if (tgtU) { silence(s, tgtU); log(s, nm(tgtU.cid) + ' is silenced.'); } break;
        case 'cursed_statue': s.delayed.push({ uid: u.uid, round: s.round + 1 }); break;
      }
      if (hasKw(u, 'haste') && s.active === i && !p.r.attacked) s.haste = { player: i, uid: u.uid };
    } else {
      const each = (pl, fn) => { for (const u of P(s, pl).board.slice()) if (findUnit(s, u.uid)) fn(u); };
      switch (c.cid) {
        case 'flamestrike': each(enemy, (u) => damage(s, i, { kind: 'unit', uid: u.uid }, 5 + sd)); break;
        case 'blizzard': each(enemy, (u) => { damage(s, i, { kind: 'unit', uid: u.uid }, 2 + sd); freeze(s, i, { kind: 'unit', uid: u.uid }); }); break;
        case 'pw_cancel': if (tgtU) { removeUnit(s, tgtU); log(s, nm(tgtU.cid) + ' is removed from the game.'); } break;
        case 'pw_command': if (tgtU) { removeUnit(s, tgtU); if (!tgtU.token) P(s, tgtU.owner).hand.push({ cid: tgtU.cid, uid: s.uid++ }); log(s, nm(tgtU.cid) + ' returns to hand.'); } break;
        case 'speed': { const ids = (p.played || []).filter((id) => id !== 'speed'); for (const id of ids) p.deck.push({ cid: id, uid: s.uid++ }); shuffle(s, p.deck); log(s, pname(s, i) + ' shuffled ' + ids.length + ' played card' + (ids.length === 1 ? '' : 's') + ' back into their deck.'); break; }
        case 'scry': {
          const top = p.deck.splice(0, 3);
          if (top.length) { s.pending = { type: 'scry', player: i, cards: top }; s.priority = i; }
          break;
        }
        case 'harmony': gainLife(s, i, 5, true); break;
        case 'ward': p.ward = true; break;
        case 'dissonance': each(enemy, (u) => freeze(s, i, { kind: 'unit', uid: u.uid })); break;
        case 'pw_harm': damage(s, i, t, 6 + sd); break;
        case 'pyroblast': damage(s, i, t, 10 + sd); break;
        case 'frost_lance': damage(s, i, t, 3 + sd); freeze(s, i, t); break;
        case 'shatter': if (tgtFrozen(s, t)) damage(s, i, t, 4 + sd); else freeze(s, i, t); break;
        case 'return_to_nature': {
          let n = 0; for (let k = 0; k < 2; k++) for (const u of P(s, k).board) { u.destroy = true; n++; }
          cleanup(s);
          for (let k = 0; k < n; k++) summon(s, enemy, 'sapling', 'def');
          break;
        }
        case 'stampede': damage(s, i, { kind: 'hero', p: enemy }, 2 + sd); each(enemy, (u) => damage(s, i, { kind: 'unit', uid: u.uid }, 2 + sd)); break;
        case 'recycle': if (tgtU) tgtU.destroy = true; draw(s, enemy, 1); break;
        case 'survival': { let m = 0; for (const u of p.board) m = Math.max(m, unitAtk(s, u)); damage(s, i, t, m + sd); break; }
        case 'natures_call': { const g = draw(s, i, 1); if (g.length && CARD(g[0].cid).cost >= 5) { log(s, 'Reveals ' + nm(g[0].cid) + ' and draws another.'); draw(s, i, 1); } break; }
        case 'natures_gift': ramp(s, i, 1); break;
        case 'natures_blessing': ramp(s, i, 2); break;
        case 'blossom': gainTemp(s, i, 1); break;
        case 'bloom': gainTemp(s, i, 2); p.nextDebt += 2; break;
        case 'growth': if (tgtU) { tgtU.pa += 2; tgtU.ph += 2; } break;
        case 'adaptive_growth': if (tgtU) { if ((a.mode | 0) === 1) { tgtU.pa += 4; tgtU.ph += 2; } else { tgtU.pa += 2; tgtU.ph += 4; } } break;
        case 'force_of_nature': for (const u of p.board) u.ta += 2; break;
        case 'doom': for (let k = 0; k < 2; k++) for (const u of P(s, k).board) u.destroy = true; break;
        case 'corpse_explosion': damage(s, i, { kind: 'hero', p: enemy }, 3 + x + sd); each(enemy, (u) => damage(s, i, { kind: 'unit', uid: u.uid }, 3 + x + sd)); break;
        case 'siphon_life': damage(s, i, t, x + sd, { lifesteal: true }); break;
        case 'soulfire': damage(s, i, t, 4 + sd); discardChosen(1); break;
        case 'sanguine_indulgence': draw(s, i, 2); break;
        case 'grave_knowledge': draw(s, i, 1 + x); break;
        case 'demonic_powers': if (tgtU) { tgtU.pa += 3 + x; tgtU.ph += 3 + x; tgtU.dieEOT = true; } break;
        case 'sanguine_strike': damage(s, i, t, 4 + sd, { lifesteal: true }); break;
      }
    }
    if (cost >= 5) addQuest(s, i, 'bigcard', 1);
    if (isHero(s, i, 'shaman') && stage(s, i) >= 3) gainTemp(s, i, 1);
    if (isHero(s, i, 'bard') && stage(s, i) >= 3) draw(s, i, 1);
    cleanup(s);
    if (s.pending && s.pending.type === 'scry') { s.pending.after = keepPriority ? 'keep' : 'pass'; return null; }
    if (s.haste) return null;
    if (!keepPriority) endAction(s, i);
    return null;
  }

  function usePower(s, i, a) {
    if (!canPower(s, i)) return 'Hero power not available';
    const p = P(s, i); const st = stage(s, i);
    const spec = powerSpec(s, i);
    const t = a.target || null;
    if (spec && !validTarget(s, i, spec, t)) return 'Choose a target';
    p.mana -= powerCost(s, i); p.r.power = true;
    const pt = t ? (t.kind === 'hero' ? pname(s, t.p) : (findUnit(s, t.uid) ? nm(findUnit(s, t.uid).cid) : '')) : '';
    log(s, pname(s, i) + ' used the hero power' + (pt ? ' on ' + pt : '') + '.');
    switch (p.hero) {
      case 'death_knight': if (st >= 2) { p.corpses -= 2; gainLife(s, i, 4); } else { p.corpses -= 1; gainLife(s, i, 2); } break;
      case 'warlock': { const x = Math.max(0, Math.min(p.corpses, a.x | 0)); p.corpses -= x; const u = findUnit(s, t.uid); if (u) u.ta += (st >= 2 ? 2 : 1) + x; break; }
      case 'shaman': { const n = st >= 2 ? 2 : 1; gainTemp(s, i, n); p.nextDebt += n; break; }
      case 'druid': { const u = findUnit(s, t.uid); const n = st >= 2 ? 2 : 1; if (u) { u.pa += n; u.ph += n; } break; }
      case 'abjurer': if (tgtFrozen(s, t)) damage(s, i, t, st >= 2 ? 4 : 2); else freeze(s, i, t); break;
      case 'bard': draw(s, i, 1); break;
    }
    if (s.pending && s.pending.type === 'block') { cleanup(s); return null; }
    endAction(s, i);
    return null;
  }

  function doAttack(s, i, a) {
    const p = P(s, i);
    if (s.over || s.pending || s.active !== i || s.priority !== i || p.r.attacked) return 'You cannot attack now';
    const list = (a.attackers || []);
    if (!list.length) return 'Choose attackers';
    const seen = {};
    const done = [];
    for (const e of list) {
      const u = findUnit(s, e.uid);
      if (!u || u.owner !== i || seen[e.uid]) return 'Invalid attacker';
      seen[e.uid] = 1;
      if (!canAttackWith(s, u)) return nm(u.cid) + ' cannot attack';
      if (u.stance === 'off') {
        const tg = e.target;
        if (!tg) return 'Choose a target for ' + nm(u.cid);
        if (tg.kind === 'hero') { if (tg.p !== 1 - i) return 'Invalid target'; }
        else { const v = findUnit(s, tg.uid); if (!v || v.owner !== 1 - i || isDormant(s, v)) return 'Invalid target'; }
        const left = tauntsAfter(s, i, done);
        if (left.length && !(tg.kind === 'unit' && left.indexOf(tg.uid) >= 0)) return 'Must attack a taunt unit first';
      }
      done.push(e);
    }
    p.r.attacked = true; s.haste = null;
    s.combat = { attacker: i, list: list.map((e) => ({ uid: e.uid, target: e.target || { kind: 'hero', p: 1 - i } })) };
    log(s, pname(s, i) + ' attacked with ' + list.map((e) => nm(findUnit(s, e.uid).cid)).join(', ') + '.');
    const defAtt = s.combat.list.some((e) => findUnit(s, e.uid).stance === 'def');
    const d = 1 - i;
    const canRespond = P(s, d).hand.some((c) => CARD(c.cid).type === 'instant' && canAfford(s, d, c, 0));
    s.pending = { type: 'block', player: d };
    if ((defAtt && eligibleBlockers(s, d).length) || canRespond || canPower(s, d)) { s.priority = d; return null; }
    s.pending = null;
    resolveCombat(s, []);
    return null;
  }

  function doBlocks(s, i, a) {
    if (!s.pending || s.pending.type !== 'block' || s.pending.player !== i) return 'Not blocking now';
    const blocks = a.blocks || [];
    const okB = eligibleBlockers(s, i).map((u) => u.uid);
    const usedB = {}, usedA = {};
    for (const [att, blk] of blocks) {
      const au = findUnit(s, att);
      const inCombat = s.combat.list.some((e) => e.uid === att);
      if (!au || !inCombat || au.stance !== 'def') return 'Can only block defense-stance attackers';
      if (okB.indexOf(blk) < 0 || usedB[blk] || usedA[att]) return 'Invalid blocker';
      usedB[blk] = 1; usedA[att] = 1;
    }
    resolveCombat(s, blocks);
    return null;
  }

  function fight(s, a, b) {
    const aa = unitAtk(s, a), ba = unitAtk(s, b);
    damage(s, a.owner, { kind: 'unit', uid: b.uid }, aa, { srcUnit: a, lifesteal: hasKw(a, 'lifesteal') });
    damage(s, b.owner, { kind: 'unit', uid: a.uid }, ba, { srcUnit: b, lifesteal: hasKw(b, 'lifesteal') });
  }

  function resolveCombat(s, blocks) {
    const cb = s.combat; const i = cb.attacker;
    s.pending = null; s.combat = null;
    const bm = {}; for (const [att, blk] of blocks) bm[att] = blk;
    for (const e of cb.list) {
      const u = findUnit(s, e.uid);
      if (!u || u.owner !== i || s.over) continue;
      if (isFrozen(s, u)) { log(s, nm(u.cid) + ' is frozen and its attack is cancelled.'); continue; }
      if (u.stance === 'def') {
        u.tapped = true;
        const b = bm[e.uid] ? findUnit(s, bm[e.uid]) : null;
        if (b) { if (b.stance === 'off') b.tapped = true; fight(s, u, b); }
        else damage(s, i, { kind: 'hero', p: 1 - i }, unitAtk(s, u), { srcUnit: u, lifesteal: hasKw(u, 'lifesteal') });
      } else {
        let tg = e.target;
        const tl = enemyTaunts(s, i);
        if (tl.length && !(tg.kind === 'unit' && tl.some((x) => x.uid === tg.uid))) tg = { kind: 'unit', uid: tl[0].uid };
        if (tg.kind === 'hero') damage(s, i, { kind: 'hero', p: 1 - i }, unitAtk(s, u), { srcUnit: u, lifesteal: hasKw(u, 'lifesteal') });
        else { const v = findUnit(s, tg.uid); if (v) fight(s, u, v); }
      }
      cleanup(s);
    }
    endAction(s, i);
  }

  function doScry(s, i, a) {
    const pd = s.pending;
    if (!pd || pd.type !== 'scry' || pd.player !== i) return 'Not scrying';
    const p = P(s, i); const cards = pd.cards.slice();
    let d = cards.findIndex((c) => c.uid === a.draw); if (d < 0) d = 0;
    const drawn = cards.splice(d, 1)[0];
    let t = cards.findIndex((c) => c.uid === a.top); if (t < 0) t = 0;
    const top = cards.length ? cards.splice(t, 1)[0] : null;
    for (const c of cards) p.deck.push(c);
    if (top) p.deck.unshift(top);
    p.hand.push(drawn); addQuest(s, i, 'draw', 1);
    if (isHero(s, i, 'bard') && false) {}
    s.pending = null;
    if (pd.after === 'pass') endAction(s, i); else cleanup(s);
    return null;
  }

  function doMulligan(s, i, a) {
    const pd = s.pending;
    if (!pd || pd.type !== 'mulligan' || pd.done[i]) return 'No mulligan now';
    if (whoActs(s) !== i) return 'Wait for the other player';
    const p = P(s, i);
    if (a.redraw) { for (const c of p.hand) p.deck.push(c); p.hand = p.deck.splice(0, 4); log(s, pname(s, i) + ' redrew their opening hand.'); }
    else log(s, pname(s, i) + ' kept their opening hand.');
    pd.done[i] = true;
    if (pd.done[0] && pd.done[1]) { s.pending = null; startRound(s); }
    return null;
  }

  function doStance(s, i, a) {
    if (!canActNow(s, i, false)) return 'Not your action';
    const u = findUnit(s, a.uid);
    if (!u || u.owner !== i) return 'Not your unit';
    if (u.tapped) return 'Tapped units cannot swap stance';
    if (isDormant(s, u)) return 'Dormant';
    u.stance = u.stance === 'off' ? 'def' : 'off'; u.swapped = s.round; u.tapped = true;
    log(s, nm(u.cid) + ' swaps to ' + (u.stance === 'off' ? 'Offense' : 'Defense') + '.');
    endAction(s, i);
    return null;
  }

  function doPass(s, i) {
    if (s.over) return 'Game over';
    if (s.haste && s.haste.player === i) { s.haste = null; endAction(s, i); return null; }
    if (s.pending || s.priority !== i) return 'Not your action';
    log(s, pname(s, i) + ' passed.');
    s.passes += 1;
    if (s.passes >= 2) endRound(s);
    else { s.priority = 1 - i; }
    return null;
  }

  // ---------- public API ----------
  function newGame(cfg) {
    const s = { v: 1, rng: (cfg.seed >>> 0) || 1, round: 0, first: cfg.first | 0, active: 1 - (cfg.first | 0), priority: cfg.first | 0, passes: 0, uid: 1,
      players: [], pending: null, haste: null, combat: null, winner: null, over: false, log: [], delayed: [], seq: 0 };
    for (let i = 0; i < 2; i++) {
      const dk = cfg.decks[i];
      const h = H[dk.hero];
      const p = { name: (cfg.names && cfg.names[i]) || h.name, hero: dk.hero, domain: h.domain, deckName: dk.name || h.name,
        life: 20, frozenUntil: -1, immuneUntil: -1, ward: false,
        deck: dk.cards.map((cid) => ({ cid, uid: s.uid++ })), hand: [], board: [],
        maxMana: 0, mana: 0, nextDebt: 0, corpses: 0, speed: 0, quest: { stage: 0, progress: 0 },
        r: { power: false, attacked: false, spells: 0, lifeGained: 0, bardDiscount: false } };
      s.players.push(p);
    }
    for (let i = 0; i < 2; i++) { shuffle(s, P(s, i).deck); P(s, i).hand = P(s, i).deck.splice(0, 4); }
    if (cfg.noMulligan) startRound(s);
    else { s.pending = { type: 'mulligan', done: [false, false] }; s.priority = s.first; }
    return s;
  }

  function apply(s, a) {
    if (s.over) return 'Game over';
    const i = a.p;
    let err = null;
    switch (a.t) {
      case 'play': err = playCard(s, i, a); break;
      case 'power': err = usePower(s, i, a); break;
      case 'attack': err = doAttack(s, i, a); break;
      case 'blocks': err = doBlocks(s, i, a); break;
      case 'scry': err = doScry(s, i, a); break;
      case 'stance': err = doStance(s, i, a); break;
      case 'mulligan': err = doMulligan(s, i, a); break;
      case 'pass': err = doPass(s, i); break;
      case 'surrender': if (i !== 0 && i !== 1) { err = 'Invalid player'; break; } log(s, pname(s, i) + ' surrendered.'); s.winner = 1 - i; s.over = true; s.pending = null; s.combat = null; s.haste = null; break;
      default: err = 'Unknown action';
    }
    if (!err) s.seq += 1;
    return err;
  }

  // who is expected to act right now
  function whoActs(s) {
    if (s.over) return -1;
    if (s.pending && s.pending.type === 'mulligan') return s.pending.done[s.first] ? 1 - s.first : s.first;
    if (s.pending) return s.pending.player;
    if (s.haste) return s.haste.player;
    return s.priority;
  }

  function clone(s) { return JSON.parse(JSON.stringify(s)); }
  function hash(s) {
    const str = JSON.stringify([s.seq, s.round, s.players.map((p) => [p.life, p.mana, p.hand.length, p.deck.length, p.board.map((u) => u.uid + ':' + u.dmg)])]);
    let h = 2166136261; for (let k = 0; k < str.length; k++) { h ^= str.charCodeAt(k); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }

  const api = { newGame, apply, clone, hash, whoActs, CARD, HEROES: H,
    unitAtk, unitMaxHp, unitHp, isFrozen, isFrozenHero, isDormant, hasKw, cardCost, canPlayCard, canAfford, paysHealth, xRange,
    targetsFor, capOf, sameTgt, canPower, powerCost, powerSpec, canAttack, tauntsAfter, canAttackWith, enemyTaunts, eligibleBlockers, findUnit, isSpell, canActNow };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
