/* App shell: menu, deck setup, the board UI, bot loop, same-device play, online lobbies, collection and deck builder. */
(function () {
  const D = window.GameData, E = window.Engine, B = window.Bot, CARD = E.CARD;
  const $app = document.getElementById('app');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } },
  };

  const A = {
    screen: 'menu', game: null, mode: null, me: 0, lastView: 0,
    opts: Object.assign({ flip: true, cover: false }, store.get('hcg.opts', {})),
    setup: { d0: 'dk', d1: 'warlock', first: 'random' },
    ui: {}, sheet: null, toastMsg: null, cover: null, logOpen: false,
    tab: 'cards', filter: 'All', editing: null,
    room: undefined, lobby: null, net: null, botTimer: null,
  };

  // ---------- decks ----------
  function customDecks() { return store.get('hcg.decks', []); }
  function allDecks() { return D.DECKS.map((d) => Object.assign({ starter: true }, d)).concat(customDecks()); }
  function deckById(id) { return allDecks().find((d) => d.id === id) || D.DECKS[0]; }
  function deckErrors(d) {
    const errs = []; const h = D.HEROES[d.hero];
    if (!h) return ['Unknown hero'];
    if (d.cards.length !== 20) errs.push(d.cards.length + '/20 cards');
    const cnt = {};
    for (const c of d.cards) {
      const cd = CARD(c); if (!cd || cd.token) { errs.push('Unknown card'); continue; }
      cnt[c] = (cnt[c] || 0) + 1;
      if (cd.domain !== h.domain && cd.domain !== 'Neutral') errs.push(cd.name + ' is not ' + h.domain);
    }
    for (const c in cnt) if (cnt[c] > 2) errs.push('More than 2 copies of ' + CARD(c).name);
    return Array.from(new Set(errs));
  }
  function deckSelect(id, val, withRandom) {
    const opts = (withRandom ? `<option value="random" ${val === 'random' ? 'selected' : ''}>Random deck</option>` : '') + allDecks().filter((d) => !deckErrors(d).length).map((d) => `<option value="${esc(d.id)}" ${d.id === val ? 'selected' : ''}>${esc(d.name)} (${esc(D.HEROES[d.hero].name)})${d.starter ? '' : ' · custom'}</option>`).join('');
    return `<select id="${id}" data-change="${id}">${opts}</select>`;
  }

  // ---------- card rendering ----------
  function typeLine(c) { return [c.domain, c.type === 'minion' ? 'Minion' : c.type === 'instant' ? 'Instant' : 'Spell', c.tribe].filter(Boolean).join(' · '); }
  function cardHTML(cid, o) {
    o = o || {}; const c = CARD(cid);
    const cost = o.cost != null ? o.cost : (c.costLabel || c.cost);
    const tag = o.tag || 'div';
    const cc = o.hp ? 'hp' : c.corpseCost ? 'cp' : '';
    const shown = c.corpseCost ? c.corpseCost : cost;
    return `<${tag} class="card d-${c.domain} ${o.cls || ''}" ${o.attrs || ''}><span class="cost ${cc} ${String(shown).length > 2 ? 'sm' : ''}" title="${c.corpseCost ? 'Costs corpses' : 'Mana cost'}">${esc(shown)}</span><div class="nm">${esc(c.name)}</div><div class="ty">${esc(typeLine(c))}</div><div class="tx">${md(c.text)}</div>${c.type === 'minion' ? `<div class="st"><span class="a">${o.atk != null ? o.atk : c.atk}</span><span class="h">${o.hpv != null ? o.hpv : c.hp}</span></div>` : ''}${o.badge ? `<span class="badge">${esc(o.badge)}</span>` : ''}</${tag}>`;
  }

  // ---------- render root ----------
  function render() {
    let html = '';
    if (A.screen === 'menu') html = menuHTML();
    else if (A.screen === 'setup') html = setupHTML();
    else if (A.screen === 'game') html = gameHTML();
    else if (A.screen === 'collection') html = collectionHTML();
    else if (A.screen === 'builder') html = builderHTML();
    else if (A.screen === 'online') html = onlineHTML();
    else if (A.screen === 'rules') html = rulesHTML();
    if (A.screen === 'game' && A.game && A.game.pending && A.game.pending.type === 'mulligan' && E.whoActs(A.game) === viewPlayer() && A.cover == null && (A.mode !== 'bot' || viewPlayer() === 0) && (!A.sheet || (A.sheet.kind !== 'mulligan' && A.sheet.kind !== 'surrender'))) A.sheet = { kind: 'mulligan' };
    html += sheetHTML();
    if (A.cover != null && A.screen === 'game') html += `<div class="cover"><div><h2>Pass to ${esc(A.game.players[A.cover].name)}</h2><p class="muted">Their hand is hidden until they tap.</p><button class="btn primary" data-act="uncover">I'm ready</button></div></div>`;
    if (A.toastMsg) html += `<div class="toast" role="status">${esc(A.toastMsg)}</div>`;
    $app.innerHTML = html;
    afterRender();
  }
  let toastTimer = null;
  function toast(m) { A.toastMsg = m; clearTimeout(toastTimer); toastTimer = setTimeout(() => { A.toastMsg = null; render(); }, 2200); render(); }

  // ---------- menu ----------
  function menuHTML() {
    const fan = ['vampire_lord', 'ancient', 'water_elemental'].map((cid, k) => cardHTML(cid, { attrs: `style="transform:translateX(-50%) rotate(${(k - 1) * 14}deg) translateY(${k === 1 ? -8 : 6}px)"` })).join('');
    const online = A.room === null ? '<span class="muted">Not available in this view</span>' : '<span>Host a lobby or join with a code</span>';
    return `<div class="scroll"><div class="page">
      <div class="menu-hero"><div class="menu-title"><h1>Hero Card Game</h1><p>Starter kit prototype: six heroes, three domains, full rules. Pick a mode to play.</p></div><div class="fan" aria-hidden="true">${fan}</div></div>
      <div class="modes">
        <button class="mode" data-act="go-setup" data-mode="bot"><b>Play vs bot</b><span>You against the computer</span></button>
        <button class="mode" data-act="go-setup" data-mode="local"><b>Same device</b><span>Two players face to face; the board turns for each player</span></button>
        <button class="mode" data-act="go-online"><b>Online lobby</b>${online}</button>
        <button class="mode" data-act="go-collection"><b>Collection &amp; decks</b><span>Browse every card, build and edit decks</span></button>
        <button class="mode" data-act="go-rules"><b>How to play</b><span>The rules in two minutes</span></button>
      </div></div></div>`;
  }

  function setupHTML() {
    const local = A.mode === 'local';
    const st = A.setup;
    return `<div class="scroll"><div class="page"><div class="row" style="justify-content:space-between"><h2>${local ? 'Same-device game' : 'Play vs bot'}</h2><button class="btn sm" data-act="go-menu">Back</button></div>
      <div class="setup" style="margin-top:16px">
        <div class="panel"><label class="f">${local ? 'Player 1 deck' : 'Your deck'}${deckSelect('d0', st.d0)}</label></div>
        <div class="panel"><label class="f">${local ? 'Player 2 deck' : 'Bot deck'}${deckSelect('d1', st.d1, !local)}</label></div>
        <div class="panel"><label class="f">Who goes first<select data-change="first"><option value="random" ${st.first === 'random' ? 'selected' : ''}>Random</option><option value="0" ${st.first === '0' ? 'selected' : ''}>${local ? 'Player 1' : 'You'}</option><option value="1" ${st.first === '1' ? 'selected' : ''}>${local ? 'Player 2' : 'Bot'}</option></select></label>
        ${local ? `<label class="row"><input type="checkbox" data-change="flip" ${A.opts.flip ? 'checked' : ''}> Turn the board for each player</label><label class="row"><input type="checkbox" data-change="cover" ${A.opts.cover ? 'checked' : ''}> Hide the screen between players</label>` : ''}</div>
      </div>
      <div class="row" style="margin-top:16px"><button class="btn primary" data-act="start">Start game</button></div></div></div>`;
  }

  function rulesHTML() {
    return `<div class="scroll"><div class="page rules"><div class="row" style="justify-content:space-between"><h2>How to play</h2><button class="btn sm" data-act="go-menu">Back</button></div>
      <p>Bring your hero's life from 20 to 0. Each hero has a hero power and a three-stage quest; the last stage is meant to win the game.</p>
      <h3>Rounds</h3><ul><li>Heroes start at <b>20 life</b>, which is also the maximum. Healing beyond 20 is lost.</li><li>Mana grows by 1 each round, up to 10. Everyone draws a card each round.</li><li>Players take turns doing <b>one action</b>: play a card, attack, swap a unit's stance (this taps it) or use the hero power. Passing twice in a row ends the round.</li><li>The <b>active player</b> (it swaps each round) is the only one who can attack, once per round, with any number of units. The player who goes first plays first, but the other player attacks first.</li><li><b>Instants</b> are free: play them any time you could act, or in response to an attack. You can also use your hero power in response to an attack. A unit frozen before its attack resolves doesn't attack.</li></ul>
      <h3>Stances</h3><ul><li><b>Offense</b> units pick their target (a unit or the hero); they can't be blocked, and they can't block.</li><li><b>Defense</b> units attack the hero and the opponent may block them. Attacking taps them. They heal fully at the end of every round.</li><li>Tapped units can't act. Offense units untap at the end of your turn, Defense units at the end of the opponent's.</li><li>Only Defense units can block, and only Defense-stance attackers can be blocked.</li><li>Units hit back when attacked. <b>Taunt</b> units must be attacked first by Offense units, unless the taunt unit is tapped.</li></ul>
      <h3>Keywords</h3><ul><li><b>Freeze:</b> can't attack until the end of this round (a frozen hero's power costs 1 more this round).</li><li><b>Lifesteal</b>, <b>Undying</b> (comes back once), <b>Haste</b> (attack right as it's played), <b>Ramp</b> (+1 empty max mana; at 10 max mana, draw a card instead), <b>Temporary mana</b> (this round only).</li><li><b>Corpses:</b> Corruption heroes gain one whenever any unit dies, and spend them on cards and the hero power.</li></ul>
    </div></div>`;
  }

  // ---------- game setup ----------
  function deckForGame(id) {
    if (id === 'random') { const ok = allDecks().filter((x) => !deckErrors(x).length); id = ok[(Math.random() * ok.length) | 0].id; }
    const d = deckById(id); return { name: d.name, hero: d.hero, cards: d.cards.slice() }; }
  function startLocalGame() {
    const st = A.setup; const first = st.first === 'random' ? (Math.random() < 0.5 ? 0 : 1) : +st.first;
    const names = A.mode === 'bot' ? ['You', 'Bot'] : ['Player 1', 'Player 2'];
    A.game = E.newGame({ seed: (Math.random() * 2 ** 31) | 0, decks: [deckForGame(st.d0), deckForGame(st.d1)], first, names });
    A.me = 0; A.ui = {}; A.sheet = null; A.cover = null; A.lastMsg = null; A.lastView = E.whoActs(A.game); A.screen = 'game';
    render();
  }

  // ---------- game view ----------
  function viewPlayer() {
    if (A.mode !== 'local') return A.me;
    const w = E.whoActs(A.game);
    return w < 0 ? A.lastView : w;
  }
  function myTurnToAct(v) { return E.whoActs(A.game) === v; }

  function powerText(s, i) {
    const p = s.players[i]; const st = p.quest.stage; const c = E.powerCost(s, i);
    const t = {
      death_knight: st >= 2 ? 'Spend 2 corpses: gain 4 life.' : 'Spend 1 corpse: gain 2 life.',
      warlock: 'A friendly minion gets +' + (st >= 2 ? 2 : 1) + ' attack this turn, plus +1 for each corpse you spend.',
      shaman: st >= 2 ? 'Gain 2 temporary mana; you have 2 less mana next round.' : 'Gain 1 temporary mana; you have 1 less mana next round.',
      druid: 'Give a friendly minion +' + (st >= 2 ? '2/+2' : '1/+1') + '.',
      abjurer: "Freeze an enemy. If it's already frozen, deal " + (st >= 2 ? 4 : 2) + ' damage to it instead.',
      bard: st >= 2 ? 'Draw a card.' : 'If you played a spell this turn, draw a card.',
    }[p.hero];
    return c + ' mana: ' + t + (E.isFrozenHero(s, i) ? ' (costs 1 more while frozen)' : '') + (p.r.power ? ' Already used this round.' : ' Once per round.');
  }
  function questText(s, i) {
    const p = s.players[i]; const h = D.HEROES[p.hero];
    const head = p.quest.stage >= 3 ? 'Quest complete.' : 'Stage ' + (p.quest.stage + 1) + ' progress: ' + p.quest.progress + '/' + h.needs[p.quest.stage] + '.';
    return h.questText + '\n' + head + '\n' + h.stages.map((x, k) => (p.quest.stage > k ? '✓ ' : (p.quest.stage === k ? '→ ' : '· ')) + 'Stage ' + (k + 1) + ': ' + x).join('\n');
  }
  function effectsList(s, i) {
    const p = s.players[i]; const out = []; const h = D.HEROES[p.hero];
    const cnt = (cid) => p.board.filter((u) => u.cid === cid && !u.silenced).length;
    if (p.speed) out.push('Power Chord: Speed ×' + p.speed + ': draw ' + p.speed + ' extra card' + (p.speed > 1 ? 's' : '') + ' at the start of your turn.');
    if (p.ward) out.push('Ward: the next lethal damage is prevented and your hero becomes immune.');
    if (p.immuneUntil >= s.round) out.push('Immune: takes no damage until the end of round ' + p.immuneUntil + '.');
    if (E.isFrozenHero(s, i)) out.push('Frozen: hero power costs 1 more until the end of round ' + p.frozenUntil + '.');
    if (p.nextDebt) out.push(p.nextDebt + ' less mana next round (borrowed mana).');
    if (p.hero === 'bard' && p.quest.stage >= 1 && !p.r.bardDiscount) out.push('Your first spell this turn costs 2 less.');
    if (p.r.lifeGained) out.push('Gained ' + p.r.lifeGained + ' life this turn.');
    if (cnt('lightning_elemental')) out.push('Lightning Elemental: your cards cost ' + cnt('lightning_elemental') + ' less.');
    if (cnt('fire_elemental')) out.push('Fire Elemental: your spells deal ' + cnt('fire_elemental') + ' more damage.');
    if (cnt('pit_overseer')) out.push('Pit Overseer: your other minions have +' + cnt('pit_overseer') + ' attack.');
    if (cnt('priest_blood')) out.push('Priest of the Blood Rite: gain ' + cnt('priest_blood') + ' more life whenever you gain life.');
    for (const d of s.delayed) { const u = E.findUnit(s, d.uid); if (u && u.owner === i && !u.silenced) out.push('Cursed Statue: destroys all units at the start of round ' + d.round + '.'); }
    for (let k = 0; k < p.quest.stage; k++) out.push('Quest reward: ' + h.stages[k]);
    if (p.maxMana >= E.capOf(s, i)) out.push('Mana is at the cap of ' + E.capOf(s, i) + '.');
    return out;
  }
  function heroHTML(i, mine) {
    const s = A.game; const p = s.players[i]; const h = D.HEROES[p.hero];
    const tgt = isTarget({ kind: 'hero', p: i });
    const tags = []; const tg = (cls, label, tip) => tags.push(`<button class="stat ${cls}" data-act="hero" data-p="${i}" data-tip="${esc(tip)}">${label}</button>`);
    tg('mana', `Mana ${p.mana}/${p.maxMana}${p.nextDebt ? ' · −' + p.nextDebt + ' next' : ''}`, 'Mana available this round / maximum mana.' + (p.nextDebt ? '\n' + p.nextDebt + ' less mana next round.' : '') + '\nMaximum grows by 1 each round, up to ' + E.capOf(s, i) + '.');
    if (p.domain === 'Corruption') tg('corpse', `Corpses ${p.corpses}`, 'Gain a corpse whenever any unit dies, yours or the enemy\'s. Corruption cards and the hero power spend them.');
    tg('quest', `Quest ${p.quest.stage >= 3 ? 'done' : (p.quest.stage + 1) + ': ' + p.quest.progress + '/' + h.needs[p.quest.stage]}`, questText(s, i));
    tg('power', `Power ${E.powerCost(s, i)}${p.r.power ? ' · used' : ''}`, 'Hero power: ' + powerText(s, i));
    if (!mine) tg('', `Hand ${p.hand.length}`, 'Cards in hand.');
    tg('', `Deck ${p.deck.length}`, 'Cards left in deck. If it is empty, your draw at the start of each round deals 1 damage instead. Other draws just do nothing.');
    const eff = effectsList(s, i).filter((x) => x.indexOf('Quest reward') !== 0 && x.indexOf('Mana is at') !== 0);
    if (E.isFrozenHero(s, i)) tg('frz', 'Frozen', 'Hero power costs 1 more until the end of round ' + p.frozenUntil + '.');
    if (p.ward) tg('ward', 'Ward', 'The next lethal damage is prevented and the hero becomes immune until the next turn.');
    if (p.immuneUntil >= s.round) tg('ward', 'Immune', 'Takes no damage until the end of round ' + p.immuneUntil + '.');
    if (p.speed) tg('eff', 'Speed ×' + p.speed, 'Draw ' + p.speed + ' extra card' + (p.speed > 1 ? 's' : '') + ' at the start of your turn, for the rest of the game.');
    const all = effectsList(s, i);
    if (all.length) tg('eff', 'Effects ' + all.length, all.join('\n'));
    const act = s.active === i ? ' · <span style="color:var(--brass)">attacking turn</span>' : '';
    return `<div class="herobar ${mine ? 'me' : 'them'}"><button class="hero ${tgt ? 'tgt' : ''}" data-act="hero" data-p="${i}"><span class="life">${p.life}</span><span><span class="hn">${esc(p.name)}</span><br><span class="sub">${esc(h.name)}${act}</span></span></button><div class="stats">${tags.join('')}</div></div>`;
  }

  function unitHTML(u) {
    const s = A.game; const c = CARD(u.cid);
    const atk = E.unitAtk(s, u), hp = E.unitHp(s, u), max = E.unitMaxHp(s, u);
    const chips = [];
    for (const k of u.kw) if (!u.silenced) chips.push({ taunt: 'Taunt', lifesteal: 'Lifesteal', undying: 'Undying', haste: 'Haste', elusive: 'Elusive' }[k] || k);
    if (u.silenced) chips.push('Silenced');
    if (E.isDormant(s, u)) chips.push('Asleep');
    if (E.isFrozen(s, u)) chips.push('Frozen');
    if (u.tapped) chips.push('Tapped');
    if (u.dieEOT) chips.push('Dies at end');
    for (const d of s.delayed) if (d.uid === u.uid && !u.silenced) chips.push('Wipes at R' + d.round + ' start');
    const cls = ['unit', 'd-' + c.domain, u.stance, u.tapped ? 'tapped' : '', E.isFrozen(s, u) ? 'frozen' : '', E.isDormant(s, u) ? 'dormant' : '',
      isTarget({ kind: 'unit', uid: u.uid }) ? 'tgt' : '', isSelected(u.uid) ? 'sel' : '', isAttacking(u.uid) ? 'atk' : ''].join(' ');
    const tip = c.name + ' (' + atk + '/' + hp + ')' + (c.text && !u.silenced ? '\n' + c.text.replace(/\*\*/g, '') : '') + (chips.length ? '\n' + chips.join(', ') : '');
    return `<button class="${cls}" data-act="unit" data-uid="${u.uid}" title="${esc(tip)}" aria-label="${esc(c.name)} ${atk} attack ${hp} health"><span class="stn">${u.stance === 'off' ? 'OFF' : 'DEF'}</span><span class="un">${esc(c.name)}</span><span class="chips">${chips.map((x) => `<i>${esc(x)}</i>`).join('')}</span><span class="ah"><b class="a">${atk}</b><b class="h ${hp < max ? 'hurt' : ''}">${hp}</b></span></button>`;
  }

  function boardHTML(i) {
    const b = A.game.players[i].board;
    return `<div class="board ${b.length ? '' : 'empty'}" data-empty="No units">${b.map(unitHTML).join('')}</div>`;
  }

  function handHTML(v) {
    const s = A.game; const p = s.players[v];
    if (A.mode === 'online' && v !== A.me) return '<div class="hand"></div>';
    return `<div class="hand">${p.hand.map((c) => {
      const ok = E.canPlayCard(s, v, c);
      const hp = E.paysHealth(s, c);
      const card = CARD(c.cid);
      const cost = card.costLabel && card.x === 'mana' ? 'X+' + E.cardCost(s, v, c) : card.corpseCost ? card.costLabel : E.cardCost(s, v, c);
      return cardHTML(c.cid, { tag: 'button', cls: ok ? 'ok' : 'no', hp, cost, attrs: `data-act="hand" data-uid="${c.uid}"` });
    }).join('')}</div>`;
  }

  function statusText(v) {
    const s = A.game;
    if (s.over) return (s.winner === v ? 'You win!' : esc(s.players[s.winner].name) + ' wins.');
    const ui = A.ui;
    if (s.pending && s.pending.type === 'mulligan') return E.whoActs(s) === v ? 'Choose whether to keep your opening hand' : 'Opponent is choosing their opening hand…';
    if (ui.target) return 'Choose a target' + (ui.target.label ? ' for ' + esc(ui.target.label) : '');
    if (ui.attack) return ui.attack.waiting ? 'Pick a target for that Offense unit' : 'Tap units to attack with';
    if (s.pending && s.pending.type === 'block' && s.pending.player === v) return E.eligibleBlockers(s, v).length && s.combat && s.combat.list.some((e) => { const u = E.findUnit(s, e.uid); return u && u.stance === 'def'; }) ? 'Incoming attack: assign blockers or play instants' : 'Incoming attack: play instants or continue';
    if (s.pending && s.pending.type === 'scry' && s.pending.player === v) return 'Scry: choose cards';
    const w = E.whoActs(s);
    if (w === v) {
      if (s.haste) return 'Haste: attack now or skip';
      return 'Your action' + (s.passes === 1 ? ' · opponent passed' : '');
    }
    if (A.mode === 'online' && A.net && A.net.lost) return 'Waiting for opponent (connection lost?)';
    return (A.mode === 'bot' ? 'Bot is thinking…' : 'Opponent is acting…');
  }

  function actionsHTML(v) {
    const s = A.game; const ui = A.ui; const btn = [];
    if (s.over) {
      btn.push(A.mode === 'online' ? '<button class="btn primary" data-act="leave">Back to menu</button>' : '<button class="btn primary" data-act="rematch">Rematch</button><button class="btn" data-act="leave">Menu</button>');
    } else if (ui.target) {
      if (ui.target.optional) btn.push('<button class="btn" data-act="tgt-none">No target</button>');
      btn.push('<button class="btn" data-act="cancel">Cancel</button>');
    } else if (ui.attack) {
      const n = ui.attack.list.length; const ready = n && ui.attack.list.every((e) => e.ready);
      btn.push(`<button class="btn primary" data-act="attack-go" ${ready ? '' : 'disabled'}>Attack with ${n}</button><button class="btn" data-act="cancel">Cancel</button>`);
    } else if (s.pending && s.pending.type === 'block' && s.pending.player === v) {
      const n = (ui.block && ui.block.pairs.length) || 0;
      btn.push(`<button class="btn primary" data-act="block-go">${n ? 'Confirm ' + n + ' block' + (n > 1 ? 's' : '') : 'Continue'}</button>`);
      if (E.canPower(s, v)) btn.push(`<button class="btn" data-act="power" data-tip="${esc(powerText(s, v))}">Hero power (${E.powerCost(s, v)})</button>`);
    } else if (myTurnToAct(v) && s.haste) {
      btn.push('<button class="btn primary" data-act="attack">Attack now</button><button class="btn" data-act="pass">Skip</button>');
    } else if (myTurnToAct(v) && !s.pending) {
      const h = D.HEROES[s.players[v].hero];
      btn.push(`<button class="btn" data-act="power" data-tip="${esc(powerText(s, v))}" ${E.canPower(s, v) ? '' : 'disabled'}>Hero power (${E.powerCost(s, v)})</button>`);
      btn.push(`<button class="btn" data-act="attack" ${E.canAttack(s, v) ? '' : 'disabled'}>Attack</button>`);
      btn.push(`<button class="btn primary" data-act="pass">${s.passes === 1 ? 'End round' : 'Pass'}</button>`);
    }
    btn.push('<button class="btn sm" data-act="log">Log</button>');
    if (!s.over) btn.push('<button class="btn sm" data-act="surrender">Surrender</button>');
    return `<div class="actions">${btn.join('')}</div>`;
  }

  function gameHTML() {
    const s = A.game; const v = viewPlayer(); const o = 1 - v;
    const flip = A.mode === 'local' && A.opts.flip && v === 1;
    const lm = A.lastMsg && A.lastMsg.by !== v ? `<span class="last">${esc(A.lastMsg.text)}</span>` : '';
    return `<div class="game ${flip ? 'flip' : ''}">${heroHTML(o, false)}${boardHTML(o)}<div class="status"><span class="msg">${statusText(v)}${lm}</span><span class="rd">Round ${s.round}</span></div>${boardHTML(v)}${heroHTML(v, true)}${actionsHTML(v)}${handHTML(v)}</div>`;
  }

  // ---------- selection helpers ----------
  function isTarget(t) {
    if (A.ui.target) return A.ui.target.list.some((x) => E.sameTgt(x, t));
    if (A.ui.attack && A.ui.attack.waiting) return attackTargets().some((x) => E.sameTgt(x, t));
    return false;
  }
  function isSelected(uid) {
    if (A.ui.attack) return A.ui.attack.list.some((e) => e.uid === uid);
    if (A.ui.block) return A.ui.block.sel === uid || A.ui.block.pairs.some((p) => p[1] === uid);
    return false;
  }
  function isAttacking(uid) { const c = A.game.combat; return !!c && c.list.some((e) => e.uid === uid); }
  function attackTargets() {
    const s = A.game; const v = viewPlayer(); const o = 1 - v;
    const before = A.ui.attack ? A.ui.attack.list.filter((e) => e.ready) : [];
    const taunts = E.tauntsAfter(s, v, before);
    if (taunts.length) return taunts.map((uid) => ({ kind: 'unit', uid }));
    return [{ kind: 'hero', p: o }].concat(s.players[o].board.filter((u) => !E.isDormant(s, u)).map((u) => ({ kind: 'unit', uid: u.uid })));
  }

  // ---------- sheets ----------
  function sheetHTML() {
    const sh = A.sheet; if (!sh) return '';
    const s = A.game;
    let body = '';
    if (sh.kind === 'card') {
      body = `<div class="bigcard">${cardHTML(sh.cid, { cls: '', attrs: 'style="height:100%"' })}</div>${sh.note ? `<p class="muted">${esc(sh.note)}</p>` : ''}<div class="row"><button class="btn" data-act="close">Close</button></div>`;
    } else if (sh.kind === 'unit') {
      const u = E.findUnit(s, sh.uid); if (!u) { A.sheet = null; return ''; }
      const v = viewPlayer(); const c = CARD(u.cid);
      const canSwap = u.owner === v && E.canActNow(s, v, false) && !u.tapped && !E.isDormant(s, u);
      body = `<div class="bigcard">${cardHTML(u.cid, { attrs: 'style="height:100%"', atk: E.unitAtk(s, u), hpv: E.unitHp(s, u) })}</div>
        <p class="muted" style="text-align:center">${u.stance === 'off' ? 'Offense' : 'Defense'} stance${u.tapped ? ' · tapped' : ''}${E.isFrozen(s, u) ? ' · frozen' : ''}${u.silenced ? ' · silenced' : ''}</p>
        <div class="row">${canSwap ? `<button class="btn primary" data-act="swap" data-uid="${u.uid}">Swap to ${u.stance === 'off' ? 'Defense' : 'Offense'} (uses your action, taps it)</button>` : ''}<button class="btn" data-act="close">Close</button></div>`;
    } else if (sh.kind === 'hero') {
      const p = s.players[sh.p]; const h = D.HEROES[p.hero];
      const need = p.quest.stage < 3 ? h.needs[p.quest.stage] : 1; const pct = p.quest.stage >= 3 ? 100 : Math.round(100 * p.quest.progress / need);
      const eff = effectsList(s, sh.p).filter((x) => x.indexOf('Quest reward') !== 0);
      body = `<h3>${esc(p.name)} · ${esc(h.name)}</h3>
        <p><b>Hero power</b><br>${esc(powerText(s, sh.p))}</p>
        <div><b>Quest</b> <span class="muted">${esc(h.questText)}</span>
          <div style="margin:8px 0;height:10px;border-radius:6px;background:#ffffff14;overflow:hidden"><div style="width:${pct}%;height:100%;background:var(--brass)"></div></div>
          <span class="muted">${p.quest.stage >= 3 ? 'All stages complete.' : 'Stage ' + (p.quest.stage + 1) + ': ' + p.quest.progress + ' of ' + need}</span>
          <ol style="margin:8px 0 0;padding-left:20px">${h.stages.map((x, k) => `<li style="${p.quest.stage > k ? 'color:var(--brass)' : p.quest.stage === k ? '' : 'color:var(--muted)'}">${esc(x)}${p.quest.stage > k ? ' <b>(active)</b>' : p.quest.stage === k ? ' (next)' : ''}</li>`).join('')}</ol></div>
        <div><b>Ongoing effects</b>${eff.length ? `<ul style="margin:6px 0 0;padding-left:20px">${eff.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="muted" style="margin:4px 0 0">None right now.</p>'}</div>
        <div class="row"><button class="btn" data-act="close">Close</button></div>`;
    } else if (sh.kind === 'play') {
      const v = viewPlayer(); const p = s.players[v]; const c = p.hand.find((h) => h.uid === sh.uid);
      if (!c) { A.sheet = null; return ''; }
      const card = CARD(c.cid);
      const parts = [`<div class="bigcard">${cardHTML(c.cid, { attrs: 'style="height:100%"', hp: E.paysHealth(s, c), cost: E.cardCost(s, v, c) })}</div>`];
      if (card.type === 'minion') parts.push(`<div class="seg" role="group" aria-label="Stance"><button class="${sh.stance === 'def' ? 'on' : ''}" data-act="opt" data-k="stance" data-v="def">Enter in Defense</button><button class="${sh.stance === 'off' ? 'on' : ''}" data-act="opt" data-k="stance" data-v="off">Enter in Offense</button></div>`);
      if (card.modes) parts.push(`<div class="seg">${card.modes.map((m, k) => `<button class="${sh.mode === k ? 'on' : ''}" data-act="opt" data-k="mode" data-v="${k}">${esc(m)}</button>`).join('')}</div>`);
      const xr = E.xRange(s, v, card, c);
      if (xr) parts.push(`<label class="f">X = <b id="xval">${sh.x}</b><input type="range" min="${xr[0]}" max="${xr[1]}" value="${sh.x}" data-change="x"></label>`);
      if (card.discard) {
        const others = p.hand.filter((h) => h.uid !== c.uid);
        parts.push(`<p class="muted">Choose ${card.discard} card${card.discard > 1 ? 's' : ''} to discard${others.length < card.discard ? ' (you have fewer, so all are discarded)' : ''}:</p><div class="pickrow">${others.map((h) => cardHTML(h.cid, { tag: 'button', cls: sh.discard.indexOf(h.uid) >= 0 ? 'on' : '', attrs: `data-act="pickdisc" data-uid="${h.uid}"` })).join('')}</div>`);
      }
      parts.push(`<div class="row"><button class="btn primary" data-act="play-go">Play${card.type === 'instant' ? ' (free action)' : ''}</button><button class="btn" data-act="close">Cancel</button></div>`);
      body = parts.join('');
    } else if (sh.kind === 'scry') {
      const pd = s.pending; const v = viewPlayer();
      if (!pd || pd.type !== 'scry' || pd.player !== v) { A.sheet = null; return ''; }
      const step = sh.draw == null ? 'Choose the card to draw' : 'Choose the card to put on top (the rest goes to the bottom)';
      body = `<h3>Scry</h3><p class="muted">${step}</p><div class="pickrow">${pd.cards.map((c) => cardHTML(c.cid, { tag: 'button', cls: sh.draw === c.uid ? 'on' : '', attrs: `data-act="scrypick" data-uid="${c.uid}" ${sh.draw === c.uid ? 'disabled' : ''}` })).join('')}</div>`;
    } else if (sh.kind === 'powerx') {
      const v = viewPlayer(); const p = s.players[v];
      body = `<h3>Hero power</h3><p class="muted">${esc(powerText(s, v))}</p><label class="f">Corpses to spend: <b id="xval">${sh.x}</b><input type="range" min="0" max="${p.corpses}" value="${sh.x}" data-change="x"></label><div class="row"><button class="btn primary" data-act="powerx-go">Choose target</button><button class="btn" data-act="close">Cancel</button></div>`;
    } else if (sh.kind === 'mulligan') {
      const v = viewPlayer(); const p = s.players[v];
      if (!s.pending || s.pending.type !== 'mulligan' || E.whoActs(s) !== v) { A.sheet = null; return ''; }
      body = `<h3>${esc(p.name)}: your opening hand</h3><p class="muted">Keep these cards, or put all four on the bottom of your deck and draw four new ones. You can only do this once.</p><div class="pickrow">${p.hand.map((c) => cardHTML(c.cid)).join('')}</div><div class="row"><button class="btn primary" data-act="mull" data-v="0">Keep hand</button><button class="btn" data-act="mull" data-v="1">Draw 4 new cards</button></div>`;
    } else if (sh.kind === 'surrender') {
      const who = A.mode === 'local' ? esc(s.players[viewPlayer()].name) + ', surrender' : 'Surrender';
      body = `<h3>${who}?</h3><p class="muted">You lose this game right away.</p><div class="row"><button class="btn primary" data-act="surrender-go">Surrender</button><button class="btn" data-act="close">Keep playing</button></div>`;
    } else if (sh.kind === 'log') {
      body = `<h3>Game log</h3><div class="log">${A.game.log.slice().reverse().map((l) => `<div><span class="muted">R${l.r}</span> ${esc(l.m)}</div>`).join('')}</div><div class="row"><button class="btn" data-act="close">Close</button></div>`;
    } else if (sh.kind === 'info') {
      body = `<div class="bigcard">${cardHTML(sh.cid, { attrs: 'style="height:100%"' })}</div><div class="row"><button class="btn" data-act="close">Close</button></div>`;
    }
    const center = sh.kind === 'hero' || sh.kind === 'log' || sh.kind === 'surrender';
    return `<div class="ov ${center ? 'center' : ''}" data-act="ovclose"><div class="sheet" role="dialog" aria-modal="true" data-stop="1">${body}</div></div>`;
  }

  // ---------- acting ----------
  // ---------- animations ----------
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  A.fxQueue = []; A.fxUntil = 0;
  function fxLayer() { let l = document.getElementById('fx'); if (!l) { l = document.createElement('div'); l.id = 'fx'; document.body.appendChild(l); } return l; }
  function elUnit(uid) { return $app.querySelector('.unit[data-uid="' + uid + '"]'); }
  function elHero(p) { return $app.querySelector('button.hero[data-p="' + p + '"]'); }
  function elHand(uid) { return $app.querySelector('.hand [data-uid="' + uid + '"]'); }
  function rectOf(el) { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }
  function flipped() { return !!$app.querySelector('.game.flip'); }
  const DOMC = { Arcane: '#5b95ff', Nature: '#59c25f', Corruption: '#b07cf0', Neutral: '#d9c9a6' };
  function snapFx(s, a) {
    if (A.screen !== 'game' || RM) return null;
    const units = {}, heroes = [];
    for (const pl of [0, 1]) for (const u of s.players[pl].board) {
      const el = elUnit(u.uid);
      units[u.uid] = { owner: pl, hp: E.unitHp(s, u), atk: E.unitAtk(s, u), max: E.unitMaxHp(s, u), fr: E.isFrozen(s, u), rect: rectOf(el), html: el ? el.outerHTML : null };
    }
    for (const pl of [0, 1]) { const p = s.players[pl]; heroes.push({ life: p.life, fr: E.isFrozenHero(s, pl), rect: rectOf(elHero(pl)), hand: p.hand.map((c) => c.uid) }); }
    let card = null;
    if (a.t === 'play') { const c = s.players[a.p].hand.find((h) => h.uid === a.uid); if (c) card = c.cid; }
    return { units, heroes, card, combat: s.combat ? JSON.parse(JSON.stringify(s.combat)) : null, round: s.round };
  }
  function diffFx(b, s, a) {
    const fx = { a, card: b.card, units: [], deaths: [], born: [], heroes: [], drawn: [[], []], lunges: [], b };
    const now = {};
    for (const pl of [0, 1]) for (const u of s.players[pl].board) now[u.uid] = u;
    for (const k in b.units) {
      const o = b.units[k]; const u = now[k];
      if (!u) { fx.deaths.push(o); continue; }
      const hp = E.unitHp(s, u), atk = E.unitAtk(s, u), max = E.unitMaxHp(s, u);
      const ddmg = (max - hp) - (o.max - o.hp);
      fx.units.push({ uid: +k, ddmg, datk: atk - o.atk, dmax: max - o.max, frz: !o.fr && E.isFrozen(s, u) });
    }
    for (const k in now) if (!b.units[k]) fx.born.push(+k);
    for (const pl of [0, 1]) {
      const p = s.players[pl]; const o = b.heroes[pl];
      fx.heroes.push({ dlife: p.life - o.life, frz: !o.fr && E.isFrozenHero(s, pl) });
      fx.drawn[pl] = p.hand.map((c) => c.uid).filter((u) => o.hand.indexOf(u) < 0);
    }
    let list = null, blocks = [];
    if (a.t === 'attack' && !s.combat && !(s.pending && s.pending.type === 'block')) list = (a.attackers || []).map((e) => ({ uid: e.uid, target: e.target || { kind: 'hero', p: 1 - a.p } }));
    else if (a.t === 'blocks' && b.combat) { list = b.combat.list; blocks = a.blocks || []; }
    if (list) for (const e of list) {
      const au = now[e.uid]; if (au && E.isFrozen(s, au)) continue;
      const bl = blocks.find((x) => x[0] === e.uid);
      fx.lunges.push({ uid: e.uid, target: bl ? { kind: 'unit', uid: bl[1] } : e.target });
    }
    return fx;
  }
  function tgtRect(fx, t) {
    if (!t) return null;
    if (t.kind === 'hero') return rectOf(elHero(t.p)) || fx.b.heroes[t.p].rect;
    return rectOf(elUnit(t.uid)) || (fx.b.units[t.uid] && fx.b.units[t.uid].rect);
  }
  function mk(cls, html, r, delay, life) {
    const d = document.createElement('div'); d.className = cls; d.innerHTML = html || '';
    if (r) { d.style.left = r.x + 'px'; d.style.top = r.y + 'px'; if (r.w != null) { d.style.width = r.w + 'px'; d.style.height = r.h + 'px'; } }
    if (delay) d.style.animationDelay = delay + 'ms';
    fxLayer().appendChild(d);
    setTimeout(() => d.remove(), (delay || 0) + (life || 1400));
    return d;
  }
  function floatAt(r, text, kind, delay, i) {
    if (!r) return;
    const dn = r.y + r.h / 2 < 110;
    mk('fxfloat ' + kind + (dn ? ' dn' : ''), esc(text), { x: r.x + r.w / 2 + (dn ? 0 : 0), y: dn ? r.y + r.h + 14 + 24 * (i || 0) : r.y + r.h * (0.42 + 0.18 * (i || 0)) }, delay, 1500);
  }
  function shake(el, delay, hard) {
    if (!el || !el.animate) return;
    const m = hard ? 7 : 4;
    el.animate([{ translate: '0 0' }, { translate: -m + 'px 0' }, { translate: m + 'px 0' }, { translate: -m / 2 + 'px 0' }, { translate: '0 0' }], { duration: 320, delay, easing: 'ease-out' });
    el.animate([{ filter: 'none' }, { filter: 'brightness(1.6) sepia(1) hue-rotate(-40deg) saturate(4)' }, { filter: 'none' }], { duration: 380, delay });
  }
  function glow(el, color, delay, dur) {
    if (!el || !el.animate) return;
    el.animate([{ boxShadow: '0 0 0 0 ' + color }, { boxShadow: '0 0 22px 6px ' + color }, { boxShadow: '0 0 0 0 ' + color }], { duration: dur || 700, delay });
  }
  function bolt(from, to, color, delay, dur) {
    if (!from || !to) return;
    const fx0 = from.x + from.w / 2, fy0 = from.y + from.h / 2, tx = to.x + to.w / 2, ty = to.y + to.h / 2;
    const d = mk('fxorb', '', { x: fx0, y: fy0 }, 0, delay + dur + 100);
    d.style.setProperty('--c', color);
    d.style.opacity = '0';
    d.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.15 },
      { transform: `translate(calc(-50% + ${tx - fx0}px),calc(-50% + ${ty - fy0}px)) scale(1.1)`, opacity: 1 }], { duration: dur, delay, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' });
    const burst = mk('fxburst', '', { x: tx, y: ty }, delay + dur, 700);
    burst.style.setProperty('--c', color);
  }
  function runFx(fx, base) {
    const a = fx.a; const s = A.game; const v = viewPlayer();
    const flip = flipped();
    const mine = A.mode !== 'local' && a.p === v;
    let T = base; let dur = 0;
    const center = { x: innerWidth / 2 - 60, y: innerHeight / 2 - 90, w: 120, h: 180 };
    // card played
    if (fx.card) {
      const c = CARD(fx.card);
      const hold = mine ? 650 : 1250;
      fxLayer().querySelectorAll('.fxcard').forEach((x) => x.remove());
      const d = mk('fxcard' + (mine ? ' quick' : ''), `<div class="fxcap">${mine ? 'You play' : esc(s.players[a.p].name) + ' plays'}</div>` + cardHTML(fx.card, {}), null, base, hold + 300);
      d.style.animationDuration = hold + 'ms';
      const col = DOMC[c.domain] || DOMC.Neutral;
      if (a.target && (c.type !== 'minion' || c.text)) { bolt(center, tgtRect(fx, a.target), col, base + (mine ? 250 : 550), 320); T = base + (mine ? 570 : 870); }
      else if (c.type !== 'minion') T = base + (mine ? 300 : 600);
      dur = Math.max(dur, hold);
      if (c.type !== 'minion' && !a.target) for (const u of fx.units) if (u.ddmg > 0) { const el = elUnit(u.uid); glow(el, col, T - 80, 500); }
    }
    if (a.t === 'power') {
      const p = s.players[a.p]; const h = D.HEROES[p.hero];
      mk('fxbanner', `<b>${esc(h.name)}</b><span>Hero power</span>`, null, base, 1100);
      const hr = rectOf(elHero(a.p));
      glow(elHero(a.p), '#e0b45c', base, 700);
      if (a.target) { bolt(hr, tgtRect(fx, a.target), DOMC[p.domain] || '#e0b45c', base + 200, 320); T = base + 520; } else T = base + 250;
      dur = Math.max(dur, 900);
    }
    // attacks
    fx.lunges.forEach((l, k) => {
      const el = elUnit(l.uid); const from = rectOf(el) || (fx.b.units[l.uid] && fx.b.units[l.uid].rect); const to = tgtRect(fx, l.target);
      if (!from || !to) return;
      let dx = (to.x + to.w / 2) - (from.x + from.w / 2), dy = (to.y + to.h / 2) - (from.y + from.h / 2);
      dx *= 0.7; dy *= 0.7; if (flip) { dx = -dx; dy = -dy; }
      const dl = base + k * 160;
      if (el && el.animate) el.animate([{ translate: '0 0', zIndex: 5 }, { translate: `${dx * -0.08}px ${dy * -0.08}px`, offset: 0.25 }, { translate: `${dx}px ${dy}px`, offset: 0.55 }, { translate: '0 0' }], { duration: 480, delay: dl, easing: 'ease-in-out' });
      else if (fx.b.units[l.uid] && fx.b.units[l.uid].html) {
        const g = mk('fxghost', fx.b.units[l.uid].html, from, 0, dl + 500);
        g.animate([{ translate: '0 0' }, { translate: `${flip ? -dx : dx}px ${flip ? -dy : dy}px`, offset: 0.55 }, { translate: '0 0', opacity: 0 }], { duration: 480, delay: dl, fill: 'forwards' });
      }
    });
    if (fx.lunges.length) { T = Math.max(T, base + 260 + (fx.lunges.length - 1) * 160); dur = Math.max(dur, 500 + fx.lunges.length * 160); }
    // unit changes
    for (const u of fx.units) {
      const el = elUnit(u.uid); const r = rectOf(el); let n = 0;
      if (u.ddmg > 0) { floatAt(r, '−' + u.ddmg, 'dmg', T, n++); shake(el, T, u.ddmg >= 4); }
      if (u.ddmg < 0) { floatAt(r, '+' + (-u.ddmg), 'heal', T, n++); glow(el, '#59c25f', T, 600); }
      if (u.datk || u.dmax) { const sg = (x) => (x >= 0 ? '+' : '−') + Math.abs(x); floatAt(r, sg(u.datk) + '/' + sg(u.dmax), u.datk + u.dmax >= 0 ? 'buff' : 'debuff', T, n++); glow(el, u.datk + u.dmax >= 0 ? '#e0b45c' : '#b07cf0', T, 600); }
      if (u.frz) { floatAt(r, 'Frozen', 'ice', T, n++); glow(el, '#7fc9f0', T, 800); }
    }
    for (const o of fx.deaths) {
      if (!o.rect || !o.html) continue;
      const g = mk('fxghost die' + (flip ? ' rot' : ''), o.html, o.rect, T + 120, 900);
      g.style.animationDelay = (T + 120) + 'ms';
    }
    for (const uid of fx.born) { const el = elUnit(uid); if (el && el.animate) el.animate([{ scale: '.3', opacity: 0 }, { scale: '1.08', opacity: 1, offset: 0.7 }, { scale: '1' }], { duration: 380, delay: fx.card ? base + (mine ? 200 : 450) : T, easing: 'ease-out', fill: 'backwards' }); }
    fx.heroes.forEach((h, pl) => {
      const el = elHero(pl); const r = rectOf(el);
      if (h.dlife < 0) { floatAt(r, '−' + (-h.dlife), 'dmg big', T); shake(el, T, -h.dlife >= 4); }
      if (h.dlife > 0) { floatAt(r, '+' + h.dlife, 'heal big', T); glow(el, '#59c25f', T, 700); }
      if (h.frz) { floatAt(r, 'Frozen', 'ice', T, 1); glow(el, '#7fc9f0', T, 800); }
    });
    const vis = A.mode === 'online' ? A.me : v;
    fx.drawn[vis].forEach((uid, k) => { const el = elHand(uid); if (el && el.animate) el.animate([{ translate: '0 60px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 350, delay: T + k * 90, easing: 'ease-out', fill: 'backwards' }); });
    return Math.max(dur, T - base + 450);
  }
  function flushFx() {
    if (!A.fxQueue.length || A.screen !== 'game') { A.fxQueue = []; return; }
    const q = A.fxQueue.splice(0);
    let base = 0;
    for (const fx of q) { try { base += runFx(fx, base) * (q.length > 1 ? 0.6 : 1); } catch (e) { console.warn('fx', e); } }
    A.fxUntil = performance.now() + base;
  }

  function applyTracked(a) {
    const s = A.game; const n0 = s.logN || 0;
    let snap = null; try { snap = snapFx(s, a); } catch (e) { snap = null; }
    const err = E.apply(s, a);
    if (!err && snap) { try { A.fxQueue.push(diffFx(snap, s, a)); } catch (e) { console.warn('fx', e); } }
    if (!err) {
      const k = (s.logN || 0) - n0;
      const lines = k > 0 ? s.log.slice(-k).map((l) => l.m).filter((m) => !/^— Round/.test(m)) : [];
      if (lines.length) A.lastMsg = { by: a.p, text: lines.slice(0, 3).join(' ') + (lines.length > 3 ? ' …' : '') };
    }
    return err;
  }
  function act(a) {
    const s = A.game;
    const seq = s.seq;
    const err = applyTracked(a);
    if (err) { toast(err); return false; }
    if (A.mode === 'online' && A.net) { A.net.log[seq] = a; netEmit('act', { seq, a }); }
    A.ui = {};
    postAction();
    return true;
  }

  function postAction() {
    const s = A.game;
    if (s.pending && s.pending.type === 'scry' && s.pending.player === viewPlayer() && (A.mode !== 'bot' || s.pending.player === 0)) A.sheet = { kind: 'scry', draw: null };
    else if (A.sheet && A.sheet.kind !== 'log') A.sheet = null;
    if (s.pending && s.pending.type === 'block') A.ui.block = { pairs: [], sel: null };
    if (A.mode === 'local' && !s.over) {
      const w = E.whoActs(s);
      if (A.opts.cover && w !== A.lastView) A.cover = w;
      A.lastView = w;
    }
    render();
  }

  function afterRender() {
    if (A.fxQueue.length) flushFx();
    if (A.screen === 'game' && A.mode === 'bot' && A.game && !A.game.over && E.whoActs(A.game) === 1 && !A.botTimer) {
      A.botTimer = setTimeout(() => {
        A.botTimer = null;
        if (A.screen !== 'game' || A.mode !== 'bot' || A.game.over || E.whoActs(A.game) !== 1) return;
        const a = B.choose(A.game, 1);
        const err = applyTracked(a);
        if (err) E.apply(A.game, A.game.pending && A.game.pending.type === 'block' ? { t: 'blocks', p: 1, blocks: [] } : { t: 'pass', p: 1 });
        A.ui = {}; postAction();
      }, Math.max(650, A.fxUntil - performance.now() + 300));
    }
  }

  function startPlay(uid) {
    const s = A.game; const v = viewPlayer(); const c = s.players[v].hand.find((h) => h.uid === uid);
    const card = CARD(c.cid);
    const xr = E.xRange(s, v, card, c);
    A.sheet = { kind: 'play', uid, stance: 'def', mode: 0, x: xr ? xr[1] : 0, discard: [] };
    render();
  }
  function confirmPlay() {
    const s = A.game; const v = viewPlayer(); const sh = A.sheet;
    const c = s.players[v].hand.find((h) => h.uid === sh.uid); const card = CARD(c.cid);
    const base = { t: 'play', p: v, uid: sh.uid, stance: sh.stance, mode: sh.mode, x: sh.x, discard: sh.discard };
    A.sheet = null;
    if (card.target) {
      const list = E.targetsFor(s, v, card.target);
      if (!list.length && card.optionalTarget) { act(base); return; }
      A.ui = { target: { list, optional: !!card.optionalTarget, label: card.name, then: (t) => act(Object.assign({}, base, { target: t || undefined })) } };
      render(); return;
    }
    act(base);
  }

  function usePowerUI(x) {
    const s = A.game; const v = viewPlayer(); const spec = E.powerSpec(s, v);
    if (s.players[v].hero === 'warlock' && x == null && s.players[v].corpses > 0) { A.sheet = { kind: 'powerx', x: s.players[v].corpses }; render(); return; }
    if (!spec) { act({ t: 'power', p: v }); return; }
    A.ui = { target: { list: E.targetsFor(s, v, spec), label: 'hero power', then: (t) => act({ t: 'power', p: v, target: t, x: x | 0 }) } };
    render();
  }

  function onUnit(uid) {
    const s = A.game; const v = viewPlayer(); const u = E.findUnit(s, uid); if (!u) return;
    const ui = A.ui;
    if (ui.target) { const t = { kind: 'unit', uid }; if (ui.target.list.some((x) => E.sameTgt(x, t))) ui.target.then(t); return; }
    if (ui.attack) {
      const at = ui.attack;
      if (u.owner === v) {
        const k = at.list.findIndex((e) => e.uid === uid);
        if (k >= 0) { at.list.splice(k, 1); if (at.waiting === uid) at.waiting = null; render(); return; }
        if (!E.canAttackWith(s, u)) { toast('That unit cannot attack'); return; }
        if (u.stance === 'off') { at.list.push({ uid, ready: false }); at.waiting = uid; }
        else at.list.push({ uid, ready: true });
        render(); return;
      }
      if (at.waiting) {
        const t = { kind: 'unit', uid };
        if (!attackTargets().some((x) => E.sameTgt(x, t))) { toast('Not a valid target (taunt units first)'); return; }
        const e = at.list.find((x) => x.uid === at.waiting); e.target = t; e.ready = true; at.waiting = null; render(); return;
      }
    }
    if (s.pending && s.pending.type === 'block' && s.pending.player === v && ui.block) {
      const bl = ui.block;
      if (u.owner === v) {
        const k = bl.pairs.findIndex((p) => p[1] === uid);
        if (k >= 0) { bl.pairs.splice(k, 1); render(); return; }
        if (!E.eligibleBlockers(s, v).some((x) => x.uid === uid)) { toast('That unit cannot block'); return; }
        bl.sel = uid; render(); return;
      }
      if (bl.sel && s.combat && s.combat.list.some((e) => e.uid === uid)) {
        if (u.stance !== 'def') { toast('Only Defense-stance attackers can be blocked'); return; }
        bl.pairs = bl.pairs.filter((p) => p[0] !== uid); bl.pairs.push([uid, bl.sel]); bl.sel = null; render(); return;
      }
    }
    A.sheet = { kind: 'unit', uid }; render();
  }

  function onHero(p) {
    const ui = A.ui; const t = { kind: 'hero', p };
    if (ui.target) { if (ui.target.list.some((x) => E.sameTgt(x, t))) ui.target.then(t); return; }
    if (ui.attack && ui.attack.waiting) {
      if (!attackTargets().some((x) => E.sameTgt(x, t))) { toast('A taunt unit must be attacked first'); return; }
      const e = ui.attack.list.find((x) => x.uid === ui.attack.waiting); e.target = t; e.ready = true; ui.attack.waiting = null; render(); return;
    }
    A.sheet = { kind: 'hero', p }; render();
  }

  function onHand(uid) {
    const s = A.game; const v = viewPlayer(); const c = s.players[v].hand.find((h) => h.uid === uid); if (!c) return;
    if (A.mode === 'online' && v !== A.me) return;
    if (A.ui.target || A.ui.attack) return;
    if (E.canPlayCard(s, v, c)) startPlay(uid);
    else { A.sheet = { kind: 'card', cid: c.cid, note: E.whoActs(s) === v ? 'You cannot play this right now.' : 'Wait for your action.' }; render(); }
  }

  // ---------- collection & builder ----------
  function collectionHTML() {
    const doms = ['All', 'Arcane', 'Nature', 'Corruption', 'Neutral'];
    const cards = D.CARDS.filter((c) => A.filter === 'All' || c.domain === A.filter).slice().sort((a, b) => a.domain.localeCompare(b.domain) || a.cost - b.cost || a.name.localeCompare(b.name));
    const decks = allDecks();
    const body = A.tab === 'cards'
      ? `<div class="row" role="group" aria-label="Domain">${doms.map((d) => `<button class="btn sm ${A.filter === d ? 'primary' : ''}" data-act="filter" data-v="${d}">${d}</button>`).join('')}</div><div class="grid" style="margin-top:14px">${cards.map((c) => cardHTML(c.id, { tag: 'button', attrs: `data-act="info" data-cid="${c.id}"` })).join('')}</div>`
      : `<div class="row" style="margin-bottom:12px"><button class="btn primary" data-act="newdeck">New deck</button></div><div class="decklist">${decks.map((d) => {
        const errs = deckErrors(d);
        return `<div class="deckrow"><span class="dn">${esc(d.name)}</span><span class="muted">${esc(D.HEROES[d.hero].name)} · ${d.cards.length} cards${errs.length ? ' · <span style="color:var(--red)">incomplete</span>' : ''}${d.starter ? ' · starter' : ''}</span>${d.starter ? `<button class="btn sm" data-act="copydeck" data-id="${esc(d.id)}">Copy &amp; edit</button>` : `<button class="btn sm" data-act="editdeck" data-id="${esc(d.id)}">Edit</button><button class="btn sm danger" data-act="deldeck" data-id="${esc(d.id)}">Delete</button>`}</div>`;
      }).join('')}</div>`;
    return `<div class="scroll"><div class="page"><div class="row" style="justify-content:space-between"><h2>Collection</h2><button class="btn sm" data-act="go-menu">Back</button></div>
      <div class="tabs"><button class="btn sm ${A.tab === 'cards' ? 'primary' : ''}" data-act="tab" data-v="cards">Cards (${D.CARDS.length})</button><button class="btn sm ${A.tab === 'decks' ? 'primary' : ''}" data-act="tab" data-v="decks">Decks (${decks.length})</button></div>${body}</div></div>`;
  }

  function builderHTML() {
    const d = A.editing; const h = D.HEROES[d.hero];
    const pool = D.CARDS.filter((c) => c.domain === h.domain || c.domain === 'Neutral').sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name));
    const cnt = {}; for (const c of d.cards) cnt[c] = (cnt[c] || 0) + 1;
    const errs = deckErrors(d);
    const list = Object.keys(cnt).sort((a, b) => CARD(a).cost - CARD(b).cost).map((cid) => `<div class="li"><span class="c">${esc(CARD(cid).costLabel || CARD(cid).cost)}</span><span class="n">${esc(CARD(cid).name)} × ${cnt[cid]}</span><button class="btn sm" data-act="rmcard" data-cid="${cid}" aria-label="Remove one">−</button><button class="btn sm" data-act="addcard" data-cid="${cid}" aria-label="Add one" ${cnt[cid] >= 2 || d.cards.length >= 20 ? 'disabled' : ''}>+</button></div>`).join('');
    return `<div class="scroll"><div class="page"><div class="row" style="justify-content:space-between"><h2>Deck builder</h2><button class="btn sm" data-act="go-collection-decks">Back</button></div>
      <div class="row" style="margin:14px 0"><label class="f">Deck name<input type="text" maxlength="30" value="${esc(d.name)}" data-change="dname"></label><label class="f">Hero<select data-change="dhero">${Object.values(D.HEROES).map((x) => `<option value="${x.id}" ${x.id === d.hero ? 'selected' : ''}>${esc(x.name)} (${x.domain})</option>`).join('')}</select></label></div>
      <div class="builder"><div><p class="muted">Tap a card to add it (max 2 copies). ${esc(h.domain)} and neutral cards only.</p><div class="grid">${pool.map((c) => cardHTML(c.id, { tag: 'button', attrs: `data-act="addcard" data-cid="${c.id}"`, badge: cnt[c.id] ? '×' + cnt[c.id] : '' })).join('')}</div></div>
      <div class="panel" style="align-self:start;position:sticky;top:0"><h3>${d.cards.length}/20 cards</h3>${errs.length ? `<p style="color:var(--red)">${errs.map(esc).join('<br>')}</p>` : '<p style="color:#7cf09a">Deck is legal.</p>'}<div class="dl">${list || '<span class="muted">Empty</span>'}</div><div class="row"><button class="btn primary" data-act="savedeck">Save</button></div></div></div></div></div>`;
  }
  function saveDeck() {
    const d = A.editing; const list = customDecks(); const k = list.findIndex((x) => x.id === d.id);
    const clean = { id: d.id, name: (d.name || 'My deck').slice(0, 30), hero: d.hero, cards: d.cards.slice() };
    if (k >= 0) list[k] = clean; else list.push(clean);
    store.set('hcg.decks', list); toast('Deck saved');
  }

  // ---------- online ----------
  async function getRoom() {
    if (A.room !== undefined) return A.room;
    try { A.room = (window.claude && window.claude.use) ? await window.claude.use('room') : null; } catch (e) { A.room = null; }
    return A.room;
  }
  function onlineHTML() {
    const L = A.lobby;
    const head = `<div class="row" style="justify-content:space-between"><h2>Online lobby</h2><button class="btn sm" data-act="leave">Back</button></div>`;
    if (A.room === undefined) return `<div class="scroll"><div class="page">${head}<p class="muted">Connecting…</p></div></div>`;
    if (!A.room) return `<div class="scroll"><div class="page">${head}<p>Online play isn't available in this view. It works when the page is opened on claude.ai by signed-in people who have edit or contributor access to it. Bot and same-device modes work everywhere.</p></div></div>`;
    if (!L) return `<div class="scroll"><div class="page">${head}<div class="setup" style="margin-top:16px"><div class="panel"><h3>Host a game</h3><p class="muted">Get a code to share with your opponent. You choose both decks.</p><button class="btn primary" data-act="host">Create lobby</button></div>
      <div class="panel"><h3>Join a game</h3><label class="f">Lobby code<input type="text" id="code" maxlength="5" autocomplete="off" style="text-transform:uppercase;letter-spacing:.2em"></label><button class="btn primary" data-act="join">Join</button></div></div></div></div>`;
    if (L.role === 'host') return `<div class="scroll"><div class="page">${head}<div class="panel" style="margin-top:16px;text-align:center"><span class="muted">Lobby code</span><div class="lobbycode">${esc(L.code)}</div><p>${L.peer ? '<b style="color:#7cf09a">Opponent connected.</b>' : 'Waiting for your opponent to join with this code…'}</p></div>
      <div class="setup" style="margin-top:12px"><div class="panel"><label class="f">Your deck${deckSelect('d0', A.setup.d0)}</label></div><div class="panel"><label class="f">Opponent's deck${deckSelect('d1', A.setup.d1)}</label></div><div class="panel"><label class="f">Who goes first<select data-change="first"><option value="random">Random</option><option value="0" ${A.setup.first === '0' ? 'selected' : ''}>You</option><option value="1" ${A.setup.first === '1' ? 'selected' : ''}>Opponent</option></select></label></div></div>
      <div class="row" style="margin-top:14px"><button class="btn primary" data-act="host-start" ${L.peer ? '' : 'disabled'}>Start game</button></div></div></div>`;
    return `<div class="scroll"><div class="page">${head}<div class="panel" style="margin-top:16px;text-align:center"><span class="muted">Lobby</span><div class="lobbycode">${esc(L.code)}</div><p>${L.found ? 'Connected. The host is choosing decks…' : 'Looking for the host…'}</p></div></div></div>`;
  }
  function randCode() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let k = 0; k < 5; k++) s += a[(Math.random() * a.length) | 0]; return s; }
  function netEmit(topic, data) { if (A.lobby && A.lobby.nr) A.lobby.nr.emit(topic, data).catch(() => {}); }

  async function hostLobby() {
    const room = await getRoom(); if (!room) return;
    const code = randCode();
    try {
      const nr = await room.join('hcg-' + code.toLowerCase());
      A.lobby = { role: 'host', code, nr, peer: null };
      nr.on('hello', (m) => { if (m.sameTab || m.isMe && m.sameTab) return; if (!A.lobby || A.lobby.role !== 'host') return; if (!A.lobby.peer) { A.lobby.peer = m.peer; render(); } if (A.net && A.net.setup && m.peer === A.net.peer) netEmit('setup', A.net.setup); else if (A.net && A.net.setup) {} });
      wireGame(nr);
      render();
    } catch (e) { toast('Could not open a lobby'); }
  }
  async function joinLobby(code) {
    const room = await getRoom(); if (!room) return;
    code = (code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(code)) { toast('Enter the 5-character code'); return; }
    try {
      const nr = await room.join('hcg-' + code.toLowerCase());
      A.lobby = { role: 'guest', code, nr, found: false };
      nr.on('setup', (m) => {
        if (m.sameTab || !A.lobby || A.lobby.role !== 'guest' || A.net) return;
        const st = validSetup(m.data); if (!st) return;
        A.net = { peer: m.peer, log: [], setup: st };
        startOnline(1, st);
      });
      nr.onPeers((ch) => { if (A.lobby && A.lobby.role === 'guest' && ch.peers.some((p) => !p.isMe)) { A.lobby.found = true; render(); } });
      wireGame(nr);
      const hello = () => { if (A.lobby && A.lobby.role === 'guest' && !A.net) { netEmit('hello', { v: 1 }); setTimeout(hello, 2000); } };
      hello();
      render();
    } catch (e) { toast('Could not join that lobby'); }
  }
  function validSetup(d) {
    if (!d || !Array.isArray(d.decks) || d.decks.length !== 2) return null;
    for (const dk of d.decks) {
      if (!dk || !D.HEROES[dk.hero] || !Array.isArray(dk.cards) || dk.cards.length !== 20 || dk.cards.some((c) => !CARD(c) || CARD(c).token)) return null;
    }
    return { seed: d.seed | 0, first: d.first ? 1 : 0, decks: d.decks.map((x) => ({ name: String(x.name || '').slice(0, 30), hero: x.hero, cards: x.cards.slice() })), names: ['Host', 'Guest'] };
  }
  function hostStart() {
    const L = A.lobby; if (!L || !L.peer) return;
    const first = A.setup.first === 'random' ? (Math.random() < 0.5 ? 0 : 1) : +A.setup.first;
    const setup = { seed: (Math.random() * 2 ** 31) | 0, first, decks: [deckForGame(A.setup.d0), deckForGame(A.setup.d1)], names: ['Host', 'Guest'] };
    A.net = { peer: L.peer, log: [], setup };
    netEmit('setup', setup);
    startOnline(0, setup);
  }
  function startOnline(me, st) {
    A.mode = 'online'; A.me = me;
    A.game = E.newGame({ seed: st.seed, decks: st.decks, first: st.first, names: me === 0 ? ['You', 'Opponent'] : ['Opponent', 'You'] });
    A.ui = {}; A.sheet = null; A.screen = 'game'; A.lastMsg = null;
    clearInterval(A.pingTimer);
    A.pingTimer = setInterval(() => { if (A.mode === 'online' && A.game) netEmit('ping', { seq: A.game.seq }); }, 3000);
    render();
  }
  function drain() {
    const s = A.game; const N = A.net; let moved = false;
    while (N.log[s.seq]) {
      const a = N.log[s.seq];
      const err = applyTracked(a);
      if (err) { toast('Sync problem: ' + err); break; }
      moved = true;
    }
    if (moved) { A.ui = {}; postAction(); }
  }
  function wireGame(nr) {
    nr.on('act', (m) => {
      if (m.sameTab || !A.net || m.peer !== A.net.peer || !A.game) return;
      const d = m.data || {}; const a = d.a;
      if (!a || typeof d.seq !== 'number' || a.p !== 1 - A.me) return;
      A.net.log[d.seq] = a;
      if (d.seq > A.game.seq && !A.net.log[A.game.seq]) netEmit('need', { from: A.game.seq });
      drain();
    });
    nr.on('need', (m) => {
      if (m.sameTab || !A.net || m.peer !== A.net.peer) return;
      const from = (m.data && m.data.from) | 0;
      for (let k = from; k < from + 30 && A.net.log[k]; k++) netEmit('act', { seq: k, a: A.net.log[k] });
    });
    nr.on('ping', (m) => {
      if (m.sameTab || !A.net || m.peer !== A.net.peer || !A.game) return;
      const theirs = (m.data && m.data.seq) | 0;
      A.net.lastPing = Date.now(); A.net.lost = false;
      if (theirs < A.game.seq) for (let k = theirs; k < A.game.seq && k < theirs + 30; k++) if (A.net.log[k]) netEmit('act', { seq: k, a: A.net.log[k] });
      if (theirs > A.game.seq) netEmit('need', { from: A.game.seq });
    });
    nr.onPeers((ch) => {
      if (A.net && ch.left.some((p) => p.peer === A.net.peer)) { A.net.lost = true; if (A.screen === 'game') render(); }
      if (A.lobby && A.lobby.role === 'host' && A.lobby.peer && ch.left.some((p) => p.peer === A.lobby.peer) && !A.net) { A.lobby.peer = null; render(); }
    });
  }
  function leaveOnline() {
    clearInterval(A.pingTimer);
    if (A.lobby && A.lobby.nr) A.lobby.nr.leave().catch(() => {});
    A.lobby = null; A.net = null;
  }

  // ---------- events ----------
  $app.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]'); if (!el) return;
    const act0 = el.dataset.act;
    if (act0 === 'ovclose') { if (ev.target === el && A.sheet && A.sheet.kind !== 'scry' && A.sheet.kind !== 'mulligan') { A.sheet = null; render(); } return; }
    const s = A.game; const v = s ? viewPlayer() : 0;
    switch (act0) {
      case 'go-menu': A.screen = 'menu'; render(); break;
      case 'go-setup': A.mode = el.dataset.mode; A.screen = 'setup'; render(); break;
      case 'go-rules': A.screen = 'rules'; render(); break;
      case 'go-collection': A.screen = 'collection'; render(); break;
      case 'go-collection-decks': A.screen = 'collection'; A.tab = 'decks'; render(); break;
      case 'go-online': A.screen = 'online'; render(); getRoom().then(render); break;
      case 'start': startLocalGame(); break;
      case 'rematch': startLocalGame(); break;
      case 'leave': leaveOnline(); A.game = null; A.screen = 'menu'; A.ui = {}; A.sheet = null; render(); break;
      case 'host': hostLobby(); break;
      case 'join': joinLobby((document.getElementById('code') || {}).value); break;
      case 'host-start': hostStart(); break;
      case 'uncover': A.cover = null; render(); break;
      case 'close': A.sheet = null; render(); break;
      case 'mull': A.sheet = null; act({ t: 'mulligan', p: v, redraw: el.dataset.v === '1' }); break;
      case 'log': A.sheet = { kind: 'log' }; render(); break;
      case 'surrender': A.sheet = { kind: 'surrender' }; render(); break;
      case 'surrender-go': { const g = A.game; if (!g || g.over) { A.sheet = null; render(); break; } A.sheet = null; act({ t: 'surrender', p: A.mode === 'local' ? viewPlayer() : A.me }); break; }
      case 'unit': onUnit(+el.dataset.uid); break;
      case 'hero': onHero(+el.dataset.p); break;
      case 'hand': onHand(+el.dataset.uid); break;
      case 'opt': A.sheet[el.dataset.k] = el.dataset.k === 'mode' ? +el.dataset.v : el.dataset.v; render(); break;
      case 'pickdisc': { const u = +el.dataset.uid; const d = A.sheet.discard; const k = d.indexOf(u); if (k >= 0) d.splice(k, 1); else { const n = CARD(s.players[v].hand.find((h) => h.uid === A.sheet.uid).cid).discard; d.push(u); while (d.length > n) d.shift(); } render(); break; }
      case 'play-go': confirmPlay(); break;
      case 'swap': A.sheet = null; act({ t: 'stance', p: v, uid: +el.dataset.uid }); break;
      case 'power': usePowerUI(); break;
      case 'powerx-go': { const x = A.sheet.x; A.sheet = null; usePowerUI(x); break; }
      case 'pass': act({ t: 'pass', p: v }); break;
      case 'attack': A.ui = { attack: { list: [], waiting: null } }; render(); break;
      case 'attack-go': act({ t: 'attack', p: v, attackers: A.ui.attack.list.map((e) => ({ uid: e.uid, target: e.target })) }); break;
      case 'block-go': act({ t: 'blocks', p: v, blocks: (A.ui.block && A.ui.block.pairs) || [] }); break;
      case 'cancel': A.ui = s && s.pending && s.pending.type === 'block' ? { block: { pairs: [], sel: null } } : {}; render(); break;
      case 'tgt-none': { const th = A.ui.target.then; th(null); break; }
      case 'scrypick': {
        const sh = A.sheet; const u = +el.dataset.uid;
        if (sh.draw == null) { sh.draw = u; if (s.pending.cards.length <= 1) act({ t: 'scry', p: v, draw: u }); else render(); }
        else act({ t: 'scry', p: v, draw: sh.draw, top: u });
        break;
      }
      case 'info': A.sheet = { kind: 'info', cid: el.dataset.cid }; render(); break;
      case 'filter': A.filter = el.dataset.v; render(); break;
      case 'tab': A.tab = el.dataset.v; render(); break;
      case 'newdeck': A.editing = { id: 'c' + Date.now().toString(36), name: 'New deck', hero: 'death_knight', cards: [] }; A.screen = 'builder'; render(); break;
      case 'copydeck': { const d = deckById(el.dataset.id); A.editing = { id: 'c' + Date.now().toString(36), name: d.name + ' (copy)', hero: d.hero, cards: d.cards.slice() }; A.screen = 'builder'; render(); break; }
      case 'editdeck': { const d = deckById(el.dataset.id); A.editing = JSON.parse(JSON.stringify(d)); A.screen = 'builder'; render(); break; }
      case 'deldeck': store.set('hcg.decks', customDecks().filter((d) => d.id !== el.dataset.id)); render(); break;
      case 'addcard': { const d = A.editing; const cid = el.dataset.cid; const n = d.cards.filter((c) => c === cid).length; if (n >= 2) { toast('Max 2 copies'); break; } if (d.cards.length >= 20) { toast('Deck is full'); break; } d.cards.push(cid); render(); break; }
      case 'rmcard': { const d = A.editing; const k = d.cards.indexOf(el.dataset.cid); if (k >= 0) d.cards.splice(k, 1); render(); break; }
      case 'savedeck': saveDeck(); break;
    }
  });
  $app.addEventListener('change', (ev) => {
    const el = ev.target; const k = el.dataset && el.dataset.change; if (!k) return;
    if (k === 'd0' || k === 'd1' || k === 'first') { A.setup[k] = el.value; return; }
    if (k === 'flip' || k === 'cover') { A.opts[k] = el.checked; store.set('hcg.opts', A.opts); return; }
    if (k === 'dname') { A.editing.name = el.value; return; }
    if (k === 'dhero') { const h = D.HEROES[el.value]; A.editing.hero = el.value; A.editing.cards = A.editing.cards.filter((c) => CARD(c).domain === h.domain || CARD(c).domain === 'Neutral'); render(); return; }
  });
  $app.addEventListener('input', (ev) => {
    const el = ev.target; if (el.dataset && el.dataset.change === 'x' && A.sheet) { A.sheet.x = +el.value; const o = document.getElementById('xval'); if (o) o.textContent = el.value; }
  });

  render();
  getRoom().then(() => { if (A.screen === 'menu' || A.screen === 'online') render(); });
})();
