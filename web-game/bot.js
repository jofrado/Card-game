/* Heuristic bot: tries the sensible legal actions, simulates each one step ahead and keeps the best. */
(function (root) {
  const E = (typeof module !== 'undefined' && module.exports) ? require('./engine.js') : root.Engine;
  const CARD = E.CARD;

  const KW = { taunt: 1, lifesteal: 1.2, undying: 2, haste: 0.3, elusive: 1.5 };
  const SPECIAL = { pit_overseer: 1.5, fire_elemental: 1, lightning_elemental: 2, priest_blood: 1.5, vampire_spawn: 2, grove_tender: 1.5,
    growing_organism: 1.5, water_elemental: 1, cursed_statue: -1, mana_spirit: 0.5 };

  function unitValue(s, u) {
    const a = E.unitAtk(s, u), h = E.unitHp(s, u);
    let v = a * 1.1 + h * 0.8 + 0.5;
    for (const k of u.kw) if (!u.silenced) v += KW[k] || 0;
    if (!u.silenced) v += SPECIAL[u.cid] || 0;
    if (E.isDormant(s, u)) v *= 0.6;
    if (u.dieEOT) v *= 0.2;
    if (u.tapped) v -= 0.3;
    return v;
  }
  function lifeVal(l) { return l + Math.min(Math.max(l, 0), 8) * 0.9; }

  function side(s, i) {
    const p = s.players[i]; const h = E.HEROES[p.hero];
    let v = lifeVal(p.life);
    for (const u of p.board) v += unitValue(s, u);
    v += Math.min(p.hand.length, 7) * 1.1;
    v += p.quest.stage * 5 + (p.quest.stage < 3 ? (p.quest.progress / h.needs[p.quest.stage]) * 2.5 : 0);
    if (p.domain === 'Corruption') v += Math.min(p.corpses, 8) * 0.5;
    v += p.maxMana * 0.6 + p.speed * 2;
    if (p.ward) v += 2;
    if (!p.deck.length) v -= 3;
    return v;
  }
  function evaluate(s, i) {
    if (s.over) return s.winner === i ? 1e6 : -1e6;
    let v = side(s, i) - side(s, 1 - i);
    // lethal pressure: what could my board deal next time
    const opp = s.players[1 - i];
    let threat = 0; for (const u of s.players[i].board) if (!E.isDormant(s, u)) threat += E.unitAtk(s, u);
    if (threat >= opp.life) v += 6;
    return v;
  }

  // ---------- candidate generation ----------
  function tgtList(s, i, spec, prefer) {
    const all = E.targetsFor(s, i, spec);
    // keep it small: heroes plus up to 6 units
    return all.slice(0, 10);
  }

  function playVariants(s, i, c) {
    const card = CARD(c.cid); const out = [];
    const base = { t: 'play', p: i, uid: c.uid };
    const xr = E.xRange(s, i, card, c);
    const xs = xr ? Array.from(new Set([xr[1], Math.floor(xr[1] / 2), Math.min(xr[1], 3), 0])).filter((x) => x >= (card.id === 'siphon_life' ? 1 : 0)) : [0];
    const modes = card.modes ? [0, 1] : [0];
    const stances = card.type === 'minion' ? ['def', 'off'] : [undefined];
    const targets = card.target ? tgtList(s, i, card.target) : [null];
    if (card.target && card.optionalTarget && !targets.length) targets.push(null);
    const p = s.players[i];
    const discard = card.discard ? p.hand.filter((h) => h.uid !== c.uid).sort((a, b) => CARD(a.cid).cost - CARD(b.cid).cost).slice(0, card.discard).map((h) => h.uid) : undefined;
    for (const x of xs) for (const m of modes) for (const st of stances) for (const t of targets) {
      out.push(Object.assign({}, base, { x, mode: m, stance: st, target: t || undefined, discard }));
      if (out.length > 40) return out;
    }
    return out;
  }

  function chooseBlocks(s, d) {
    const att = 1 - d;
    const cb = s.combat; if (!cb) return [];
    const attackers = cb.list.map((e) => E.findUnit(s, e.uid)).filter((u) => u && u.stance === 'def');
    const blockers = E.eligibleBlockers(s, d).slice();
    const incoming = attackers.reduce((n, u) => n + E.unitAtk(s, u), 0) + cb.list.filter((e) => { const u = E.findUnit(s, e.uid); return u && u.stance === 'off' && e.target.kind === 'hero'; }).reduce((n, e) => n + E.unitAtk(s, E.findUnit(s, e.uid)), 0);
    const desperate = incoming >= s.players[d].life;
    const plan = [];
    attackers.sort((a, b) => E.unitAtk(s, b) - E.unitAtk(s, a));
    for (const a of attackers) {
      const aa = E.unitAtk(s, a), ah = E.unitHp(s, a);
      let best = null, bestScore = -1e9;
      for (const b of blockers) {
        const ba = E.unitAtk(s, b), bh = E.unitHp(s, b);
        const survives = bh > aa, kills = ba >= ah;
        let sc = (kills ? unitValue(s, a) : 0) - (survives ? 0 : unitValue(s, b)) + aa * 0.6;
        if (b.stance === 'off') sc -= 1;
        if (sc > bestScore) { bestScore = sc; best = b; }
      }
      if (best && (bestScore > 0 || desperate)) { plan.push([a.uid, best.uid]); blockers.splice(blockers.indexOf(best), 1); }
    }
    return plan;
  }

  function attackPlans(s, i) {
    const p = s.players[i]; const opp = s.players[1 - i];
    const ready = p.board.filter((u) => E.canAttackWith(s, u));
    if (!ready.length) return [];
    const taunts = E.enemyTaunts(s, i);
    const enemyUnits = opp.board.filter((u) => !E.isDormant(s, u));
    const bestTrade = (u) => {
      const a = E.unitAtk(s, u), h = E.unitHp(s, u);
      let best = null, sc = -1e9;
      const pool = taunts.length ? taunts : enemyUnits;
      for (const v of pool) {
        const kills = a >= E.unitHp(s, v), dies = E.unitAtk(s, v) >= h;
        const val = (kills ? unitValue(s, v) : a * 0.3) - (dies ? unitValue(s, u) : 0);
        if (val > sc) { sc = val; best = v; }
      }
      return { v: best, sc };
    };
    const plans = [];
    const offTarget = (u, mode) => {
      if (taunts.length) { const bt = bestTrade(u); return bt.v ? { kind: 'unit', uid: bt.v.uid } : null; }
      if (mode === 'face') return { kind: 'hero', p: 1 - i };
      const bt = bestTrade(u); return bt.v && bt.sc > 0 ? { kind: 'unit', uid: bt.v.uid } : { kind: 'hero', p: 1 - i };
    };
    for (const mode of ['face', 'trade']) for (const withDef of [true, false]) {
      const list = [];
      for (const u of ready) {
        if (u.stance === 'def') { if (withDef && E.unitAtk(s, u) > 0) list.push({ uid: u.uid }); continue; }
        if (E.unitAtk(s, u) <= 0) continue;
        const t = offTarget(u, mode); if (!t) continue;
        list.push({ uid: u.uid, target: t });
      }
      if (list.length) plans.push({ t: 'attack', p: i, attackers: list });
    }
    return plans;
  }

  function simulate(s, a) {
    const c = E.clone(s);
    const err = E.apply(c, a);
    if (err) return null;
    // let the defender block with the heuristic so attack plans can be judged
    if (c.pending && c.pending.type === 'block') {
      const d = c.pending.player;
      E.apply(c, { t: 'blocks', p: d, blocks: chooseBlocks(c, d) });
    }
    if (c.pending && c.pending.type === 'scry') E.apply(c, scryChoice(c, c.pending.player));
    return c;
  }

  function scryChoice(s, i) {
    const cards = s.pending.cards.slice();
    const p = s.players[i];
    const want = (c) => { const cost = CARD(c.cid).cost; return -Math.abs(cost - (p.maxMana + 1)) + (cost <= p.maxMana + 1 ? 2 : 0); };
    cards.sort((a, b) => want(b) - want(a));
    return { t: 'scry', p: i, draw: cards[0].uid, top: cards[1] ? cards[1].uid : undefined };
  }

  function candidates(s, i) {
    const out = [];
    const p = s.players[i];
    if (s.pending && s.pending.type === 'scry') return [scryChoice(s, i)];
    if (s.pending && s.pending.type === 'block') {
      out.push({ t: 'blocks', p: i, blocks: chooseBlocks(s, i) });
      out.push({ t: 'blocks', p: i, blocks: [] });
      const atts = (s.combat ? s.combat.list : []).map((e) => E.findUnit(s, e.uid)).filter((u) => u && u.stance === 'def');
      const bls = E.eligibleBlockers(s, i);
      const greedy = []; const used = {};
      for (const a of atts) for (const b of bls) {
        out.push({ t: 'blocks', p: i, blocks: [[a.uid, b.uid]] });
        if (!used[b.uid] && !greedy.some((g) => g[0] === a.uid) && E.unitHp(s, b) > E.unitAtk(s, a)) { greedy.push([a.uid, b.uid]); used[b.uid] = 1; }
      }
      if (greedy.length) out.push({ t: 'blocks', p: i, blocks: greedy });
      if (atts.length > 1 && bls.length > 1) { const all = []; const u2 = {}; for (const a of atts) { const b = bls.find((x) => !u2[x.uid]); if (b) { all.push([a.uid, b.uid]); u2[b.uid] = 1; } } out.push({ t: 'blocks', p: i, blocks: all }); }
      for (const c of p.hand) if (CARD(c.cid).type === 'instant' && E.canPlayCard(s, i, c)) out.push(...playVariants(s, i, c));
      if (E.canPower(s, i)) { const spec = E.powerSpec(s, i); if (spec) for (const t of tgtList(s, i, spec)) out.push({ t: 'power', p: i, target: t }); else out.push({ t: 'power', p: i }); }
      return out;
    }
    if (s.haste && s.haste.player === i) { out.push(...attackPlans(s, i)); out.push({ t: 'pass', p: i }); return out; }
    for (const c of p.hand) if (E.canPlayCard(s, i, c)) out.push(...playVariants(s, i, c));
    if (E.canPower(s, i)) {
      const spec = E.powerSpec(s, i);
      const xs = s.players[i].hero === 'warlock' ? Array.from(new Set([0, s.players[i].corpses])) : [0];
      if (spec) { for (const t of tgtList(s, i, spec)) for (const x of xs) out.push({ t: 'power', p: i, target: t, x }); }
      else out.push({ t: 'power', p: i });
    }
    if (E.canAttack(s, i)) out.push(...attackPlans(s, i));
    for (const u of p.board) if (!u.tapped && !E.isDormant(s, u) && u.entered < s.round && u.swapped !== s.round) out.push({ t: 'stance', p: i, uid: u.uid, swap: true });
    return out;
  }

  function choose(s, i) {
    const who = E.whoActs(s);
    if (who !== i) return null;
    if (s.pending && s.pending.type === 'mulligan') {
      const cheap = s.players[i].hand.filter((c) => CARD(c.cid).cost <= 3).length;
      return { t: 'mulligan', p: i, redraw: cheap < 2 };
    }
    const baseline = (() => {
      if (s.pending && s.pending.type === 'block') return -1e9;
      if (s.pending) return -1e9;
      return evaluate(s, i);
    })();
    let best = s.pending ? null : { t: 'pass', p: i }, bestV = baseline + 0.25;
    for (const a of candidates(s, i)) {
      const c = simulate(s, a);
      if (!c) continue;
      let v = evaluate(c, i);
      if (a.swap) v -= 1.2;
      if (a.t === 'play' && CARD(s.players[i].hand.find((h) => h.uid === a.uid).cid).type === 'instant' && !s.pending) v -= 0.4;
      if (v > bestV) { bestV = v; best = a; }
    }
    if (!best) best = s.pending && s.pending.type === 'block' ? { t: 'blocks', p: i, blocks: [] } : { t: 'pass', p: i };
    const out = Object.assign({}, best); delete out.swap;
    return out;
  }

  const api = { choose, evaluate, chooseBlocks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Bot = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
