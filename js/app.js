// Brilhinhos — as telas: Mapa, Forja do Trovão, Fazendinha, Equipe, Códice e Pedidos.
import * as G from './game.js';
import { ITEMS, CROPS, RES_INFO, RES_EL_NAME, WARDROBE, WARDROBE_COLORS, RARITIES, RARITY_ORDER, ELEMENTS, ELEMENT_ORDER, FAMILIES, SPECIES, REGIONS, ACHIEVEMENTS, EVOLVE_AT, EVOLVE_COST, GROW_ITEM, EL_ITEMS, GUIDE_SPECIES, SKILLS, skillsOf, yieldOf, BUILDINGS, CRAFTS, SKILL_COUNT, FORGE_MIN, CODEX_TOTAL, THEME_ITEM, isSeasonal, COOKS, codexNo } from './data.js';
import { initStage, setScene, nestScene, showcaseScene, thumb, rayAt, toScreen, kidShowcaseScene, kidThumb, battleScene } from './stage3d.js';
import * as B from './battle.js';
import { farmScene } from './farm3d.js';
import { ALL_ZONES, zoneResources, pondsOf, resVariant } from './world.js';
import { THEMES } from './season.js';
import { SKIN, HAIR_COLORS, COLORS, EYE_COLORS, HAIR, EYES, MOUTH, BROWS, TOPS, BOTTOMS, SHOES, PATTERNS, ACCESSORIES, HEADWEAR, ACC_STYLES, ACC_PATTERN, PRINTS, GENDERS, allowed, fitGender, randomKid, LOCKS, FUN_HAIR_FROM, lockLevel, lookUnlocksAt } from './kidlook.js';
import { play, setMusic, setSfx, unlockAudio, TRACKS, setTrack } from './audio.js';

// ---------- utilidades de tela ----------
const $ = (s, el = document) => el.querySelector(s);
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') el.className = v; else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v; else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
  return el;
}
const S = () => G.S;
const rarColor = (r) => RARITIES[r].cor;
const stars = (r) => '★'.repeat(RARITIES[r].estrelas);
const rarBadge = (r) => h('span', { class: 'rar-badge' + (r === 'mitico' ? ' rar-mitico' : ''), style: `background:${rarColor(r)}` }, RARITIES[r].nome);
const elChip = (el) => h('span', { class: 'chip' }, ELEMENTS[el].icone, ' ', ELEMENTS[el].nome);
const itemRing = (id) => rarColor(ITEMS[id].rar);
const regionOf = (el) => REGIONS.find((r) => r.el === el);
const fmtTime = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 60 ? `${Math.floor(s / 60)}min ${s % 60}s` : `${s}s`; };

function token(id, n, onClick, cls = '') {
  return h('button', { class: 'token ' + cls, style: `--rc:${itemRing(id)}`, title: ITEMS[id].nome, onclick: onClick }, ITEMS[id].emoji, n != null ? h('span', { class: 'n' }, String(n)) : null);
}
function monCard(a, onClick, extra = {}) {
  const s = SPECIES[a.sp];
  const loc = a.local ? '🏡' : '';
  return h('button', { class: 'mon', style: `--rc:${rarColor(s.rar)};--bg:${ELEMENTS[s.el].cores[1]}`, onclick: onClick },
    h('img', { src: thumb(a.sp, { roupa: a.roupa, shiny: a.shiny, size: 160 }), alt: '' }),
    h('div', { class: 'nm' }, G.nomeDe(a)),
    h('div', { class: 'sub' }, h('b', { class: 'lvl-pill' }, `Nv ${a.nivel}`), ` ${s.estagio}`, a.shiny ? ' ✨' : ''),
    extra.evo ? h('div', { class: 'evo-line' + (extra.ready ? ' ready' : '') }, extra.evo) : null,
    skillChips(a.sp, true),
    loc || G.busy(a) ? h('span', { class: 'corner' }, G.busy(a) ? '⏳' : loc) : null,
    extra.tag ? h('span', { class: 'corner2' }, extra.tag) : null);
}

// ---------- janelas (uma de cada vez, em fila) ----------
const modalQueue = []; let modalOpen = false;
function modal(build, opts = {}) {
  modalQueue.push({ build, opts }); if (!modalOpen) nextModal();
}
function nextModal() {
  const m = modalQueue.shift(); if (!m) { modalOpen = false; updateGuide(); return; }
  modalOpen = true;
  const close = () => { bg.remove(); m.opts.onClose?.(); nextModal(); };
  const box = h('div', { class: 'modal' + (m.opts.wide ? ' wide' : '') });
  const app0 = box.append.bind(box); box.append = (...k) => app0(...k.filter((x) => x != null && x !== false));
  const bg = h('div', { class: 'modal-bg', onclick: (e) => { if (e.target === bg && !m.opts.locked) { play('tap'); close(); } } }, box);
  m.build(box, close);
  $('#modal-root').append(bg);
}
function toast(text, x, y) {
  const el = h('div', { class: 'floattxt', style: `left:${x - 40}px;top:${y - 20}px` }, text);
  $('#fx').append(el); setTimeout(() => el.remove(), 1200);
}
function fly(emoji, x, y, target = '#hud-bag') {
  const t = $(target).getBoundingClientRect();
  const el = h('div', { class: 'fly', style: `left:${x - 20}px;top:${y - 20}px` }, emoji);
  $('#fx').append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transform = `translate(${t.left + t.width / 2 - x}px, ${t.top + t.height / 2 - y}px) scale(.5)`; el.style.opacity = '0.3'; }));
  setTimeout(() => { el.remove(); $(target).animate([{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 250 }); }, 720);
}

// ---------- barra de cima ----------
// quem o jogador é na tela: o personagem ou o bicho líder
const meThumb = (size) => { const p = G.avatarPet(); return p ? thumb(p.sp, { shiny: p.shiny, size }) : kidThumb(S().boneco, size); };
const meName = () => G.avatarPet()?.nome || S().boneco.nome || 'Você';
function playerModal() {
  play('tap');
  modal((box, close) => {
    const pet = G.playsAsPet(), direct = G.playsDirect();
    box.append(h('h2', {}, '🧒 Jogar com'), h('p', { class: 'muted' }, 'Sem ninguém: você toca direto nas árvores, pedras e bichos. Ou escolha alguém para andar pela fazendinha.'),
      h('div', { class: 'track-list' },
        h('button', { class: 'track' + (direct ? ' on' : ''), onclick: () => { G.setPlayer('nenhum'); play('tap'); close(); updateHud(); if (screen === 'fazenda') go('fazenda'); } }, h('span', { class: 'e' }, '👆'), h('b', {}, 'Sem ninguém'), h('small', {}, 'toque direto na tela')),
        h('button', { class: 'track' + (pet || direct ? '' : ' on'), onclick: () => { play('tap'); close(); if (!S().boneco.criado) return go('boneco', { back: screen }); G.setPlayer('boneco'); updateHud(); if (screen === 'fazenda') go('fazenda'); } }, h('img', { src: kidThumb(S().boneco, 96), class: 'pimg' }), h('b', {}, 'Meu personagem'), h('small', {}, S().boneco.nome || 'Você')),
        h('button', { class: 'track' + (pet ? ' on' : ''), onclick: () => { if (!S().amigos.length) { G.setPlayer('bicho'); close(); updateHud(); if (screen === 'fazenda') go('fazenda'); return; } close(); pickLeaderModal(); } }, h('span', { class: 'e' }, '🐾'), h('b', {}, 'Um bicho'), h('small', {}, pet ? G.avatarPet().nome : 'escolher qual'))),
      h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Fechar')));
  });
}
function pickLeaderModal() {
  modal((box, close) => {
    box.append(h('h2', {}, '🐾 Qual bicho vai com você?'), h('p', { class: 'muted' }, 'Ele anda, corta, minera, planta e colhe no seu lugar.'));
    const grid = h('div', { class: 'pickgrid' });
    for (const a of S().amigos) grid.append(monCard(a, () => { G.setPlayer('bicho', a.uid); play('collect'); close(); updateHud(); if (screen === 'fazenda') go('fazenda'); }, { tag: a.uid === S().lider ? '✓' : '' }));
    box.append(grid, h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Fechar')));
  });
}
function updateHud() {
  const s = S();
  $('#hud-lvl').textContent = s.nivel;
  $('#hud-xp').style.width = Math.min(100, (s.xp / G.playerXpNeed()) * 100) + '%';
  $('#hud-coins').textContent = s.moedas;
  const en = Math.round(G.energy()); $('#hud-energy').textContent = en; $('#hud-energy').parentElement.classList.toggle('low', en <= 15);
  $('#hud-grow').textContent = s.brilho;
  $('#hud-gift').hidden = !s.diario.pendente;
  const me = $('#hud-me img'); const src = meThumb(96); if (me.getAttribute('src') !== src) me.src = src;
  $('#nav [data-go=pedidos] .dot').hidden = !s.pedidos.some((o) => G.orderReady(o));
}
function flushNotices() {
  for (const n of G.takeNotices()) {
    if (n.tipo === 'nivel') modal((box, close) => { play('fanfare'); const nov = unlocksAt(n.nivel); box.append(h('div', { class: 'big' }, '🎉'), h('h2', {}, `Nível ${n.nivel}!`), h('p', {}, 'Você está ficando um grande mestre da forja!'), h('p', { class: 'muted' }, n.premio), ...(nov.length ? [h('div', { class: 'unlocks' }, h('b', {}, '🔓 Novidades liberadas:'), ...nov.map((t) => h('span', {}, t)))] : []), h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'Oba!'))); });
    if (n.tipo === 'fazenda') { const rg = REGIONS.find((x) => x.id === n.rid); modal((box, close) => { play('fanfare'); box.append(h('div', { class: 'big' }, '🏡⭐'), h('h2', {}, `${rg.nome}: nível ${n.nivel}!`), h('p', {}, `Agora dá para abrir até ${lotes(n.lotes)}. Procure os cadeados dourados 🔒✨`), h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => { close(); if (screen === 'fazenda') go('fazenda'); } }, 'Oba!'))); }); }
    if (n.tipo === 'conquista') modal((box, close) => { play('fanfare'); box.append(h('div', { class: 'big' }, n.a.icone), h('h2', {}, 'Medalha nova!'), h('p', {}, h('b', {}, n.a.nome)), h('p', { class: 'muted' }, n.a.desc + ' · +10 🪙'), h('div', { class: 'actions' }, h('button', { class: 'btn gold', onclick: close }, 'Uhuu!'))); });
    if (n.tipo === 'codice') modal((box, close) => { play('hatch', 3); box.append(h('div', { class: 'big' }, '📖'), h('h2', {}, `${n.meta} espécies no Códice!`), h('p', {}, 'Presente da coleção: ', h('b', {}, n.premio)), h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'Que legal!'))); });
  }
  updateHud();
}

// ---------- navegação ----------
let screen = '', farmRid = 'floresta', cleanup = null;
const NO3D = new Set(['mapa', 'codice', 'amigos', 'pedidos']);

function go(name, arg) {
  if (cleanup) { cleanup(); cleanup = null; }
  $('#sky').style.background = name === 'ninho' ? 'linear-gradient(180deg, #0e1228 0%, #2b2a52 55%, #6a3a3a 100%)' : name === 'perfil' ? 'radial-gradient(circle at 50% 40%, #3d5a8f, #141c38)' : '';
  screen = name;
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.go === name || (name === 'perfil' && b.dataset.go === 'amigos')));
  document.body.classList.toggle('no3d', NO3D.has(name));
  if (NO3D.has(name)) setScene(null);
  const sc = $('#screen'); sc.innerHTML = '';
  sc.className = '';
  document.body.classList.toggle('battling', name === 'batalha');
  ({ mapa: renderMapa, ninho: renderNinho, fazenda: renderFazenda, amigos: renderAmigos, codice: renderCodice, pedidos: renderPedidos, perfil: renderPerfil, boneco: renderBoneco, batalha: renderBatalha })[name](sc, arg);
  updateHud(); updateGuide();
}

// =========================== BATALHA (rodada 20) ===========================
// bichos selvagens aparecem nos mundos; tocar abre a escolha de quem vai lutar
const wildsView = (rid) => [...B.wildsIn(rid), ...B.bossesView(rid)].map((w) => ({ id: w.id, sp: w.sp, shiny: w.shiny, arch: SPECIES[w.sp].arch, chefe: !!w.chefe, trancado: !!w.trancado }));
const hpCol = (k) => (k > 0.5 ? '#5fd27a' : k > 0.2 ? '#ffc23a' : '#ff5a5a');
function statRow(st) { return h('div', { class: 'stat-row' }, ...B.STATS.map((x) => h('span', { title: x.nome }, x.icone, ' ', String(st[x.id])))); }
function wildModal(rid, id) {
  const w = B.findFoe(rid, id); if (!w) return toast('Ele já foi embora!');
  if (w.trancado) return modal((box, close) => box.append(h('div', { class: 'big' }, '👑🔒'), h('h2', {}, `${w.nomeChefe}: o desafio final!`),
    h('img', { class: 'catch-img', src: thumb(w.sp, { size: 192 }) }),
    h('p', {}, `O chefe mora no fim do mapa. Abra todos os lotes desta fazendinha para enfrentar ele!`), h('p', { class: 'muted' }, `Faltam ${w.faltam} ${w.faltam === 1 ? 'lote' : 'lotes'} 🧱`),
    h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'Combinado!'))));
  const s = SPECIES[w.sp]; const st = B.statsFor(w.sp, w.nivel, w.seed);
  modal((box, close) => {
    box.append(h('h2', {}, w.chefe ? `👑 Chefe: ${w.nomeChefe}` : `❗ Um bicho selvagem apareceu!`),
      h('div', { class: 'wild-head' }, h('img', { src: thumb(w.sp, { shiny: w.shiny, size: 160 }) }),
        h('div', {}, h('b', { style: 'font-size:22px' }, s.nome), h('div', { class: 'row wrap' }, h('span', { class: 'lvl-pill2' }, `Nv ${w.nivel}`), elChip(s.el), rarBadge(s.rar)), statRow(st),
          h('small', { class: 'muted' }, w.chefe ? 'Chefe não pode ser capturado. Vença e ganhe um prêmio grande!' : 'Deixe a vida dele baixa e jogue o 🥏 Disco Estrelado para capturar!'))),
      w.comeu ? h('p', { class: 'fed-note' }, '😋 Comeu fruta e está de barriga cheia: mais fácil de capturar!') : null, h('b', {}, 'Quem vai lutar?'));
    const grid = h('div', { class: 'grid fight-pick' });
    const team = [...S().amigos].sort((a, b) => B.power(B.statsOf(b)) - B.power(B.statsOf(a)));
    if (!team.length) grid.append(h('p', { class: 'muted' }, 'Você ainda não tem bichos. Forje um na Forja! 🔨'));
    for (const a of team) {
      const tm = B.typeMul(SPECIES[a.sp].el, s.el);
      grid.append(monCard(a, () => { play('tap'); close(); go('batalha', { rid, id, uid: a.uid }); }, { tag: tm > 1 ? '💪' : tm < 1 ? '🛡️' : '' }));
    }
    box.append(grid, h('small', { class: 'muted' }, '💪 = ótimo contra ele · 🛡️ = ele resiste, tira menos vida'), h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Agora não')));
  }, { wide: true });
}
// treino: comidas feitas na Bancada que deixam um atributo mais forte para sempre (até 10 vezes cada)
function trainModal(a, done) {
  modal((box, close) => {
    const paint = () => {
      box.innerHTML = ''; const st = B.statsOf(a);
      box.append(h('h2', {}, `💪 Treinar ${G.nomeDe(a)}`), h('p', { class: 'muted' }, 'Cada comida de treino deixa um atributo mais forte para sempre. Faça na 🛠️ Bancada!'));
      const list = h('div', { class: 'train-list' });
      for (const [item, stat] of Object.entries(B.TRAIN_ITEMS)) {
        const info = B.STATS.find((x) => x.id === stat); const n = a.treino?.[stat] || 0; const tem = G.count(item);
        list.append(h('div', { class: 'train-row' }, h('span', { class: 'ti' }, ITEMS[item].emoji), h('div', { class: 'grow' }, h('b', {}, `${info.icone} ${info.nome}: ${st[stat]}`), h('div', { class: 'train-pips' }, ...Array.from({ length: B.TRAIN_MAX }, (_, i) => h('i', { class: i < n ? 'on' : '' }))), h('small', { class: 'muted' }, `${ITEMS[item].nome} · você tem ${tem}`)),
          h('button', { class: 'btn green small', disabled: !tem || n >= B.TRAIN_MAX, onclick: () => { if (B.train(a, item)) { play('fanfare'); toast(`${info.icone} +${stat === 'hp' ? 2 : 1} ${info.nome}!`); paint(); } } }, n >= B.TRAIN_MAX ? 'Máximo!' : 'Dar')));
      }
      box.append(list, h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: () => { close(); done?.(); } }, 'Pronto')));
    };
    paint();
  });
}
function renderBatalha(sc, arg) {
  const { rid, id, uid } = arg || {}; const reg = REGIONS.find((x) => x.id === rid);
  const b = B.startBattle(rid, id, uid); if (!b) { go('fazenda'); return; }
  const a0 = S().amigos.find((x) => x.uid === uid);
  const arena = battleScene({ wildSp: b.wild.sp, wildShiny: b.wild.shiny, mySp: b.me.sp, myShiny: b.me.shiny, myRoupa: a0?.roupa, floor: reg.chao, sky: reg.ceu, boss: !!b.chefe });
  setScene(arena); play('fanfare');
  sc.classList.add('battle-screen');
  const card = (who) => {
    const f = () => (who === 'me' ? b.me : b.wild);
    const bar = h('i'), num = h('small', { class: 'hpn' }), nm = h('b'), lv = h('span', { class: 'lvl-pill2' }), el = h('span'), sts = h('div', { class: 'bt-stats' }), mods = h('span', { class: 'bt-mods' });
    const el0 = h('div', { class: 'bt-card ' + who }, h('div', { class: 'row' }, el, nm, mods, h('div', { class: 'grow' }), lv), h('div', { class: 'hpbar' }, bar), h('div', { class: 'row bt-foot' }, sts, h('div', { class: 'grow' }), who === 'me' ? num : null));
    const draw = (hp = f().hp) => { const k = Math.max(0, hp / f().max); bar.style.width = k * 100 + '%'; bar.style.background = hpCol(k); num.textContent = `${Math.max(0, Math.round(hp))} / ${f().max}`;
      mods.textContent = Object.entries(f().mods || {}).map(([st, m]) => `${B.STATS.find((x) => x.id === st).icone}${m.mult > 1 ? '⬆' : '⬇'}`).join(' '); };
    const set = () => { nm.textContent = (b.chefe && who === 'wild' ? '👑 ' : '') + f().nome; lv.textContent = 'Nv ' + f().nivel; el.textContent = ELEMENTS[f().el].icone; sts.innerHTML = ''; sts.append(...['atq', 'def', 'vel'].map((k) => { const x = B.STATS.find((q) => q.id === k); return h('span', { title: x.nome }, x.icone, String(f().st[k])); })); draw(); };
    set(); return { el: el0, draw, set, anim(from, to) { return new Promise((res) => { const t0 = performance.now(); const step = (t) => { const k = Math.min(1, (t - t0) / 450); draw(from + (to - from) * k); if (k < 1) requestAnimationFrame(step); else res(); }; requestAnimationFrame(step); }); } };
  };
  const CW = card('wild'), CM = card('me');
  const msg = h('div', { class: 'bt-msg' }, b.chefe ? `👑 O chefe ${b.wild.nome} quer lutar!` : `Um ${b.wild.nome} selvagem apareceu!`);
  const panel = h('div', { class: 'bt-panel' });
  sc.append(CW.el, h('div', { class: 'grow passthru' }), h('div', { class: 'bt-bottom' }, CM.el, msg, panel));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // o número do dano (ou da cura) subindo em cima do bicho
  const popNum = (k, txt, col) => { const c = arena.creature(k); if (!c) return; const p = toScreen(c, c.userData.height + 0.3); const el = h('div', { class: 'dmg-pop', style: `left:${p.x}px;top:${p.y}px;color:${col}` }, txt); document.body.append(el); setTimeout(() => el.remove(), 1100); };
  arena.onWobble = (n) => { msg.textContent = ['1…', '1… 2…', '1… 2… 3!'][n - 1] || ''; play('pop'); };
  let busyNow = false;
  const say = async (t, ms = 900) => { msg.textContent = t; await wait(ms); };
  // tocar os acontecimentos do turno: animação, mensagem e barra de vida
  // o botão DESVIAR!: um anel vai fechando; tocar quando ele fica verde faz o bichinho escapar do golpe
  let dodgeEl = null;
  function askDodge({ golpe }) {
    return new Promise((res) => {
      const m = B.MOVES[golpe]; const win = B.dodgeWindow(b), T = 1.25; // segundos até a hora certa
      msg.textContent = `${b.wild.nome} vai usar ${m.icone} ${m.nome}! Toque no verde!`;
      const ring = h('i', { class: 'dg-ring' }); const el = h('div', { class: 'dodge', role: 'button', 'aria-label': 'Desviar' }, h('div', { class: 'dg-core' }, ring, h('b', {}, 'DESVIAR!')));
      const t0 = performance.now(); let done = false, raf = 0; const el2 = () => (performance.now() - t0) / 1000;
      const end = (q) => { if (done) return; done = true; cancelAnimationFrame(raf); clearTimeout(lim); el.classList.add(q === 2 ? 'good' : q === 1 ? 'near' : 'bad'); setTimeout(() => el.remove(), 180); dodgeEl = null; res(q); };
      const step = () => { const off = el2() - T; ring.style.transform = `scale(${Math.max(0.7, 1 - off * 1.35)})`; el.classList.toggle('now', Math.abs(off) <= win); if (!done) raf = requestAnimationFrame(step); };
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (el2() < 0.25) return; const q = B.dodgeQuality(el2() - T, win); play(q === 2 ? 'collect' : 'pop'); end(q); });
      const lim = setTimeout(() => end(0), (T + win * 2) * 1000);
      dodgeEl = { stop: () => end(0) }; document.body.append(el); step();
    });
  }
  async function playEvents(evs, hpBefore) {
    let hpMe = hpBefore.me, hpW = hpBefore.wild;
    for (const e of evs) {
      if (e.tipo === 'golpe') {
        const mv = B.MOVES[e.golpe]; const atk = e.quem; const def = atk === 'me' ? 'wild' : 'me';
        if (e.semFolego) await say(`${b.me.nome} está recuperando o fôlego! 😮‍💨`, 700);
        await say(`${e.nome} usou ${mv.icone} ${mv.nome}!`, 350); play(mv.tipo === 'cura' ? 'heart' : mv.tipo ? 'wobble' : 'whoosh');
        const golpeando = arena.attack(atk, mv);
        if (e.desviou) { await wait(mv.anim === 'rapido' ? 0 : 130); play('dodge'); popNum(def, 'Desviou!', '#7df9ff'); await Promise.all([golpeando, arena.dodge(def)]); await say(def === 'me' ? `${b.me.nome} desviou do golpe! 💨` : `${b.wild.nome} desviou! 😮`, 800); continue; }
        await golpeando;
        if (e.errou) { await arena.miss(def); await say(e.quem === 'me' ? 'Quase! Passou pertinho 💨' : 'Ufa, ele errou! 😄', 700); continue; }
        if (e.efeito === 'cura') { popNum(atk, '+' + e.valor, '#5fd27a'); if (atk === 'me') { await CM.anim(hpMe, hpMe + e.valor); hpMe += e.valor; } else { await CW.anim(hpW, hpW + e.valor); hpW += e.valor; } await say(`${e.nome} recuperou ${e.valor} de vida! 💖`, 800); continue; }
        if (e.efeito === 'buff') { CM.draw(hpMe); CW.draw(hpW); await say(`${e.nome} ficou com mais ${B.STATS.find((x) => x.id === e.stat).nome.toLowerCase()}! ${mv.icone}⬆`, 900); continue; }
        if (e.efeito === 'debuff') { CM.draw(hpMe); CW.draw(hpW); const alvo = def === 'me' ? b.me.nome : b.wild.nome; await say(e.stat === 'vel' ? `${alvo} ficou lento! 🐌` : `${alvo} ficou com menos força! ⬇`, 900); continue; }
        popNum(def, '-' + e.dmg, e.tm > 1 ? '#ffb03c' : '#ff5a5a'); if (e.tm > 1 || e.crit) arena.shake(0.14, 0.35);
        play('bell', e.tm > 1 || e.crit); await arena.hit(def, mv.el, e.tm > 1 || e.crit); // levou o golpe: o sininho toca (mais forte no golpe super forte)
        if (def === 'me') { const to = hpMe - e.dmg; await CM.anim(hpMe, Math.max(0, to)); hpMe = Math.max(0, to); } else { const to = hpW - e.dmg; await CW.anim(hpW, Math.max(0, to)); hpW = Math.max(0, to); }
        if (e.raspao) await say('Quase! Pegou só de raspão! 😅', 750);
        if (e.crit) await say('Golpe certeiro! ⭐', 650);
        if (e.tm > 1) await say('Foi super forte! 💥', 750); else if (e.tm < 1) await say(e.quem === 'me' ? '🛡️ Tirou pouca vida: ele é resistente a esse golpe!' : `${b.me.nome} aguentou firme! 💪`, 900);
      } else if (e.tipo === 'disco') {
        await say(`Você jogou o ${e.item === 'disco2' ? '💫 Disco Supernova' : '🥏 Disco Estrelado'}!`, 300); play('disc');
        await arena.throwDisc(e, e.item);
        if (e.pegou) { play('catch'); setTimeout(() => play('fanfare'), 350); await say(`Pegou! ${b.wild.nome} é seu! 🎉`, 1200); }
        else await say(['Ah, ele escapou! 😮', 'Quase! Ele saiu do disco!', 'Ele fugiu do disco! Tenta de novo!'][Math.min(2, e.balancos)], 900);
      } else if (e.tipo === 'troca') {
        await say(`Vai, ${e.nome}!`, 300); await arena.setMe(b.me.sp, b.me.shiny, S().amigos.find((x) => x.uid === e.uid)?.roupa); CM.set(); hpMe = b.me.max;
      } else if (e.tipo === 'caiu') {
        play('sad'); await arena.faint('me'); await say(`${e.nome} cansou e não consegue mais lutar!`, 1000);
      }
    }
    CW.draw(); CM.draw();
  }
  async function doTurn(action) {
    if (busyNow || b.fim) return; busyNow = true; panel.classList.add('off');
    // o turno anda em passos: mostra o que aconteceu, espera o DESVIAR e segue
    const passo = B.turnSteps(b, action); let q = 0;
    for (;;) {
      const i = b.log.length, before = { me: b.me.hp, wild: b.wild.hp }; const r = passo.next(q);
      await playEvents(b.log.slice(i), before);
      if (r.done) break; q = await askDodge(r.value);
    }
    if (b.fim === 'venceu' && b.wild.hp <= 0) { play('collect'); await arena.faint('wild'); }
    busyNow = false; panel.classList.remove('off');
    if (b.fim) return finish();
    if (B.needSwitch(b)) return pickSwitch(true);
    showMain();
  }
  function showMain() {
    panel.innerHTML = '';
    const discos = G.count('disco') + G.count('disco2');
    panel.append(
      h('button', { class: 'bt-btn fight', onclick: () => { play('tap'); showMoves(); } }, h('span', {}, '⚔️'), 'Lutar'),
      h('button', { class: 'bt-btn disc', disabled: !!b.chefe, onclick: () => { play('tap'); showDiscs(); } }, h('span', {}, '🥏'), b.chefe ? 'Não dá' : `Disco (${discos})`),
      h('button', { class: 'bt-btn swap', disabled: !B.canSwitch(b).length, onclick: () => { play('tap'); pickSwitch(false); } }, h('span', {}, '🔄'), 'Trocar'),
      h('button', { class: 'bt-btn run', onclick: () => { play('tap'); doTurn({ tipo: 'fugir' }); } }, h('span', {}, '🏃'), 'Fugir'));
  }
  function showMoves() {
    panel.innerHTML = '';
    for (const id of b.me.moves) {
      const m = B.MOVES[id]; const rec = b.me.rec[id] || 0; const tm = m.pow ? B.typeMul(m.el, b.wild.el) : 1; const st = B.powStars(m);
      const sub = rec > 0 ? `⏳ descansando (${rec})` : m.desc ? m.desc : tm > 1 ? 'forte contra ele! 💪' : tm < 1 ? 'ele resiste: tira menos vida 🛡️' : m.el === 'normal' ? 'golpe de corpo' : `golpe de ${ELEMENTS[m.el].nome}`;
      panel.append(h('button', { class: 'bt-btn move' + (tm > 1 && !rec ? ' super' : ''), disabled: rec > 0, style: `--mc:${m.el === 'normal' ? (m.tipo ? '#8a7aff' : '#9aa8c8') : ELEMENTS[m.el].cores[0]}`, onclick: () => { play('tap'); doTurn({ tipo: 'golpe', id }); } },
        h('span', {}, m.icone), h('b', {}, m.nome), st ? h('i', { class: 'pow-stars' }, '⭐'.repeat(st)) : h('i', { class: 'pow-stars' }, '✨ especial'), h('small', {}, sub)));
    }
    panel.append(h('button', { class: 'bt-btn bt-back', onclick: () => { play('tap'); showMain(); } }, '⬅'));
  }
  function showDiscs() {
    panel.innerHTML = '';
    for (const id of ['disco', 'disco2']) {
      const n = G.count(id); const p = B.catchChance(b, id);
      panel.append(h('button', { class: 'bt-btn move disc-' + id, disabled: !n, onclick: () => { play('tap'); doTurn({ tipo: 'disco', item: id }); } },
        h('span', {}, ITEMS[id].emoji), h('b', {}, `${ITEMS[id].nome} (${n})`), n ? h('div', { class: 'chance-meter' }, h('i', { style: `width:${Math.round(p * 100)}%;background:${p >= 0.55 ? '#5fd27a' : p >= 0.3 ? '#ffc23a' : '#ff7a5a'}` })) : null, h('small', {}, n ? B.chanceWord(p) : 'faça na 🛠️ Bancada')));
    }
    panel.append(h('small', { class: 'bt-hint' }, 'Dica: com menos vida, fica mais fácil de pegar!'), h('button', { class: 'bt-btn bt-back', onclick: () => { play('tap'); showMain(); } }, '⬅'));
  }
  function pickSwitch(forced) {
    modal((box, close) => {
      box.append(h('h2', {}, forced ? 'Quem entra agora?' : 'Trocar de bicho'), forced ? null : h('p', { class: 'muted' }, 'Trocar gasta a sua vez.'));
      const grid = h('div', { class: 'grid fight-pick' });
      for (const a of B.canSwitch(b)) { const tm = B.typeMul(SPECIES[a.sp].el, b.wild.el); grid.append(monCard(a, () => { play('tap'); close(); doTurn({ tipo: 'trocar', uid: a.uid, gratis: forced }); }, { tag: tm > 1 ? '💪' : tm < 1 ? '🛡️' : '' })); }
      box.append(grid, forced ? null : h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Voltar')));
    }, { wide: true, locked: forced });
  }
  function finish() {
    const e = b.log.findLast((x) => x.tipo === 'fim'); flushNotices();
    modal((box, close) => {
      const back = () => { close(); go('fazenda'); };
      if (e.fim === 'capturou') {
        const a = S().amigos.find((x) => x.uid === e.amigo);
        box.append(h('div', { class: 'big' }, '🥏✨'), h('h2', {}, `Você capturou ${SPECIES[a.sp].nome}!`), h('img', { class: 'catch-img', src: thumb(a.sp, { shiny: a.shiny, size: 192 }) }),
          h('p', {}, `Ele entrou na sua equipe no nível ${a.nivel}.${e.novo ? ' 📖 Novo no Códice!' : ''}`));
      } else if (e.fim === 'venceu') box.append(h('div', { class: 'big' }, b.chefe ? '👑🏆' : '🏆'), h('h2', {}, b.chefe ? `Você venceu o chefe ${b.wild.nome}!` : 'Você venceu!'), h('p', {}, b.chefe ? 'O chefe foi derrotado! Ele volta mais forte depois.' : `${b.wild.nome} fugiu correndo. (Para capturar, jogue o disco antes da vida acabar!)`));
      else if (e.fim === 'perdeu') box.append(h('div', { class: 'big' }, '😴'), h('h2', {}, 'Foi uma boa luta!'), h('p', {}, 'Seus bichos já descansaram. Treine um pouquinho e tente de novo, você consegue! 💪'));
      else box.append(h('div', { class: 'big' }, '🏃'), h('h2', {}, 'Você fugiu!'));
      if (e.xp) box.append(h('div', { class: 'reward-row' }, h('span', { class: 'chip' }, `⭐ +${e.xp} experiência`), h('span', { class: 'chip' }, `🪙 +${e.moedas}`), ...(e.premio ? Object.entries(e.premio).map(([k, n]) => h('span', { class: 'chip' }, `${k === 'brilho' ? GROW_ITEM.emoji : ITEMS[k].emoji} +${n}`)) : [])),
        ...(e.subiu || []).map((u) => h('p', { class: 'lvl-up' }, `🎉 ${u.nome} subiu para o nível ${u.nivel}!`)));
      box.append(h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: back }, 'Voltar para a fazendinha')));
      updateHud();
    }, { locked: true });
  }
  showMain();
  cleanup = () => { dodgeEl?.stop(); sc.classList.remove('battle-screen'); document.body.classList.remove('battling'); };
}

// =========================== MAPA (mundo aberto) ===========================
// posição de cada região no mapa (em %), ligadas por uma trilha com as pontes rúnicas
const MAP_POS = { floresta: [15, 72], lago: [33, 84], vulcao: [52, 72], picos: [40, 46], geleira: [20, 28], canion: [47, 17], raios: [71, 27], cosmo: [83, 60] };
const MAP_DECO = { floresta: ['🌳', '🌲', '🍄', '🌳'], lago: ['🌊', '🐟', '🌊', '⛵'], vulcao: ['🌋', '🔥', '🪨'], picos: ['☁️', '⛰️', '🪁'], geleira: ['🏔️', '❄️', '⛄'], canion: ['🏜️', '🪨', '🌵'], raios: ['⚡', '🗼', '🌩️'], cosmo: ['🌙', '✨', '🪐'] };
const THEME_DECO = { natal: ['🎄', '🎁', '⛄', '🦌'], ferias: ['🌴', '🏖️', '🐚', '☀️'], carnaval: ['🎭', '🎊', '🎈', '🥁'], pascoa: ['🥚', '🐰', '🌷', '🐣'], junina: ['🌽', '🔥', '🎏', '🎪'], halloween: ['🎃', '🍬', '👻', '🦇'] };
function renderMapa(sc) {
  const tema = G.themeOn();
  sc.append(h('div', { class: 'title' }, '🗺️ Vale das Feras', h('small', {}, 'toque numa região para viajar'), tema ? h('button', { class: 'chip theme-chip', style: `--tc:${THEMES[tema].cor};--tc2:${THEMES[tema].cor2};margin-left:auto`, onclick: () => themeModal(tema) }, THEMES[tema].icone, ' ', THEMES[tema].nome) : null));
  const wrap = h('div', { class: 'wm-wrap grow' }); const map = h('div', { class: 'wm' });
  // fundo desenhado: mar, a ilha grande, a trilha
  const ids = REGIONS.map((r) => r.id); const pts = ids.map((id) => MAP_POS[id]);
  const trail = pts.map(([x, y], i) => (i ? 'L' : 'M') + (x * 10) + ' ' + (y * 6.4)).join(' ');
  const blobs = REGIONS.map((r) => { const [x, y] = MAP_POS[r.id]; return `<radialGradient id="g-${r.id}"><stop offset="0" stop-color="${r.chao}"/><stop offset=".72" stop-color="${r.chao}" stop-opacity=".9"/><stop offset="1" stop-color="${r.chao}" stop-opacity="0"/></radialGradient><ellipse cx="${x * 10}" cy="${y * 6.4}" rx="150" ry="105" fill="url(#g-${r.id})"/>`; }).join('');
  map.innerHTML = `<svg viewBox="0 0 1000 640" preserveAspectRatio="none" class="wm-svg">
    <defs><linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fc3ff"/><stop offset="1" stop-color="#2f7ad6"/></linearGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="14"/></filter><pattern id="waves" width="60" height="30" patternUnits="userSpaceOnUse"><path d="M0 15 q15 -10 30 0 t30 0" fill="none" stroke="#ffffff" stroke-opacity=".25" stroke-width="3"/></pattern></defs>
    <rect width="1000" height="640" fill="url(#sea)"/><rect width="1000" height="640" fill="url(#waves)"/>
    <path d="M60 470 C 40 300 120 120 300 90 C 470 50 640 40 800 110 C 960 180 980 380 930 470 C 880 590 700 620 520 600 C 340 585 120 610 60 470 Z" fill="#f3e2b4" stroke="#fff6dc" stroke-width="10"/>
    <g filter="url(#soft)">${blobs}</g>
    <path d="${trail}" fill="none" stroke="#8a5a34" stroke-width="9" stroke-linecap="round" stroke-dasharray="2 18" opacity=".75"/>
  </svg>`;
  // pontes entre as regiões
  REGIONS.forEach((r, i) => {
    if (!i) return; const [x0, y0] = MAP_POS[REGIONS[i - 1].id], [x1, y1] = MAP_POS[r.id]; const open = S().regioes[r.id].aberta;
    map.append(h('span', { class: 'wm-bridge' + (open ? ' ok' : ''), style: `left:${(x0 + x1) / 2}%;top:${(y0 + y1) / 2}%`, title: open ? 'Ponte consertada' : 'Ponte rúnica quebrada' }, open ? '🌉' : '🧱'));
  });
  // enfeites de cada região (e da época)
  REGIONS.forEach((r, i) => {
    const [x, y] = MAP_POS[r.id]; const list = [...MAP_DECO[r.id], ...(tema ? THEME_DECO[tema].slice(i % 2, i % 2 + 2) : [])];
    list.forEach((e, k) => { const a = k * 2.3 + i, d = 9 + (k % 2) * 3; map.append(h('span', { class: 'wm-deco', style: `left:${x + Math.cos(a) * d}%;top:${y + Math.sin(a) * d * 1.3}%;animation-delay:${k * 0.4}s` }, e)); });
  });
  REGIONS.forEach((r) => {
    const g = S().regioes[r.id]; const [x, y] = MAP_POS[r.id];
    const fam = FAMILIES.find((f) => f.el === r.el);
    const node = h('button', { class: 'wm-node' + (g.aberta ? '' : ' locked') + (r.id === farmRid && g.aberta ? ' here' : ''), style: `left:${x}%;top:${y}%;--c1:${ELEMENTS[r.el].cores[0]};--c2:${ELEMENTS[r.el].cores[1]}` },
      h('span', { class: 'wm-face' }, h('img', { src: thumb(fam.id * 3, { size: 128, silhouette: !g.aberta }), alt: '' })),
      h('span', { class: 'wm-name' }, `${ELEMENTS[r.el].icone} ${r.nome}`));
    if (g.aberta) {
      node.append(h('span', { class: 'wm-tags' }, h('span', {}, `🧱${g.zonas.length}`), h('span', {}, `🐾${G.amigosEm(r.id).length}`), g.salvo ? null : h('span', { class: 'help' }, '❗')));
      node.onclick = () => { play('tap'); farmRid = r.id; go('fazenda'); };
    } else {
      const b = G.bridgeState(r.id); node.append(h('span', { class: 'wm-cloud' }), h('span', { class: 'wm-lock' }, b.ok ? '✨' : '🔒'));
      node.onclick = () => { play('tap'); bridgeModal(r); }; if (b.ok) node.classList.add('pointing');
    }
    map.append(node);
  });
  // você está aqui
  const here = MAP_POS[S().regioes[farmRid]?.aberta ? farmRid : 'floresta'];
  map.append(h('span', { class: 'wm-me', style: `left:${here[0]}%;top:${here[1]}%` }, h('img', { src: meThumb(96) }), h('i', {}, meName())));
  map.append(h('span', { class: 'wm-compass' }, '🧭'));
  wrap.append(map); sc.append(wrap);
  const fit = () => { const W = wrap.clientWidth, H = wrap.clientHeight; const k = Math.min(W / 1000, H / 640); map.style.width = 1000 * k + 'px'; map.style.height = 640 * k + 'px'; };
  requestAnimationFrame(fit); const ro = new ResizeObserver(fit); ro.observe(wrap); cleanup = () => ro.disconnect();
}

// =========================== MEU PERSONAGEM ===========================
let kidTab = 'cabelo';
function renderBoneco(sc, arg = {}) {
  const look = structuredClone(S().boneco); const first = !look.criado;
  const show = kidShowcaseScene(look); setScene(show);
  if (first || !look.generoOk) kidTab = 'nome';
  $('#sky').style.background = 'radial-gradient(circle at 30% 45%, #8fd0ff, #3a5aa8 70%, #24345e)';
  const panel = h('div', { class: 'kid-panel' });
  sc.append(h('div', { class: 'title kid-title' }, first ? '✨ Crie seu personagem!' : '👤 Meu personagem', h('small', {}, 'arraste para girar · troque quando quiser')), h('div', { class: 'grow passthru' }), panel);
  sc.classList.add('kid-screen');
  const changed = (react = true) => { show.set(look, react); };
  // o que ainda não está liberado mostra o cadeado e o nível (o que já está vestido continua valendo)
  const locked = (lv, isCur) => !isCur && lv > S().nivel;
  const nope = (lv) => { play('sad'); toast(`🔒 Libera no nível ${lv}!`, innerWidth / 2 - 60, innerHeight / 2); };
  const sw = (cur, colors, set, lockFrom = 0, lockLv = 0) => h('div', { class: 'swatches' }, ...colors.map((c, i) => { const lk = lockFrom && i >= lockFrom && locked(lockLv, c === cur); return h('button', { class: 'sw' + (c === cur ? ' on' : '') + (lk ? ' lock' : ''), style: `background:${c}`, onclick: () => { if (lk) return nope(lockLv); set(c); play('tap'); changed(); draw(); } }); }));
  const chips = (cur, list, set, grupo, fg) => h('div', { class: 'opts' }, ...list.filter(([k]) => allowed(look.genero, fg || grupo, k)).map(([k, label, ico]) => { const lv = grupo ? lockLevel(grupo, k) : 0; const lk = locked(lv, k === cur); return h('button', { class: 'opt' + (k === cur ? ' on' : '') + (lk ? ' lock' : ''), onclick: () => { if (lk) return nope(lv); set(k); play('tap'); changed(); draw(); } }, ico ? h('span', {}, ico) : null, label, lk ? h('em', {}, `🔒 Nv ${lv}`) : null); }));
  const patStyle = (p, c) => ({ liso: c, listras: `repeating-linear-gradient(0deg, ${c} 0 7px, #fff 7px 11px)`, bolinhas: `radial-gradient(#fff 3px, transparent 3.5px) 0 0/12px 12px, ${c}`, xadrez: `linear-gradient(90deg, #ffffff66 50%, transparent 50%) 0 0/14px 14px, linear-gradient(#ffffff66 50%, transparent 50%) 0 0/14px 14px, ${c}`, camuflado: `radial-gradient(circle at 30% 30%, #0003 25%, transparent 26%) 0 0/16px 16px, radial-gradient(circle at 70% 60%, #fff3 22%, transparent 23%) 0 0/18px 18px, ${c}` }[p] || c);
  const pats = (cur, color, set) => h('div', { class: 'opts' }, ...PATTERNS.filter(([k]) => allowed(look.genero, 'estampa', k)).map(([k, label]) => { const lv = lockLevel('estampa', k); const lk = locked(lv, k === cur); return h('button', { class: 'opt pat' + (k === cur ? ' on' : '') + (lk ? ' lock' : ''), onclick: () => { if (lk) return nope(lv); set(k); play('tap'); changed(); draw(); } }, h('i', { style: `background:${patStyle(k, color)}` }, { estrelas: '★', raios: '⚡', coracoes: '♥' }[k] || ''), label, lk ? h('em', {}, `🔒 Nv ${lv}`) : null); }));
  const sec = (t, ...kids) => h('div', { class: 'kid-sec' }, h('div', { class: 'sec-h' }, t), ...kids);
  function draw() {
    panel.innerHTML = '';
    const tabs = h('div', { class: 'tabs kid-tabs' });
    for (const [k, label] of [['nome', '✏️ Nome'], ['cabelo', '💇 Cabelo'], ['rosto', '😊 Rosto'], ['roupa', '👕 Roupas'], ['pes', '👟 Calçados'], ['acess', '🎒 Acessórios']]) tabs.append(h('button', { class: 'tab' + (kidTab === k ? ' on' : ''), onclick: () => { kidTab = k; play('tap'); draw(); } }, label));
    const body = h('div', { class: 'kid-body' });
    if (kidTab === 'nome') {
      const inp = h('input', { class: 'kid-name', maxlength: 14, placeholder: 'Seu nome aqui', value: look.nome || '' });
      inp.addEventListener('input', () => { look.nome = inp.value.trim(); }); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); });
      if (first || !S().boneco.generoOk) body.append(sec('Você é menino ou menina?', h('div', { class: 'opts gender' }, ...GENDERS.map(([g, label, ico]) => h('button', { class: 'opt big' + (look.genero === g ? ' on' : ''), onclick: () => { look.genero = g; fitGender(look); play('tap'); changed(); draw(); } }, h('span', {}, ico), label)))));
      if (first) body.append(sec('Prefere não ter personagem?', h('button', { class: 'btn ghost', onclick: () => { look.criado = true; look.generoOk = true; look.genero ||= 'menino'; if (!look.nome) look.nome = 'Aventureiro'; S().boneco = look; G.setPlayer('nenhum'); play('tap'); updateHud(); go(S().amigos.length ? 'mapa' : 'ninho'); } }, '👆 Jogar sem personagem')));
      body.append(sec('Como você quer ser chamado?', inp), sec('Sem ideia?', h('button', { class: 'btn ghost', onclick: () => { Object.assign(look, randomKid(look, S().nivel), { nome: look.nome, criado: look.criado }); play('hatch', 2); changed(); draw(); } }, '🎲 Visual surpresa!')));
      setTimeout(() => first && inp.focus(), 50);
    } else if (kidTab === 'cabelo') {
      body.append(sec('Corte', chips(look.cabelo.estilo, HAIR, (k) => { look.cabelo.estilo = k; }, 'cabelo')), sec('Cor do cabelo', sw(look.cabelo.cor, HAIR_COLORS, (c) => { look.cabelo.cor = c; }, FUN_HAIR_FROM, LOCKS.corCabelo)));
    } else if (kidTab === 'rosto') {
      body.append(sec('Cor da pele', sw(look.pele, SKIN, (c) => { look.pele = c; })),
        sec('Olhos', chips(look.olhos.tipo, EYES, (k) => { look.olhos.tipo = k; }), sw(look.olhos.cor, EYE_COLORS, (c) => { look.olhos.cor = c; })),
        sec('Boca', chips(look.boca, MOUTH, (k) => { look.boca = k; }, null, 'boca')),
        sec('Sobrancelhas', chips(look.sobrancelha, BROWS, (k) => { look.sobrancelha = k; })),
        sec('Detalhes', h('div', { class: 'opts' }, h('button', { class: 'opt' + (look.sardas ? ' on' : ''), onclick: () => { look.sardas = !look.sardas; play('tap'); changed(); draw(); } }, '🟤 Sardinhas'), h('button', { class: 'opt' + (look.bochechas ? ' on' : ''), onclick: () => { look.bochechas = !look.bochechas; play('tap'); changed(); draw(); } }, '🌸 Bochechas rosadas'))));
    } else if (kidTab === 'roupa') {
      body.append(sec('Parte de cima', chips(look.topo.tipo, TOPS, (k) => { look.topo.tipo = k; }, 'topo'), sw(look.topo.cor, COLORS, (c) => { look.topo.cor = c; }), pats(look.topo.estampa, look.topo.cor, (k) => { look.topo.estampa = k; }), h('div', { class: 'sec-sub' }, 'Desenho no peito'), chips(look.topo.desenho || 'nenhum', PRINTS, (k) => { look.topo.desenho = k; }, null, 'desenho')),
        sec('Parte de baixo', chips(look.baixo.tipo, BOTTOMS, (k) => { look.baixo.tipo = k; }, 'baixo'), sw(look.baixo.cor, COLORS, (c) => { look.baixo.cor = c; }), pats(look.baixo.estampa, look.baixo.cor, (k) => { look.baixo.estampa = k; })));
    } else if (kidTab === 'pes') {
      body.append(sec('Calçado', chips(look.calcado.tipo, SHOES, (k) => { look.calcado.tipo = k; }, 'calcado')), sec('Cor', sw(look.calcado.cor, COLORS, (c) => { look.calcado.cor = c; })));
    } else {
      look.acess ||= {};
      for (const [id, label, ico] of ACCESSORIES) {
        if (!allowed(look.genero, 'acess', id)) continue;
        const on = !!look.acess[id]?.on; const lv = lockLevel('acess', id); const lk = locked(lv, on);
        const row = h('div', { class: 'acc-row' + (on ? ' on' : '') + (lk ? ' lock' : '') }, h('button', { class: 'opt' + (on ? ' on' : '') + (lk ? ' lock' : ''), onclick: () => {
          if (lk) return nope(lv);
          if (on) delete look.acess[id];
          else { if (HEADWEAR.includes(id)) for (const hw of HEADWEAR) delete look.acess[hw]; if (id === 'oculos') delete look.acess.oculos_sol; if (id === 'oculos_sol') delete look.acess.oculos; look.acess[id] = { on: true, cor: look.acess[id]?.cor || COLORS[(ACCESSORIES.findIndex((a) => a[0] === id) * 3) % COLORS.length] }; }
          play('tap'); changed(); draw();
        } }, h('span', {}, ico), label, h('b', {}, on ? ' ✓' : ''), lk ? h('em', {}, `🔒 Nv ${lv}`) : null));
        if (on) {
          const v = look.acess[id];
          if (ACC_STYLES[id]) row.append(chips(v.estilo || ACC_STYLES[id][0][0], ACC_STYLES[id], (k) => { v.estilo = k; }, null, id));
          row.append(sw(v.cor, COLORS, (c) => { v.cor = c; }));
          if (ACC_PATTERN.includes(id)) row.append(pats(v.estampa || 'liso', v.cor, (k) => { v.estampa = k; }));
        }
        body.append(row);
      }
    }
    panel.append(tabs, body, h('div', { class: 'actions kid-actions' },
      h('button', { class: 'btn ghost small', onclick: () => { Object.assign(look, randomKid(look, S().nivel), { nome: look.nome, criado: look.criado }); play('hatch', 2); changed(); draw(); } }, '🎲 Surpresa'),
      first ? null : h('button', { class: 'btn ghost small', onclick: () => { play('tap'); go(arg.back || 'mapa'); } }, 'Cancelar'),
      h('button', { class: 'btn green', onclick: () => {
        if (!look.genero) { play('sad'); kidTab = 'nome'; draw(); return toast('Escolha: menino ou menina 👦👧', innerWidth / 2 - 90, innerHeight / 2); }
        if (first) G.setPlayer('boneco');
        look.generoOk = true; look.criado = true; if (!look.nome) look.nome = look.genero === 'menina' ? 'Aventureira' : 'Aventureiro';
        S().boneco = look; G.save(); play('fanfare'); show.cheer(); updateHud();
        setTimeout(() => go(first ? (S().amigos.length ? 'mapa' : 'ninho') : (arg.back || 'mapa')), 700);
      } }, first ? '✔ Começar a aventura!' : '✔ Pronto!')));
  }
  draw();
  // girar o personagem arrastando
  const cv = $('#stage'); let down = null;
  const pd = (e) => { down = { x: e.clientX }; }, pm = (e) => { if (!down) return; show.turn(e.clientX - down.x); down.x = e.clientX; }, pu = () => { if (down) { down = null; } };
  const tap = (e) => { if (show.onTap(rayAt(e.clientX, e.clientY))) play('heart'); };
  cv.addEventListener('pointerdown', pd); cv.addEventListener('click', tap); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu);
  cleanup = () => { sc.classList.remove('kid-screen'); cv.removeEventListener('pointerdown', pd); cv.removeEventListener('click', tap); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); };
}
function reqRow(ok, ...txt) { return h('div', { class: 'r ' + (ok ? 'ok' : 'no') }, ok ? '✅' : '⬜', ...txt); }
function bridgeModal(r) {
  modal((box, close) => {
    const b = G.bridgeState(r.id); const p = b.ponte; const s = S();
    box.append(h('div', { class: 'big' }, '🌉'), h('h2', {}, `Ponte para ${r.nome}`), h('p', {}, 'Para consertar a ponte de pedras rúnicas, precisamos de:'));
    const req = h('div', { class: 'req' },
      reqRow(b.prevSalvo, `Salvar ${b.prev.resgate.quem} (${b.prev.nome})`),
      reqRow(s.amigos.length >= p.amigos, `🐾 ${s.amigos.length}/${p.amigos} companheiros`),
      reqRow(s.moedas >= p.moedas, `🪙 ${s.moedas}/${p.moedas}`),
      ...Object.entries(p.itens).map(([id, n]) => reqRow(G.has(id, n), `${ITEMS[id].emoji} ${s.itens[id] || 0}/${n} ${ITEMS[id].nome}`)));
    box.append(req, h('div', { class: 'actions' },
      h('button', { class: 'btn ghost', onclick: close }, 'Depois'),
      h('button', { class: 'btn green', disabled: !b.ok, onclick: () => {
        if (!G.openBridge(r.id)) return; play('fanfare'); close();
        modal((bx, cl) => { bx.append(h('div', { class: 'big' }, '🌉⚡'), h('h2', {}, 'Ponte consertada!'), h('p', {}, `Agora você pode visitar ${r.nome}! Lá tem itens novos e alguém precisando de ajuda.`), h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => { cl(); farmRid = r.id; go('fazenda'); } }, 'Vamos lá!'))); });
        flushNotices(); if (screen === 'mapa') go('mapa');
      } }, 'Consertar!')));
  });
}

// =========================== NINHO ===========================
function renderNinho(sc, arg) {
  const nest = nestScene(); setScene(nest);
  let chosen = [], phase = 'pick', stirP = 0, eggTaps = 0, result = null;
  // o tipo de bicho que vai sair: a bandeja só mostra os itens desse tipo + os comuns
  const typeCount = (e) => Object.values(EL_ITEMS[e] || {}).reduce((t, id) => t + G.count(id), 0);
  let tipo = S().tutorial < 2 ? 'planta' : S().forjaTipo || [...ELEMENT_ORDER].sort((a, b) => typeCount(b) - typeCount(a))[0];
  const setTipo = (e) => { tipo = e; S().forjaTipo = e; G.save(); chosen = chosen.filter((id) => G.forgeItemFits(id, e)); play('tap'); draw(); };
  const top = h('div', { class: 'nest-top' });
  const bottom = h('div', { class: 'nest-bottom' });
  sc.append(top, h('div', { class: 'grow passthru' }), bottom);

  function counts() { const c = {}; for (const id of chosen) c[id] = (c[id] || 0) + 1; return c; }
  function draw() {
    top.innerHTML = ''; bottom.innerHTML = ''; updateGuide();
    if (phase === 'pick') {
      top.append(h('div', { class: 'nest-hint' }, chosen.length < FORGE_MIN ? `Coloque ${FORGE_MIN - chosen.length} ${FORGE_MIN - chosen.length === 1 ? 'item' : 'itens'} na bigorna (mínimo ${FORGE_MIN})` : !G.forgeCheck(chosen).ok ? `Falta 1 item de ${ELEMENTS[tipo].icone} ${ELEMENTS[tipo].nome}` : 'Pronto! Toque em Forjar' + (chosen.length < G.nestSlots() ? ` (cabe mais ${G.nestSlots() - chosen.length})` : '')));
      const slots = h('div', { class: 'slots' });
      for (let i = 0; i < G.nestSlots(); i++) {
        const id = chosen[i];
        slots.append(h('button', { class: 'slot' + (id ? ' full' : ''), style: id ? `--rc:${itemRing(id)}` : '', onclick: () => { if (!id) return; play('pop'); chosen.splice(i, 1); draw(); } }, id ? ITEMS[id].emoji : ''));
      }
      top.append(slots);
      if (chosen.length >= FORGE_MIN) top.append(previewEl());
      const c = counts();
      const byRar = (a, b) => RARITY_ORDER.indexOf(ITEMS[a].rar) - RARITY_ORDER.indexOf(ITEMS[b].rar);
      const own = Object.values(EL_ITEMS[tipo] || {}).sort(byRar);
      const extra = Object.keys(ITEMS).filter((id) => G.count(id) > 0 && !ITEMS[id].el && G.forgeItemFits(id, tipo)).sort((a, b) => (ITEMS[a].tema ? 0 : 1) - (ITEMS[b].tema ? 0 : 1) || byRar(a, b));
      const types = h('div', { class: 'tabs forge-types' }, ...ELEMENT_ORDER.map((e) => h('button', { class: 'tab' + (tipo === e ? ' on' : ''), title: ELEMENTS[e].dom, onclick: () => setTipo(e) }, ELEMENTS[e].icone, ' ', ELEMENTS[e].nome, h('small', { class: 'tcount' }, String(typeCount(e))))));
      const reg = REGIONS.find((r) => r.el === tipo);
      const tray = h('div', { class: 'tray' });
      tray.append(h('span', { class: 'tray-sep' }, `${ELEMENTS[tipo].icone} ${ELEMENTS[tipo].nome}`));
      for (const id of own) {
        if (G.count(id) > 0) continue;
        tray.append(token(id, 0, () => { play('sad'); toast(`${ITEMS[id].emoji} ${ITEMS[id].nome}: encontre na ${reg ? reg.nome : 'fazendinha'}`); }, 'off missing'));
      }
      const sea = extra.filter((id) => ITEMS[id].tema && ITEMS[id].tema === G.themeOn()), com = extra.filter((id) => !sea.includes(id));
      const ids = [...own.filter((id) => G.count(id) > 0), ...sea, ...com];
      if (!extra.length && !own.some((id) => G.count(id) > 0)) tray.append(h('div', { class: 'muted', style: 'padding:14px;font-size:17px' }, `Junte itens de ${ELEMENTS[tipo].nome} na ${reg ? reg.nome : 'fazendinha'}! 🏡`));
      for (const id of ids) {
        if (id === sea[0]) tray.append(h('span', { class: 'tray-sep' }, '🎉 Época'));
        if (id === com[0]) tray.append(h('span', { class: 'tray-sep' }, '⭐ Comuns'));
        const left = G.count(id) - (c[id] || 0);
        const t = token(id, left, () => {
          if (left <= 0 || chosen.length >= G.nestSlots()) { play('sad'); return; }
          chosen.push(id); play('drop'); nest.dropItem(ITEMS[id].emoji, itemRing(id)); setTimeout(() => play('splash'), 330); draw();
        }, left <= 0 ? 'off' : '');
        if (S().tutorial < 2 && chosen.length < FORGE_MIN && id === 'trevo') t.classList.add('pointing');
        tray.append(t);
      }
      const mixBtn = h('button', { class: 'btn', disabled: chosen.length < FORGE_MIN || !G.forgeCheck(chosen).ok, onclick: startStir }, '🔨 Forjar!');
      if (S().tutorial < 2 && chosen.length >= FORGE_MIN) mixBtn.classList.add('pointing');
      bottom.append(types, h('div', { class: 'row' }, chosen.length ? h('button', { class: 'btn ghost small', onclick: () => { chosen = []; play('pop'); draw(); } }, 'Limpar') : null, mixBtn), tray);
    } else if (phase === 'stir') {
      top.append(h('div', { class: 'nest-hint' }, `🔨 Bata o martelo na bigorna! Toque ${HITS} vezes`));
      const bar = h('div', { class: 'progress' }, h('i', { style: `width:${stirP * 100}%` }));
      bottom.append(bar);
    } else if (phase === 'egg') {
      top.append(h('div', { class: 'nest-hint' }, eggTaps ? `Mais ${3 - eggTaps}!` : '💎 Toque no cristal para quebrar!'));
    } else if (phase === 'reveal') {
      top.append(h('div'));
      bottom.append(revealCard(result));
    }
  }
  function previewEl() {
    const p = G.previewMix(chosen);
    if (p.invalido) return h('div', { class: 'chance' }, '⚠️', h('b', {}, p.falta ? `Coloque pelo menos 1 item de ${ELEMENTS[tipo].icone} ${ELEMENTS[tipo].nome}` : p.motivo));
    if (p.exato) {
      const f = FAMILIES[p.fam]; const known = S().descobertos[f.id * 3];
      return h('div', { class: 'chance' }, '💡', known ? `Receita do ${f.nomes[0]}!` : 'Combinação perfeita! Vai sair um companheiro de receita!');
    }
    if (p.tema) { const T = THEMES[p.tema]; return h('div', { class: 'chance theme-chance', style: `--tc:${T.cor};--tc2:${T.cor2}` }, T.icone, h('b', {}, `Vai sair um bicho de ${T.nome}!`), h('span', { class: 'muted' }, 'fica com você para sempre')); }
    const ch = p.chances; const good = (ch.raro + ch.epico + ch.lendario) * 100;
    const bar = h('div', { class: 'row', style: 'gap:2px;width:160px' }, ...['comum', 'incomum', 'raro', 'epico', 'lendario'].map((r) => h('i', { style: `width:${Math.max(ch[r] * 100, ch[r] > 0.001 ? 3 : 0)}%;background:${rarColor(r)}` })));
    return h('div', { class: 'chance' }, h('span', { style: 'font-size:22px' }, ELEMENTS[p.el].icone), h('b', {}, `Bicho de ${ELEMENTS[p.el].nome}`), bar, h('b', {}, good < 5 ? 'fraca' : good < 15 ? 'boa' : good < 30 ? 'forte' : 'máxima!'));
  }
  // --- martelar na bigorna ---
  let zone = null; const HITS = 6;
  function startStir() {
    if (chosen.length < FORGE_MIN) return;
    phase = 'stir'; stirP = 0; play('tap'); draw();
    zone = h('div', { class: 'stirzone' }, h('div', { class: 'stir-hand' }, '🔨'));
    document.body.append(zone);
    let busy = false, hits = 0;
    nest.onHit = () => {
      hits++; stirP = hits / HITS; nest.setStir(0.3 + stirP * 0.7); play('anvil', hits); const bar = $('.progress i', bottom); if (bar) bar.style.width = stirP * 100 + '%';
      if (navigator.vibrate) try { navigator.vibrate(30); } catch {}
      if (hits >= HITS) setTimeout(finishStir, 250);
    };
    zone.onpointerdown = () => { if (busy || phase !== 'stir') return; busy = true; nest.strike(); setTimeout(() => { busy = false; }, 380); };
  }
  function finishStir() {
    if (phase !== 'stir') return;
    zone?.remove(); zone = null; nest.onHit = null;
    result = G.mix(chosen); chosen = [];
    if (!result) { phase = 'pick'; draw(); return; }
    play('thunder'); toEgg();
  }
  function toEgg() {
    const s = SPECIES[result.amigo.sp];
    phase = 'egg'; eggTaps = 0; nest.showEgg(s.el, s.rar); play('hatch', 1); draw();
    nest.onTap = (r) => {
      if (phase !== 'egg') return;
      eggTaps++; nest.tapEgg(); play('wobble');
      if (eggTaps >= 3) {
        const lvl = RARITIES[s.rar].estrelas;
        nest.reveal(result.amigo.sp, result.amigo.shiny, s.rar); play('thunder'); play('hatch', lvl);
        phase = 'reveal'; draw();
        nest.onTap = (rr) => { if (nest.scene) { play('heart'); } };
        setTimeout(flushNotices, 900);
      } else draw();
    };
  }
  function revealCard(res) {
    const a = res.amigo; const s = SPECIES[a.sp]; const rc = rarColor(s.rar);
    const wide = innerWidth >= 900 && innerWidth / innerHeight > 1.2;
    top.append(h('div', { class: 'reveal-banner' + (wide ? ' left' : ''), style: `--rc:${rc}` },
      h('small', {}, res.novo ? (res.exato ? 'RECEITA CERTA!' : 'NOVA DESCOBERTA!') : 'MAIS UM PARA A EQUIPE!'),
      h('b', {}, G.nomeDe(a))));
    cleanupRays();
    nest.setPresent(wide ? 1.1 : 0, wide ? 0 : 0.42);
    const rays = h('div', { class: 'rays r-' + s.rar + (wide ? ' left' : ''), style: `--rc:${rc}` }); document.body.append(rays);
    cleanupRays = () => { rays.remove(); cleanupRays = () => {}; };
    const st = h('span', { class: 'stars pop-stars', style: 'font-size:28px' }, ...Array.from({ length: RARITIES[s.rar].estrelas }, (_, i) => h('i', { style: `animation-delay:${0.3 + i * 0.2}s` }, '★')));
    const card = h('div', { class: 'card reveal' + (wide ? ' side' : ''), style: `--rc:${rc}` },
      h('div', { class: 'row wrap', style: 'justify-content:center' },
        h('span', { class: 'chip num' }, codexNo(s.id) + (isSeasonal(s.id) ? '' : ' / ' + CODEX_TOTAL)),
        res.novo ? h('span', { class: 'tag-new' }, 'NOVO!') : null, rarBadge(s.rar), st, a.shiny ? h('span', { class: 'chip shiny' }, '✨ Cintilante!') : null),
      h('div', { class: 'row wrap', style: 'justify-content:center;margin-top:6px' }, elChip(s.el), h('span', { class: 'chip' }, '⚡ ', ELEMENTS[s.el].dom), h('span', { class: 'chip' }, s.estagio)),
      workPanel(a.sp),
      evoLine(a.sp, null),
      res.novo && !res.exato && res.fam.receita ? h('p', { class: 'muted', style: 'margin:6px 0 0' }, 'A receita dele agora está no Códice 📖') : null,
      h('div', { class: 'row wrap', style: 'justify-content:center;margin-top:10px' },
        h('button', { class: 'btn ghost small', onclick: () => renameModal(a, () => { top.innerHTML = ''; bottom.innerHTML = ''; bottom.append(revealCard(res)); }) }, '✏️ Dar nome'),
        h('button', { class: 'btn green small', onclick: () => { cleanupRays(); placeModal(a, (rid) => { farmRid = rid; go('fazenda'); }); } }, '🏡 Mandar trabalhar'),
        h('button', { class: 'btn small', onclick: () => { cleanupRays(); nest.clearCreature(); phase = 'pick'; draw(); } }, '🔨 Forjar outro')));
    return card;
  }
  let cleanupRays = () => {};
  if (arg?.fusao) { result = G.hatchFusao(); if (result) toEgg(); else draw(); }
  else draw();
  cleanup = () => { zone?.remove(); cleanupRays(); nest.clearItems(); };
}

function renameModal(a, done) {
  modal((box, close) => {
    const inp = h('input', { class: 'namebox', maxlength: 14, value: G.nomeDe(a) });
    box.append(h('h2', {}, '✏️ Qual vai ser o nome?'), h('img', { src: thumb(a.sp, { roupa: a.roupa, shiny: a.shiny, size: 160 }), style: 'width:140px' }), inp,
      h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: () => { a.apelido = ''; G.save(); close(); done?.(); } }, 'Nome original'),
        h('button', { class: 'btn', onclick: () => { a.apelido = inp.value.trim().slice(0, 14); if (a.apelido === SPECIES[a.sp].nome) a.apelido = ''; G.save(); play('heart'); close(); done?.(); } }, 'Pronto!')));
    setTimeout(() => inp.focus(), 100);
  });
}
// escolher fazendinha para um amigo
function placeModal(a, done) {
  modal((box, close) => {
    const s = SPECIES[a.sp];
    box.append(h('h2', {}, `Para onde vai ${G.nomeDe(a)}?`), h('p', { class: 'muted' }, 'Na região do mesmo elemento ele trabalha 2× mais rápido ⚡'));
    const list = h('div', { class: 'req', style: 'flex-direction:column' });
    for (const r of REGIONS) {
      const g = S().regioes[r.id]; if (!g.aberta) continue;
      const n = G.amigosEm(r.id).length, cap = G.farmSlots(r.id); const here = a.local === r.id;
      const match = r.el === s.el || s.el === 'trovao';
      list.append(h('button', { class: 'btn ' + (match ? 'gold' : 'ghost'), disabled: !here && n >= cap, onclick: () => {
        if (here) { close(); done?.(r.id); return; }
        if (G.placeAmigo(a, r.id)) { play('collect'); if (S().tutorial < 3) S().tutorial = 3; close(); done?.(r.id); }
      } }, `${ELEMENTS[r.el].icone} ${r.nome} (${n}/${cap})`, match ? ' ⚡' : '', here ? ' ✓' : ''));
    }
    if (a.local) list.append(h('button', { class: 'btn ghost small', onclick: () => { G.placeAmigo(a, null); close(); done?.(null); } }, '🏠 Tirar da fazendinha (descansar)'));
    box.append(list);
  });
}

// =========================== FAZENDINHA ===========================
const skillChips = (spId, small) => h('span', { class: 'skills' + (small ? ' small' : '') }, ...skillsOf(spId).map((k) => h('span', { class: 'sk', title: `${SKILLS[k.id].nome} nível ${k.nivel}` }, SKILLS[k.id].icone, h('b', {}, k.nivel))));
const kidSpot = {}; // onde o personagem estava em cada fazendinha (para voltar no mesmo lugar)
function resourcesView(r) {
  const g = S().regioes[r.id]; const t = Date.now(); const out = [];
  for (const k of ALL_ZONES) {
    const open = g.zonas.includes(k);
    for (const res of zoneResources(r.id, r.el, k)) {
      const st = g.rec[res.id]; const vivo = !open || !st || st.livre <= t;
      out.push({ ...res, vivo, bloqueado: !open, cresce: vivo || !st ? 1 : Math.max(0, 1 - (st.livre - t) / G.RESPAWN) });
    }
  }
  return out;
}
function obrasView(rid) { const t = Date.now(); return G.obrasOf(rid).map((o) => { const ini = o.ini ?? (o.ate - G.GROW_TIME); return { ...o, grow: o.st === 'regado' ? Math.max(0, Math.min(1, (t - ini) / Math.max(1, o.ate - ini))) : o.st === 'pronto' ? 1 : 0 }; }); }
// barra lateral: um atalho para cada fazendinha
function railBox(title, cls, extra) {
  const list = h('div', { class: 'rail-list' });
  const up = h('button', { class: 'rail-arrow up', 'aria-label': 'Para cima', onclick: () => { play('tap'); list.scrollBy({ top: -list.clientHeight / 3 * 1.0, behavior: 'smooth' }); } }, '▲');
  const down = h('button', { class: 'rail-arrow down', 'aria-label': 'Para baixo', onclick: () => { play('tap'); list.scrollBy({ top: list.clientHeight / 3 * 1.0, behavior: 'smooth' }); } }, '▼');
  const arrows = () => { up.disabled = list.scrollTop <= 2; down.disabled = list.scrollTop + list.clientHeight >= list.scrollHeight - 2; };
  list.addEventListener('scroll', arrows, { passive: true });
  const el = h('div', { class: 'rail-box ' + cls }, h('div', { class: 'rail-head' }, title, extra || null), up, list, down);
  return { el, list, arrows: () => requestAnimationFrame(arrows) };
}
// item de missão: o resumo do que pede → o que dá
function missionChip(m, cur) {
  const ready = G.missionReady(m);
  const rows = G.missionRows(m);
  const need = h('div', { class: 'mis-need' }, ...rows.slice(0, 3).map((r) => h('span', { class: r.ok ? 'ok' : '' }, r.obra ? BUILDINGS[r.obra].icone : (r.id === 'brilho' ? '🔷' : ITEMS[r.id].emoji), h('b', {}, r.obra ? '' : `${Math.min(r.tem, r.n)}/${r.n}`))));
  const pr = m.premio || {}; const prize = Object.keys(pr.itens || {})[0];
  const gives = m.tipo === 'evolucao' ? '🧬' : prize ? (prize === 'brilho' ? '🔷' : ITEMS[prize].emoji) : '🪙';
  return h('button', { class: 'mis-btn' + (ready ? ' ready' : '') + (m.rid && m.rid !== cur ? ' far' : ''), title: m.titulo, onclick: () => missionModal(m) },
    h('div', { class: 'mis-top' }, h('span', { class: 'mis-ic' }, m.icone), h('span', { class: 'mis-ttl' }, m.titulo)),
    h('div', { class: 'mis-row' }, need, h('span', { class: 'mis-eq' }, '='), h('span', { class: 'mis-gives' }, gives)));
}
function farmRails(cur) {
  const farms = railBox(h('span', {}, '🏡 Fazendas'), 'farms', h('button', { class: 'rail-mapbtn', title: 'Mapa do Vale', onclick: () => { play('tap'); go('mapa'); } }, '🗺️'));
  const mis = railBox(h('span', {}, '📜 Missões'), 'missions');
  const wrap = h('div', { class: 'farm-rails' }, farms.el, mis.el);
  let sigF = '', sigM = '';
  function refresh() {
    // fazendinhas
    const fs = REGIONS.map((rr) => [rr.id, S().regioes[rr.id].aberta, G.amigosEm(rr.id).some((a) => a.bolsa?.length), S().regioes[rr.id].salvo].join(':')).join('|');
    if (fs !== sigF) {
      sigF = fs; farms.list.innerHTML = ''; let shownLocked = false;
      for (const rr of REGIONS) {
        const open = S().regioes[rr.id].aberta; if (!open && shownLocked) continue;
        const fam = FAMILIES.find((f) => f.el === rr.el);
        const ready = open && G.amigosEm(rr.id).some((a) => a.bolsa?.length); const help = open && !S().regioes[rr.id].salvo;
        farms.list.append(h('button', { class: 'rail-btn' + (rr.id === cur ? ' on' : '') + (open ? '' : ' locked'), style: `--c1:${ELEMENTS[rr.el].cores[0]};--c2:${ELEMENTS[rr.el].cores[1]}`, title: rr.nome,
          onclick: () => { play('tap'); if (!open) return bridgeModal(rr); if (rr.id !== cur) { farmRid = rr.id; go('fazenda'); } } },
          h('span', { class: 'rail-face' }, h('img', { src: thumb(fam.id * 3, { size: 96, silhouette: !open }), alt: '' })),
          h('span', { class: 'rail-el' }, open ? ELEMENTS[rr.el].icone : '🔒'), h('span', { class: 'rail-name' }, rr.nome),
          ready ? h('i', { class: 'dot' }) : help ? h('i', { class: 'rail-help' }, '!') : null));
        if (!open) shownLocked = true;
      }
      const on = farms.list.querySelector('.on'); if (on) farms.list.scrollTop = Math.max(0, on.offsetTop - farms.list.clientHeight / 3);
      farms.arrows();
    }
    // missões: as prontas primeiro, depois as desta fazendinha
    const ms = G.missions().slice().sort((a, b) => (G.missionReady(b) - G.missionReady(a)) || ((b.rid === cur) - (a.rid === cur)));
    const msig = ms.map((m) => m.id + G.missionRows(m).map((r) => r.tem).join(',') + G.missionReady(m)).join('|');
    if (msig !== sigM) {
      sigM = msig; const top = mis.list.scrollTop; mis.list.innerHTML = '';
      if (!ms.length) mis.list.append(h('div', { class: 'mis-empty' }, 'Nenhuma missão agora ✨'));
      for (const m of ms) mis.list.append(missionChip(m, cur));
      mis.list.scrollTop = top; mis.arrows();
      const nReady = ms.filter((m) => G.missionReady(m)).length;
      mis.el.querySelector('.rail-head span').textContent = nReady ? `📜 Missões · ${nReady} pronta${nReady > 1 ? 's' : ''}!` : '📜 Missões';
      mis.el.classList.toggle('has-ready', !!nReady);
    }
  }
  return { el: wrap, refresh };
}
// as missões numa janela (antes ficavam numa barra que ocupava a tela)
function missionsModal(cur) {
  play('tap');
  modal((box, close) => {
    const ms = G.missions().slice().sort((a, b) => (G.missionReady(b) - G.missionReady(a)) || ((b.rid === cur) - (a.rid === cur)));
    box.append(h('h2', {}, '📜 Missões'), h('p', { class: 'muted' }, 'As prontas ficam em verde. Toque numa missão para entregar ou ver o que falta.'));
    const grid = h('div', { class: 'mis-grid' });
    if (!ms.length) grid.append(h('div', { class: 'mis-empty' }, 'Nenhuma missão agora ✨'));
    for (const m of ms) { const c = missionChip(m, cur); c.onclick = () => { close(); missionModal(m); }; grid.append(c); }
    box.append(grid, h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Fechar')));
  });
}
// trocar de fazendinha (e o mapa)
function farmsModal(cur) {
  play('tap');
  modal((box, close) => {
    box.append(h('h2', {}, '🏡 Fazendinhas'));
    const grid = h('div', { class: 'farm-grid' }); let shownLocked = false;
    for (const rr of REGIONS) {
      const open = S().regioes[rr.id].aberta; if (!open && shownLocked) continue;
      const fam = FAMILIES.find((f) => f.el === rr.el); const ready = open && G.amigosEm(rr.id).some((a) => a.bolsa?.length); const help = open && !S().regioes[rr.id].salvo;
      grid.append(h('button', { class: 'farm-card' + (rr.id === cur ? ' on' : '') + (open ? '' : ' locked'), style: `--c1:${ELEMENTS[rr.el].cores[0]};--c2:${ELEMENTS[rr.el].cores[1]}`, onclick: () => { play('tap'); close(); if (!open) return bridgeModal(rr); if (rr.id !== cur || screen !== 'fazenda') { farmRid = rr.id; go('fazenda'); } } },
        h('span', { class: 'rail-face' }, h('img', { src: thumb(fam.id * 3, { size: 96, silhouette: !open }), alt: '' })), h('b', {}, rr.nome), h('small', {}, open ? `${ELEMENTS[rr.el].icone} Nível ${G.farmLevel(rr.id)} · 🐾 ${G.amigosEm(rr.id).length}` : '🔒 Fechada'),
        ready ? h('i', { class: 'dot' }) : help ? h('i', { class: 'rail-help' }, '!') : null));
      if (!open) shownLocked = true;
    }
    box.append(grid, h('div', { class: 'actions' }, h('button', { class: 'btn blue', onclick: () => { close(); go('mapa'); } }, '🗺️ Mapa do Vale'), h('button', { class: 'btn ghost', onclick: close }, 'Fechar')));
  });
}
function missionModal(m) {
  play('tap');
  modal((box, close) => {
    const rows = G.missionRows(m); const ready = G.missionReady(m); const p = m.premio || {};
    const reg = m.rid ? REGIONS.find((x) => x.id === m.rid) : null;
    const desc = { fazenda: `Junte estes recursos para a fazendinha${reg ? ' ' + reg.nome : ''} subir de nível mais rápido.`, epoca: `Missão da época: troque pelos itens e ganhe um item especial que chama bichos de época na Forja!`,
      cocho: `Com mais bichos, ${BUILDINGS[m.obra]?.nome.toLowerCase()} precisa crescer para todos comerem e beberem bem${reg ? ' em ' + reg.nome : ''}.`, construir: `Os bichos de ${reg?.nome} precisam disto para trabalhar no ritmo certo. Use 🔨 Construir na fazendinha.`,
      evolucao: 'Ajude seu companheiro a juntar o que ele precisa. Depois é só usar o Cristal de Evolução na ficha dele!' }[m.tipo];
    if (m.tipo === 'evolucao') { const a = S().amigos.find((x) => x.uid === m.uid); if (a) box.append(h('img', { src: thumb(a.sp, { roupa: a.roupa, shiny: a.shiny, size: 160 }), style: 'width:120px' })); }
    else box.append(h('div', { class: 'big' }, m.icone));
    box.append(h('h2', {}, m.titulo), h('p', { class: 'muted' }, desc),
      h('div', { class: 'mis-big' }, ...rows.map((r) => h('div', { class: 'mis-item' + (r.ok ? ' ok' : '') }, h('span', { class: 'e' }, r.obra ? BUILDINGS[r.obra].icone : r.id === 'brilho' ? '🔷' : ITEMS[r.id].emoji), h('b', {}, r.obra ? BUILDINGS[r.obra].nome : `${Math.min(r.tem, r.n)}/${r.n}`), h('small', {}, r.obra ? (r.ok ? 'construído!' : 'construir') : ITEMS[r.id]?.nome || ''))),
        h('span', { class: 'mis-arrow' }, '➜'),
        h('div', { class: 'mis-prize' }, ...(m.tipo === 'evolucao' ? [h('span', {}, '🧬 Pode evoluir')] : []), ...Object.entries(p.itens || {}).map(([id, n]) => h('span', {}, `${id === 'brilho' ? '🔷' : ITEMS[id].emoji} ${n}× ${id === 'brilho' ? 'Cristal' : ITEMS[id].nome}`)), p.moedas ? h('span', {}, `🪙 ${p.moedas}`) : null, p.fxp ? h('span', {}, `🏡 +${p.fxp} da fazendinha`) : null, p.xp ? h('span', {}, `⭐ +${p.xp}`) : null)),
      h('div', { class: 'actions' },
        m.tipo === 'fazenda' ? h('button', { class: 'btn ghost small', onclick: () => { G.skipMission(m.id); play('pop'); close(); farmSync?.(); } }, '🔄 Trocar') : null,
        m.tipo === 'construir' && !ready ? h('button', { class: 'btn blue', onclick: () => { close(); if (screen === 'fazenda' && farmRid === m.rid) farmApi?.openBuild('sobrev'); else { farmRid = m.rid; go('fazenda'); setTimeout(() => farmApi?.openBuild('sobrev'), 400); } } }, '✏️ Ir construir') : null,
        h('button', { class: 'btn ghost', onclick: close }, 'Fechar'),
        h('button', { class: 'btn green' + (ready ? ' pointing' : ''), disabled: !ready, onclick: () => {
          const res = G.completeMission(m.id); if (!res) return; close(); play('fanfare'); farmApi?.farm.kidAct('comemorar', 1.2);
          modal((bx, cl) => {
            const e = res.efeito;
            bx.append(h('div', { class: 'big' }, '🎉'), h('h2', {}, 'Missão cumprida!'), h('p', {}, m.titulo),
              h('div', { class: 'req' }, ...Object.entries(res.itens || {}).map(([id, n]) => h('div', { class: 'r ok' }, `${id === 'brilho' ? '🔷' : ITEMS[id].emoji} +${n}`)), res.moedas ? h('div', { class: 'r ok' }, `🪙 +${res.moedas}`) : null, res.fxp ? h('div', { class: 'r ok' }, `🏡 +${res.fxp}`) : null),
              e?.tipo === 'evolucao' ? h('p', {}, `🧬 ${G.nomeDe(e.amigo)} está pronto para evoluir! Use o Cristal de Evolução na ficha dele.`) : null,
              h('div', { class: 'actions' }, e?.tipo === 'evolucao' ? h('button', { class: 'btn gold', onclick: () => { cl(); go('perfil', e.amigo.uid); } }, '👀 Ver ficha') : null, h('button', { class: 'btn', onclick: () => { cl(); farmSync?.(); } }, 'Oba!')));
          });
          flushNotices(); updateHud();
        } }, '🎁 Entregar')));
  });
}
function renderFazenda(sc, arg) {
  if (!S().regioes[farmRid]?.aberta) farmRid = 'floresta';
  const r = REGIONS.find((x) => x.id === farmRid); const g = S().regioes[r.id];
  const amigos = G.amigosEm(r.id); const tema = G.themeOn();
  $('#sky').style.background = `linear-gradient(180deg, ${r.ceu[0]} 0%, ${r.ceu[1]} 70%)`;
  const bagEmoji = (a) => (a.bolsa?.length ? ITEMS[a.bolsa[a.bolsa.length - 1]]?.emoji : '🎁');
  const farm = farmScene(r, {
    zonas: g.zonas, abriveis: G.expandOptions(r.id).map((k) => ({ key: k })), recursos: resourcesView(r), obras: obrasView(r.id),
    amigos: amigos.filter((a) => a.uid !== G.avatarPet()?.uid).map((a) => ({ uid: a.uid, spId: a.sp, shiny: a.shiny, roupa: a.roupa, arch: SPECIES[a.sp].arch, stage: SPECIES[a.sp].stage, bolsa: a.bolsa?.length || 0, emoji: bagEmoji(a) })),
    brilhos: g.brilhos, resgate: { salvo: g.salvo }, tema, kid: S().boneco, avatar: G.avatarPet(), noAvatar: G.playsDirect(), reveal: arg?.reveal, spawn: kidSpot[r.id],
    temaMortos: Object.keys(g.rec).filter((k) => k.startsWith('t:') && !G.themePropAlive(r.id, k)),
  });
  G.fillMissions(r.id);
  setScene(farm);
  // ---------- interface: o jogo fica livre; os botões ficam nos cantos, como nos jogos de fazendinha ----------
  // cima/esquerda: a fazendinha (toque para trocar) e os avisos · baixo/esquerda: missões e câmera
  // baixo/direita: 🔨 construir/editar/aumentar, 🐾 bichos e 🎒 pegar tudo (só quando tem algo)
  const info = h('div', { class: 'farm-info' });
  const workers = h('div', { class: 'workers' });
  const side = h('div', { class: 'farm-side' });
  const left = h('div', { class: 'farm-left' });
  const build = h('div', { class: 'build-panel', hidden: true });
  const camBox = h('div', { class: 'cam-ctrl', hidden: true },
    h('button', { title: 'Girar para a esquerda', onclick: () => { play('tap'); farm.rotateSmooth(-0.6); } }, '⟲'),
    h('button', { title: 'Girar para a direita', onclick: () => { play('tap'); farm.rotateSmooth(0.6); } }, '⟳'),
    h('button', { title: 'Ver de cima', onclick: () => { play('tap'); farm.tiltTo(1); } }, '⬇️', h('small', {}, 'cima')),
    h('button', { title: 'Ver de frente', onclick: () => { play('tap'); farm.tiltTo(0.15); } }, '➡️', h('small', {}, 'frente')),
    h('button', { title: 'Voltar para mim', onclick: () => { play('tap'); farm.recenter(); } }, '🎯'));
  sc.append(info, left, side, h('div', { class: 'grow passthru' }), workers, build, camBox);
  sc.classList.add('farm-screen'); const unclass = () => sc.classList.remove('farm-screen');
  const fab = (ico, label, cls, onclick, extra) => h('button', { class: 'fab ' + cls, onclick, title: label, 'aria-label': label }, h('span', { class: 'ico' }, ico), h('span', { class: 'lb' }, label), extra || null);
  const at = (e) => { const b = e.currentTarget.getBoundingClientRect(); return [b.left + b.width / 2, b.top]; };
  function hammerMenu(e) {
    play('tap'); const [x, y] = at(e); const st = G.expandState(r.id);
    actionMenu(x, y, { icon: '🔨', title: 'Construção', sub: `${r.nome} · nível ${G.farmLevel(r.id)}`, actions: [
      { ico: '🔨', label: 'Construir', on: () => openShop() }, { ico: '✏️', label: 'Editar', on: () => openEdit() },
      { ico: '🧱', label: st.ok ? 'Aumentar lote ✨' : 'Aumentar lote', on: () => { if (st.precisa) return farmLevelModal(r); const ab = G.expandOptions(r.id); toast('Toque num cadeado dourado 🔒✨', innerWidth / 2 - 60, innerHeight / 2); if (ab.length === 1) expandZoneModal(r, ab[0]); } }] });
  }
  function petsMenu(e) {
    play('tap'); const [x, y] = at(e); const am = G.amigosEm(r.id); const ready = am.reduce((t, a) => t + (a.bolsa?.length || 0), 0);
    actionMenu(x, y, { icon: '🐾', title: 'Bichos desta fazendinha', sub: `${am.length}/${G.farmSlots(r.id)} lugares`, actions: [
      { ico: '➕', label: 'Colocar bicho', on: () => pickAmigoModal(r) }, { ico: '🎒', label: ready ? `Pegar tudo (${ready})` : 'Nada para pegar', on: collectAll, disabled: !ready },
      { ico: '🛡️', label: 'Ver equipe', on: () => go('amigos') }] });
  }
  function drawUi() {
    info.innerHTML = ''; side.innerHTML = ''; workers.innerHTML = ''; left.innerHTML = '';
    const am = G.amigosEm(r.id); const ready = am.reduce((t, a) => t + (a.bolsa?.length || 0), 0);
    const fl = G.farmLevel(r.id), fx = G.farmXp(r.id), fn = G.farmXpNeed(fl); const cs = G.cochoState(r.id);
    const elsewhere = REGIONS.some((rr) => rr.id !== r.id && S().regioes[rr.id].aberta && G.amigosEm(rr.id).some((a) => a.bolsa?.length));
    // a fazendinha: nome (toca e troca), nível e lotes
    info.append(h('div', { class: 'farm-head' },
      h('button', { class: 'fh-name', style: `--c1:${ELEMENTS[r.el].cores[0]}`, onclick: () => farmsModal(r.id) }, h('span', { class: 'fh-el' }, ELEMENTS[r.el].icone), h('b', {}, r.nome), h('span', { class: 'fh-more' }, '▾'), elsewhere ? h('i', { class: 'dot' }) : null),
      h('button', { class: 'fh-lvl', title: 'Nível da fazendinha', onclick: () => farmLevelModal(r) }, h('span', { class: 'fh-star' }, String(fl)), h('span', { class: 'fbar' }, h('i', { style: `width:${fl >= G.FARM_MAX ? 100 : Math.min(100, fx / fn * 100)}%` })), h('small', {}, `🧱 ${g.zonas.length}/25 lotes · 🐾${am.length}/${G.farmSlots(r.id)}`))));
    // avisos: só ícones, o texto vem ao tocar
    const alerts = h('div', { class: 'farm-alerts' });
    const alert = (ico, txt, cls, on) => h('button', { class: 'alert-btn ' + cls, title: txt, onclick: on }, ico, h('span', {}, txt));
    if (G.isCold(r.id)) alerts.append(alert('🥶', 'Que frio! Construa uma fogueira', 'warn', () => openShop('sobrev')));
    if (am.length && !cs.ok) alerts.append(alert(cs.vazio ? '🧺' : cs.fome ? '🧺' : '💧', cs.vazio ? 'Cesta vazia' : cs.fome ? 'Falta o comedouro' : 'Falta o bebedouro', 'warn', () => { const m = G.missions().find((x) => x.rid === r.id && x.tipo === 'construir'); if (cs.vazio) return fillModal(r); if (m) missionModal(m); }));
    else if (cs.com) alerts.append(alert('🧺', `Cesta ${cs.comida}/${cs.cap}`, '', () => fillModal(r)));
    // manhã, tarde e noite: tocar pula para o próximo período
    { const dc = alert('', '', 'day', () => { play('tap'); farm.nextPeriod(); setTimeout(paintDay, 50); }); alerts.append(dc); paintDay(dc); }
    if (tema) alerts.append(alert(THEMES[tema].icone, THEMES[tema].nome, 'theme', () => themeModal(tema)));
    if (!g.salvo) alerts.append(h('button', { class: 'alert-btn sos', onclick: () => goNpc() }, h('img', { src: thumb(0, { npc: r.resgate, size: 96 }) }), h('span', {}, `Ajude ${r.resgate.quem}!`)));
    info.append(alerts);
    // os bichos trabalhando (a barrinha embaixo)
    for (const a of am) {
      const tk = G.taskOf(a); const ti = G.TASK_INFO[tk] || { icone: '💤', nome: 'Descansando' };
      const pr = a.task ? Math.min(1, (Date.now() - a.task.ini) / Math.max(1, a.task.fim - a.task.ini)) : 0;
      workers.append(h('button', { class: 'worker' + (tk === 'cheio' ? ' full' : a.task ? ' working' : ' idle'), style: `--p:${(pr * 100).toFixed(1)}%`, title: `${G.nomeDe(a)}: ${ti.nome}`, onclick: () => { const w = farm.walkers.find((x) => x.uid === a.uid); if (w) { const p = toScreen(w.c, w.c.userData.height); menuFor({ tipo: 'amigo', walker: w, obj: w.c }, p.x, p.y); } else amigoMiniModal(a); } }, h('img', { src: thumb(a.sp, { roupa: a.roupa, shiny: a.shiny, size: 96 }) }), h('span', {}, ti.icone), a.bolsa?.length ? h('i', { class: 'n' }, a.bolsa.length) : null));
    }
    // esquerda: missões e câmera
    const nReady = G.missions().filter((m) => G.missionReady(m)).length;
    left.append(fab('📜', 'Missões', 'mis' + (nReady ? ' ready' : ''), () => missionsModal(r.id), nReady ? h('i', { class: 'n' }, nReady) : null),
      fab('🎥', 'Câmera', 'cam' + (camBox.hidden ? '' : ' on'), () => { play('tap'); camBox.hidden = !camBox.hidden; drawUi(); }));
    // direita: pegar tudo (quando tem), bichos e o martelo
    const canBuild = Object.keys(BUILDINGS).some((id) => G.buildState(id, r.id).ok);
    const pets = fab('🐾', 'Bichos', 'green', petsMenu, am.length < G.farmSlots(r.id) && S().amigos.some((a) => !a.local) ? h('i', { class: 'n plus' }, '+') : null);
    if (S().tutorial === 2 && !am.length) pets.classList.add('pointing');
    const ham = fab('🔨', 'Construir', 'hammer' + (canBuild && S().tutorial >= 4 && !S().base.bancada ? ' pointing' : '') + (G.expandState(r.id).ok ? ' glow' : ''), hammerMenu);
    if (ready) side.append(fab('🎒', `Pegar ${ready}`, 'gold get', collectAll, h('i', { class: 'n' }, ready)));
    side.append(pets, ham);
  }
  // ---------- o personagem faz as coisas ----------
  const busy = () => farm.kidBusy;
  const say = (txt, obj, dy = 1) => { const p = obj ? toScreen(obj, dy) : { x: innerWidth / 2, y: innerHeight / 2 }; toast(txt, p.x, p.y); };
  const flyItems = (got, obj) => {
    const cnt = {}; for (const it of got) cnt[it] = (cnt[it] || 0) + 1;
    const p = obj?.isVector3 ? toScreenV(obj) : toScreen(obj || farm.kid, 1.2);
    toast(Object.entries(cnt).map(([id, n]) => `+${n} ${ITEMS[id].emoji}`).join(' '), p.x, p.y);
    Object.keys(cnt).forEach((id, i) => setTimeout(() => fly(ITEMS[id].emoji, p.x, p.y), i * 120));
  };
  const toScreenV = (v) => { const o = new farm.kid.constructor(); o.position.copy(v); farm.world.add(o); o.updateMatrixWorld(); const p = toScreen(o); farm.world.remove(o); return p; };
  function goNpc() {
    farm.walkTo(farm.npcPos.x, farm.npcPos.z, { stopAt: 1.2, onArrive: () => { if (!S().regioes[r.id].salvo) rescueModal(r, farm); else { play('heart'); farm.kidAct('acenar', 1.2); } } });
  }
  function gather(hit) {
    const res = hit.data; const acao = G.PLAYER_ACTION[res.tipo];
    if (!hit.vivo) { const st = g.rec[res.id]; say(`⏳ volta em ${fmtTime((st?.livre || 0) - Date.now())}`, hit.obj, 0.6); play('pop'); return; }
    farm.walkTo(res.x, res.z, { stopAt: res.r + 0.42, marker: false, onArrive: () => {
      const dur = { cortar: 2.6, minerar: 2.9, catar: 2.0 }[acao] * (G.tired() ? 1.6 : 1); hungry();
      kidTimer({ cortar: '🪓', minerar: '⛏️', catar: '🫐' }[acao], res.x, res.z, { cortar: 2.6, minerar: 1.7, catar: 1.4 }[acao], dur);
      farm.kidAct(acao, dur, () => { play(acao === 'minerar' ? 'anvil' : 'pop', 1); farm.popAt(new farm.kid.position.constructor(res.x, acao === 'cortar' ? 0.9 : 0.5, res.z), acao === 'cortar' ? ['#c9a06a', '#8a6a44'] : acao === 'minerar' ? ['#c0c8d8', '#ffd27a'] : ['#ff6a5a', '#8ee07a'], 8); },
        () => { farm.finishTimer('kid'); const out = G.playerGather(r.id, res.id); if (out.erro) { say(out.erro, farm.kid, 1.4); return; } farm.removeResource(res.id); play('collect'); flyItems(out.itens, farm.kid); if (out.cesta) setTimeout(() => say(`🧺 +${out.cesta} na cesta`, farm.kid, 1.9), 500); if (out.itens.length) farm.kidAct('comemorar', 0.5); if (out.presente) { play('fanfare'); farm.popAt(farm.kid.position.clone().setY(1.6), ['#ff5a8a', '#ffe066', '#ffffff'], 40); setTimeout(() => say(`🎁 Presente da árvore: ${Object.entries(out.presente).map(([k, n]) => ITEMS[k].emoji + ' +' + n).join(' ')}`, farm.kid, 2.6), 300); } flushNotices(); sync(); });
    } });
  }
  function plotAction(uid, want, crop) {
    const pos = farm.obraPos(uid); if (!pos) return;
    const c = G.plotState(r.id, uid); if (!c) return;
    if (c.por) { const who = S().amigos.find((a) => a.uid === c.por); say(`${who ? G.nomeDe(who) : 'Um companheiro'} está cuidando daqui`, farm.obraObj(uid), 1); return; }
    if (c.st === 'regado') { say(`🌱 crescendo… ${fmtTime(c.ate - Date.now())}`, farm.obraObj(uid), 1); return; }
    const acao = want || { vazio: 'plantar', semeado: 'regar', pronto: 'colher' }[c.st];
    if (acao === 'plantar' && !crop) return seedModal((id) => plotAction(uid, 'plantar', id));
    farm.walkTo(pos.x, pos.z, { stopAt: 1.05, marker: false, onArrive: () => {
      const dur = { plantar: 1.8, regar: 2.4, colher: 1.9 }[acao] * (G.tired() ? 1.6 : 1); hungry();
      kidTimer(acao === 'plantar' ? CROPS[crop].emoji : { regar: '💦', colher: '🧺' }[acao], pos.x, pos.z, 1.35, dur);
      let water = null;
      if (acao === 'regar') water = setInterval(() => { const tip = farm.kid.userData.ctrl.toolTip; if (tip) farm.popAt(tip, ['#8fd8ff', '#ffffff'], 4); }, 140);
      farm.kidAct(acao, dur, () => { if (acao !== 'regar') { play('pop'); farm.popAt(pos.clone().setY(0.3), acao === 'plantar' ? ['#d9b070', '#8ee07a'] : ['#ff6a5a', '#8ee07a'], 8); } }, () => {
        clearInterval(water); farm.finishTimer('kid');
        if (acao === 'plantar' && G.playerPlant(r.id, uid, crop)) { play('drop'); say(`${CROPS[crop].emoji} ${CROPS[crop].nome} plantado!`, farm.obraObj(uid), 0.8); }
        if (acao === 'regar' && G.playerWater(r.id, uid)) { play('splash'); say('💦 Regado!', farm.obraObj(uid), 0.8); }
        if (acao === 'colher') { const had = G.cochoState(r.id).comida; const n = G.harvestPlot(r.id, uid); if (n) { play('collect'); flyItems(Array(n).fill(G.lastHarvest), farm.kid); const inB = G.cochoState(r.id).comida - had; if (inB > 0) setTimeout(() => say(`🧺 +${inB} na cesta`, farm.kid, 1.9), 500); farm.kidAct('comemorar', 0.5); } }
        flushNotices(); sync();
      });
    } });
  }
  function petAction(w) {
    farm.walkTo(w.c.position.x, w.c.position.z, { follow: () => farm.walkerPos(w.uid), stopAt: w.r + 0.55, marker: false, onArrive: () => {
      const a = S().amigos.find((x) => x.uid === w.uid); if (!a) return;
      const pp = farm.walkerPos(w.uid); if (pp) { farm.kid.rotation.y = Math.atan2(pp.x - farm.kid.position.x, pp.z - farm.kid.position.z); }
      farm.kidAct('carinho', 1.6, null, () => { farm.petHappy(a.uid); if (G.pet(a)) { play('heart'); say('💕 +3', farm.kid, 1.3); } else { play('heart'); say('💕', farm.kid, 1.3); } sync(); });
    } });
  }
  function obraAction(hit) {
    const pos = farm.obraPos(hit.uid); const B = BUILDINGS[hit.obra];
    if (hit.obra === 'canteiro') return plotAction(hit.uid);
    farm.walkTo(pos.x, pos.z, { stopAt: B.r + 0.45, marker: false, onArrive: () => {
      if (hit.obra === 'bancada') bancadaModal(r);
      else if (hit.obra === 'forno') fornoModal(r);
      else { play('heart'); farm.kidAct(hit.obra === 'banco' || hit.obra === 'balanco' ? 'comemorar' : 'acenar', 1.1); say(`${B.icone} ${B.nome}`, hit.obj, 1.5); }
    } });
  }
  // relógio em cima do que o personagem está fazendo
  function kidTimer(icon, x, z, y, dur) { const t0 = Date.now(); farm.setTimer('kid', { x, y, z, ini: t0, fim: t0 + dur * 1000, icon }); }
  // ---------- dar ordens aos bichos ----------
  function targetPos(tipo, alvo) {
    const c = G.COMMANDS.find((x) => x.tipo === tipo);
    if (c?.res) { const q = G.resourcesOf(r.id).find((x) => x.id === alvo); return q ? { x: q.x, z: q.z } : null; }
    if (c?.plot) { const q = G.obrasOf(r.id).find((x) => x.uid === alvo); return q ? { x: q.x, z: q.z } : null; }
    if (tipo === 'fundir') { const q = G.obrasOf(r.id).find((x) => x.tipo === 'forno'); return q ? { x: q.x, z: q.z } : null; }
    return null;
  }
  // pegar o que os bichos acharam explorando
  function collectFrom(a) { const got = G.collect(a); if (!got.length) return; play('collect'); farm.setAmigoBubbles(a.uid, 0); farm.petHappy(a.uid); const p = farm.walkerPos(a.uid); flyItems(got, p ? p.clone().setY(1.2) : farm.kid); if (S().tutorial === 3) { S().tutorial = 4; updateGuide(); } flushNotices(); updateHud(); }
  function collectAll() { let i = 0; for (const w of farm.walkers) { const a = S().amigos.find((x) => x.uid === w.uid); if (a?.bolsa?.length) setTimeout(() => { collectFrom(a); sync(); }, 160 * i++); } if (i) farm.kidAct('pegar', 0.9); }
  function orderPet(a, tipo, alvo = null) {
    if (alvo == null) { // o alvo livre mais perto do bicho
      const pp = farm.walkerPos(a.uid); const alvos = G.commandTargets(r.id, tipo);
      let best = alvos[0], bd = 1e9; if (pp) for (const id of alvos) { const q = targetPos(tipo, id); if (!q) continue; const d = Math.hypot(q.x - pp.x, q.z - pp.z); if (d < bd) { bd = d; best = id; } }
      alvo = best;
    }
    if (!G.commandPet(a, tipo, alvo)) { play('sad'); say('Agora não dá 😕'); return false; }
    const c = G.COMMANDS.find((x) => x.tipo === tipo); play('pop'); farm.petHappy(a.uid);
    const pp = farm.walkerPos(a.uid); if (pp) { const p = toScreenV(pp.clone().setY(1.2)); toast(`${c.icone} Já vou!`, p.x, p.y); }
    if (S().tutorial === 3) { S().tutorial = 4; updateGuide(); }
    sync(); return true;
  }
  // quem pode ir fazer esta tarefa neste alvo (bicho livre com a habilidade)
  function helpersFor(tipo, alvo) { return G.amigosEm(r.id).filter((a) => !a.task && G.petCommands(a).some((c) => c.tipo === tipo && c.alvos.includes(alvo))); }
  const helperActs = (tipo, alvo, A) => helpersFor(tipo, alvo).slice(0, 2).map((a) => A(h('img', { src: thumb(a.sp, { roupa: a.roupa, shiny: a.shiny, size: 64 }), class: 'am-pet' }), `Mandar ${G.nomeDe(a)}`, () => orderPet(a, tipo, alvo)));
  // ---------- o mini menu de ações ----------
  function menuFor(hit, x, y) {
    const t = hit.tipo; const now = Date.now();
    const A = (ico, label, on, dis, hint) => ({ ico, label, on, disabled: !!dis, hint });
    if (t === 'eu') return actionMenu(x, y, { icon: h('img', { src: meThumb(64) }), title: meName(), sub: `Nível ${S().nivel} · 🍗 energia ${Math.round(G.energy())}/100`, actions: [A('🍽️', 'Comer', () => eatModal()), A('👤', 'Mudar visual', () => go('boneco', { back: 'fazenda' })), A('👋', 'Acenar', () => { play('heart'); farm.kidAct('acenar', 1.4); }), A('💃', 'Dançar', () => { play('fanfare'); farm.kidAct('comemorar', 2.4); })] });
    if (t === 'recurso') {
      const res = hit.data; const acao = G.PLAYER_ACTION[res.tipo]; const st = g.rec[res.id]; const vivo = hit.vivo;
      const vv = resVariant(r.el, res.tipo, res.id); const info = [...RES_INFO[vv]]; if (vv === res.tipo && RES_EL_NAME[r.el]?.[res.tipo]) info[1] = RES_EL_NAME[r.el][res.tipo];
      const busyBy = st?.por ? S().amigos.find((q) => q.uid === st.por) : null;
      return actionMenu(x, y, { icon: info[0], title: info[1], sub: busyBy ? `🐾 ${G.nomeDe(busyBy)} está trabalhando aqui` : vivo ? info[2] : `⏳ Volta em ${fmtTime((st?.livre || 0) - now)}`, actions: [A(info[3], info[4], () => gather(hit), !vivo, vivo ? '' : 'Está crescendo'), ...(vivo && !busyBy ? helperActs(acao, res.id, A) : [])] });
    }
    if (t === 'obra') {
      const o = G.obrasOf(r.id).find((q) => q.uid === hit.uid); const B = BUILDINGS[o.tipo]; const mover = A('✋', 'Mover', () => moveObraStart(o.uid));
      if (o.tipo === 'canteiro') {
        const cp = G.cropOf(o); const what = o.st === 'vazio' ? '' : `${cp.emoji} ${cp.nome} · `;
        const sub = o.por ? '🐾 Um companheiro está cuidando' : what + { vazio: 'Vazio: escolha o que plantar', semeado: 'Semente na terra: precisa regar', regado: `${(o.ate - now) / (o.ate - (o.ini ?? o.ate - G.GROW_TIME)) > 0.75 ? 'Brotinho' : 'Crescendo'}… ${fmtTime(o.ate - now)}`, pronto: 'Pronto para colher!' }[o.st];
        const pt = { vazio: 'semear', semeado: 'regar', pronto: 'colher' }[o.st];
        return actionMenu(x, y, { icon: o.st === 'vazio' ? '🌱' : G.cropOf(o).emoji, title: 'Canteiro', sub, actions: [A('🌰', 'Plantar', () => plotAction(o.uid, 'plantar'), o.st !== 'vazio' || o.por), A('💦', 'Regar', () => plotAction(o.uid, 'regar'), o.st !== 'semeado' || o.por), A('🧺', 'Colher', () => plotAction(o.uid, 'colher'), o.st !== 'pronto' || o.por), ...(pt && !o.por ? helperActs(pt, o.uid, A) : []), mover] });
      }
      if (o.tipo === 'fogueira' || o.tipo === 'fogao') return actionMenu(x, y, { icon: B.icone, title: B.nome, sub: o.tipo === 'fogueira' ? (G.isCold(r.id) ? 'Esquenta todo mundo!' : 'Comida simples e quentinha') : 'Comida caprichada', actions: [A('🍳', 'Cozinhar', () => walkToObra(o, () => cookModal(r, o.tipo))), A('🔥', 'Esquentar as mãos', () => walkToObra(o, () => { play('heart'); farm.kidAct('carinho', 1.6); say('😊 Quentinho!', farm.kid, 1.4); })), mover] });
      if (o.tipo === 'comedouro') {
        const cs = G.cochoState(r.id); const list = Object.entries(cs.itens).map(([id, n]) => `${n}${ITEMS[id].emoji}`).join(' ');
        return actionMenu(x, y, { icon: B.icone, title: `Cesta de comida · ${cs.comida}/${cs.cap}`, sub: cs.comida ? `${list} · ${cs.pets} bicho${cs.pets === 1 ? '' : 's'} comendo daqui` : 'Vazia: colha frutas e cozinhe, a comida vem para cá sozinha', actions: [
          A('👀', 'Ver comida', () => fillModal(r)), A('🍽️', 'Comer daqui', () => eatModal(), !cs.comida), A('🐾', 'Chamar bichos', () => { for (const w of farm.walkers) farm.petHappy(w.uid); play('heart'); say('🧺 Hora do lanche!'); }), mover] });
      }
      if (o.tipo === 'bebedouro') return actionMenu(x, y, { icon: B.icone, title: 'Barril de água', sub: 'Água fresquinha para todos os bichos daqui', actions: [A('💧', 'Beber água', () => walkToObra(o, () => { play('splash'); farm.kidAct('carinho', 1.2); say('😋 Que geladinha!', farm.kid, 1.4); })), A('🐾', 'Chamar bichos', () => { for (const w of farm.walkers) farm.petHappy(w.uid); play('heart'); say('💧 Água fresquinha!'); }), mover] });
      const acts = [];
      if (o.tipo === 'bancada') acts.push(A('🛠️', 'Fabricar', () => walkToObra(o, () => bancadaModal(r))));
      if (o.tipo === 'forno') acts.push(A('🏭', 'Abrir o forno', () => walkToObra(o, () => fornoModal())));
      if (o.tipo === 'banco' || o.tipo === 'balanco') acts.push(A('😊', 'Brincar', () => walkToObra(o, () => { play('heart'); farm.kidAct('comemorar', 1.6); })));
      acts.push(mover);
      acts.push(A('📦', 'Guardar', () => { if (G.storeObra(r.id, o.uid)) { play('pop'); farm.setObras(obrasView(r.id)); say('📦 Guardado! Coloque de novo pelo ✏️ Editar'); flushNotices(); } }));
      return actionMenu(x, y, { icon: B.icone, title: B.nome, sub: B.desc, actions: acts });
    }
    if (t === 'amigo' || t === 'bolha') {
      const w = hit.walker; const a = S().amigos.find((q) => q.uid === w.uid); if (!a) return;
      const tk = G.taskOf(a); const ti = G.TASK_INFO[tk] || { icone: '💤', nome: 'Esperando uma ordem' };
      const food = G.has('racao') ? 'racao' : G.has('fruta') ? 'fruta' : null;
      const m = G.missions().find((q) => q.tipo === 'evolucao' && q.uid === a.uid);
      const ordered = a.task && !a.task.auto; const ex = G.explores(a);
      const cmds = ordered ? [A('✋', 'Parar', () => { G.stopPet(a); play('pop'); sync(); })] : G.petCommands(a).filter((c) => c.ok).map((c) => A(c.icone, c.nome, () => orderPet(a, c.tipo)));
      if (a.bolsa?.length) cmds.unshift(A('🎒', `Pegar (${a.bolsa.length})`, () => { collectFrom(a); sync(); }));
      cmds.push(A('🔎', ex ? 'Explorar: ligado ✓' : 'Explorar: desligado', () => { const on = G.setExplore(a, !ex); play(on ? 'pop' : 'tap'); const pp = farm.walkerPos(a.uid); if (pp) { const q = toScreenV(pp.clone().setY(1.2)); toast(on ? '🔎 Vou explorar!' : '💤 Vou descansar', q.x, q.y); } sync(); }));
      return actionMenu(x, y, { icon: h('img', { src: thumb(a.sp, { roupa: a.roupa, shiny: a.shiny, size: 96 }) }), title: G.nomeDe(a), sub: ordered ? `${ti.icone} ${ti.nome} · falta ${fmtTime(a.task.fim - now)}` : a.task ? `🔎 Explorando · bolsa ${a.bolsa?.length || 0}/${G.bagCap(a)}` : tk === 'cheio' ? '🎒 Bolsa cheia!' : `Nv ${a.nivel} · descansando`, actions: [
        ...cmds,
        A('💕', 'Carinho', () => petAction(w)), A(food === 'racao' ? '🥗' : '🍎', food ? `Dar ${ITEMS[food].nome.toLowerCase()}` : 'Sem comida', () => { if (G.feed(a, food)) { play('heart'); farm.petHappy(a.uid); say('😋 +xp', farm.kid, 1.4); updateHud(); } }, !food),
        ...(m ? [A('🧬', 'Missão de evoluir', () => missionModal(m))] : []), A('📋', 'Ficha', () => go('perfil', a.uid)), A('🏠', 'Descansar', () => { G.placeAmigo(a, null); go('fazenda'); })] });
    }
    if (t === 'lagoa') {
      const ok = G.canFishIn(r.id); const ready = G.pondReady(r.id, hit.key); const st = g.rec[G.pondKey(hit.key)];
      return actionMenu(x, y, { icon: ok ? '🎣' : '🌋', title: ok ? 'Lagoinha' : 'Lagoa de lava', sub: !ok ? 'Quente demais para pescar!' : ready ? 'Peixes, camarões e surpresas!' : `🐟 Os peixes voltam em ${fmtTime((st?.livre || 0) - now)}`, actions: [A('🎣', 'Pescar', () => goFish(hit), !ok || !ready, ready ? '' : 'Os peixes fugiram por um tempinho')] });
    }
    if (t === 'brilho') return actionMenu(x, y, { icon: '✨', title: 'Brilho', sub: 'Um item escondido!', actions: [A('✨', 'Pegar', () => pickSparkle(hit.obj))] });
    if (t === 'epoca') return actionMenu(x, y, { icon: THEMES[tema].icone, title: `Presente de ${THEMES[tema].nome}`, sub: `Dá ${ITEMS[THEME_ITEM[tema]].emoji} ${ITEMS[THEME_ITEM[tema]].nome}`, actions: [A('🎁', 'Pegar', () => pickTheme(hit.id))] });
    if (t === 'npc') return actionMenu(x, y, { icon: h('img', { src: thumb(0, { npc: r.resgate, size: 96 }) }), title: r.resgate.quem, sub: g.salvo ? 'Seu amigo' : 'Precisa de ajuda!', actions: [A(g.salvo ? '💬' : '🦸', g.salvo ? 'Conversar' : 'Ajudar', () => goNpc())] });
  }
  let hungryT = 0;
  function hungry() { if (G.tired() && Date.now() - hungryT > 15000) { hungryT = Date.now(); say('😮‍💨 Estou com fome! Toque em mim e escolha Comer 🍢', farm.kid, 1.6); } }
  function walkToObra(o, then) { farm.walkTo(o.x, o.z, { stopAt: BUILDINGS[o.tipo].r + 0.45, marker: false, onArrive: then }); }
  function moveObraStart(uid) { const o = G.obrasOf(r.id).find((q) => q.uid === uid); openEdit(catOf(BUILDINGS[o.tipo])); selectObra(o); }
  // pescar: a boia cai na água, espera o peixe e, quando afundar, toque em PUXAR!
  let fishing = false;
  function goFish(hit) {
    if (fishing) return; fishing = true;
    const a = Math.atan2(farm.kidPos.x - hit.x, farm.kidPos.z - hit.z); const bx = hit.x + Math.sin(a) * hit.r * 0.35, bz = hit.z + Math.cos(a) * hit.r * 0.35;
    farm.walkTo(hit.x + Math.sin(a) * (hit.r + 0.4), hit.z + Math.cos(a) * (hit.r + 0.4), { stopAt: 0.2, marker: false, face: [hit.x, hit.z], onArrive: () => {
      play('splash'); farm.setBobber(bx, bz, 'espera'); const wait = 1800 + Math.random() * 2200; kidTimer('🎣', bx, bz, 0.9, wait / 1000); farm.kidAct('regar', wait / 1000 + 2);
      say('🎣 Esperando o peixe…', null);
      setTimeout(() => {
        farm.clearTimer('kid'); farm.setBobber(bx, bz, 'fisgou'); play('pop');
        let done = false;
        const btn = h('button', { class: 'pull-btn', onpointerdown: (e) => { e.stopPropagation(); finish(true); } }, '🎣 PUXAR!');
        document.body.append(btn);
        const finish = (fisgou) => {
          if (done) return; done = true; btn.remove(); farm.setBobber(0, 0, null); farm.kid.userData.ctrl.stop?.(); fishing = false;
          const res = G.fish(r.id, hit.key, fisgou);
          if (!res) return;
          if (res.item === 'bota') { play('sad'); say(fisgou ? '👢 Era só uma bota velha! (+2 🪙)' : '💨 O peixe escapou… e veio uma bota! (+2 🪙)'); }
          else { play('collect'); farm.kidAct('comemorar', 0.8); say(`${ITEMS[res.item].emoji} Pegou ${res.n > 1 ? res.n + '× ' : ''}${ITEMS[res.item].nome}!`); }
          flyItems(Array(res.n).fill(res.item), new farm.kid.position.constructor(bx, 0.6, bz)); flushNotices(); updateHud(); sync();
        };
        setTimeout(() => finish(false), 1500);
      }, wait);
    } });
  }
  function pickSparkle(obj) { farm.walkTo(obj.position.x, obj.position.z, { stopAt: 0.5, marker: false, onArrive: () => farm.kidAct('catar', 0.7, null, () => { if (!obj.parent) return; const item = G.collectSparkle(r.id); if (!item) return; play('coin'); farm.popAt(obj, '#fff3a0'); farm.setSparkles(S().regioes[r.id].brilhos); lastSpark = S().regioes[r.id].brilhos; flyItems([item], farm.kid); flushNotices(); }) }); }
  // ---------- mais coisas para fazer no mapa (rodada 24) ----------
  let race = null;
  function syncExtras() {
    const t = G.treasure(r.id); const has = farm.extraList();
    for (const e of has) if ((e.kind === 'x' && e.id !== 'x' + t?.id) || (e.kind === 'bandeira' && race)) farm.removeExtra(e.id);
    if (t) farm.setExtra('x' + t.id, 'x', t.x, t.z);
    const f = race ? null : G.raceFlag(r.id); if (f) farm.setExtra('bandeira', 'bandeira', f.x, f.z); else farm.removeExtra('bandeira');
  }
  function touchExtra(hit) {
    if (hit.kind === 'estrela') { if (!race?.ini) return; play('tap'); farm.walkTo(hit.x, hit.z); return; }
    if (hit.kind === 'bandeira') { play('pop'); return raceModal(); }
    if (race) { farm.walkTo(hit.x, hit.z); return; }
    play('tap');
    if (hit.kind === 'fruta') farm.walkTo(hit.x, hit.z, { stopAt: 0.5, onArrive: () => farm.kidAct('catar', 0.6, null, () => { if (!farm.extraList().some((e) => e.id === hit.id)) return; farm.removeExtra(hit.id, true); play('collect'); flyItems([G.pickFallen(r.id)], farm.kid); updateHud(); flushNotices(); }) });
    if (hit.kind === 'x') farm.walkTo(hit.x, hit.z, { stopAt: 0.9, onArrive: () => {
      if (G.tired()) { play('sad'); say('😴 Cansado! Coma algo 🍽️', farm.kid, 1.4); return; }
      let n = 0; const cava = () => farm.kidAct('minerar', 0.9, () => { play('anvil', 1); farm.popAt(farm.kid.position.clone().set(hit.x, 0.3, hit.z), ['#c9a06a', '#8a6a44', '#ffd27a'], 12); }, () => {
        if (++n < 3) return cava();
        const out = G.digTreasure(r.id); if (out.erro) { say(out.erro, farm.kid, 1.4); return; }
        farm.removeExtra(hit.id, true); play('fanfare'); farm.popAt(farm.kid.position.clone().set(hit.x, 0.8, hit.z), ['#ffd25a', '#fff3a0', '#ffffff'], 50); flyItems(out.itens, farm.kid); say(`💰 Tesouro! +${out.moedas} moedas`, farm.kid, 1.8); farm.kidAct('comemorar', 1); updateHud(); flushNotices(); sync();
      }); cava(); } });
  }
  function raceModal() {
    const m = g.corrida?.melhor;
    modal((box, close) => box.append(h('div', { class: 'big' }, '🏁⭐'), h('h2', {}, 'Corrida das Estrelas'), h('p', {}, 'Corra e pegue todas as estrelas antes do tempo acabar! Toque nas estrelas para correr até elas.'), h('p', { class: 'muted' }, m ? `Seu recorde aqui: ${m} segundos` : 'Pegando todas, você ganha 2 🥏 Discos Estrelados!'),
      h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Agora não'), h('button', { class: 'btn green', onclick: () => { close(); startRace(); } }, '🏃 Começar!'))));
  }
  function startRace() {
    const f = G.raceFlag(r.id); if (!f || race) return; const P = G.racePath(r.id, f.x, f.z); if (P.pts.length < 4) { say('🏁 Abra mais um lote para ter espaço para correr!'); return; }
    if (G.playsDirect()) { P.tempo = Math.round(P.tempo * 0.6); farm.lookTo(f.x, f.z); }
    race = { n: 0, total: P.pts.length, ini: 0, left: P.tempo }; closeMenu(); syncExtras(); P.pts.forEach((p, i) => farm.setExtra('e' + i, 'estrela', p.x, p.z));
    const num = h('b', {}, `⭐ 0/${race.total}`), clock = h('span', {}, `⏱️ ${P.tempo}`), bar = h('i', { style: 'width:100%' }); const hud = race.hud = h('div', { class: 'race-hud' }, num, clock, h('div', { class: 'race-bar' }, bar)); document.body.append(hud);
    race.paint = () => { num.textContent = `⭐ ${race.n}/${race.total}`; };
    if (Math.hypot(farm.kidPos.x - f.x, farm.kidPos.z - f.z) > 1.2) farm.walkTo(f.x, f.z);
    let c = 3; const tick = () => { if (!race) return; if (c > 0) { play('tap'); clock.textContent = `${c}…`; c--; race.iv = setTimeout(tick, 700); return; } play('fanfare'); clock.textContent = 'JÁ!'; race.ini = performance.now(); race.iv = setInterval(() => { const left = P.tempo - (performance.now() - race.ini) / 1000; clock.textContent = `⏱️ ${Math.max(0, Math.ceil(left))}`; bar.style.width = Math.max(0, left / P.tempo * 100) + '%'; hud.classList.toggle('hurry', left < 6); if (left <= 0) endRace(); }, 150); }; tick();
  }
  function stopRace() { if (!race) return; clearTimeout(race.iv); clearInterval(race.iv); race.hud.remove(); race = null; }
  function endRace() {
    if (!race) return; const { n, total, ini } = race; const secs = ini ? Math.round((performance.now() - ini) / 100) / 10 : 0; stopRace();
    for (const e of farm.extraList()) if (e.kind === 'estrela') farm.removeExtra(e.id);
    const out = G.finishRace(r.id, n, total, secs); play(out.tudo ? 'fanfare' : 'pop'); farm.kidAct(out.tudo ? 'comemorar' : 'acenar', 1.4); updateHud();
    modal((box, close) => box.append(h('div', { class: 'big' }, out.tudo ? '🏆⭐' : '⭐'), h('h2', {}, out.tudo ? 'Pegou todas!' : `Você pegou ${n} de ${total}!`), out.recorde ? h('p', {}, h('b', {}, `🎉 Novo recorde: ${secs} segundos!`)) : h('p', {}, out.tudo ? `Tempo: ${secs} segundos. Recorde: ${out.melhor}` : 'Quase! Tente de novo daqui a pouquinho.'),
      h('p', { class: 'muted' }, `Ganhou ${out.moedas} moedas${out.itens.length ? ` e ${out.itens.length} 🥏` : ''}. A bandeira volta em 3 minutos.`), h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => { close(); flushNotices(); sync(); } }, 'Oba!'))));
  }
  farm.onStar = () => { if (!race) return; race.n++; race.paint(); play('coin'); { const k = farm.kidPos; const nx = farm.extraList().filter((e) => e.kind === 'estrela').sort((a, b) => Math.hypot(a.x - k.x, a.z - k.z) - Math.hypot(b.x - k.x, b.z - k.z))[0]; if (nx) farm.lookTo((nx.x * 2 + k.x) / 3, (nx.z * 2 + k.z) / 3); } if (race.n >= race.total) endRace(); };
  farm.onWildEat = (id) => { B.fedWild(r.id, id); play('pop'); };
  function pickTheme(id) { const p = farm.themePos(id); if (!p) return; farm.walkTo(p.x, p.z, { stopAt: 0.6, marker: false, onArrive: () => farm.kidAct('catar', 1.0, null, () => { const got = G.collectThemeProp(r.id, id); if (!got) return; play('fanfare'); farm.takeThemeProp(id); flyItems(got, farm.kid); flushNotices(); sync(); }) }); }
  // ---------- modo edição (mover, girar e guardar o que já é seu) e modo construir (fazer coisa nova) ----------
  // nos dois a fazendinha fica livre: some a barra de baixo, as laterais e os avisos; só fica o inventário embaixo
  let bm = null; // { tipo, x, z, rot, mover?: uid, fromStore?: true, buy?: true }
  let editTab = 'sobrev', mode = null, objDrag = null;
  const CATS = [['sobrev', '🏕️', 'Sobrevivência'], ['oficina', '🛠️', 'Oficina'], ['enfeite', '🌷', 'Decoração'], ...(tema ? [['epoca', THEMES[tema].icone, `${THEMES[tema].nome}`]] : [])];
  const catOf = (B) => (B.surv ? 'sobrev' : B.cat === 'util' ? 'oficina' : B.tema || B.cat === 'epoca' ? 'epoca' : 'enfeite');
  const forbidden = () => [...G.resourcesOf(r.id).map((x) => ({ x: x.x, z: x.z, r: x.r })), { x: farm.npcPos.x, z: farm.npcPos.z, r: 1.4 }, ...pondsOf(r.id, S().regioes[r.id].zonas)];
  const placeBar = h('div', { class: 'place-float', hidden: true }); sc.append(placeBar);
  function setMode(m) {
    mode = m; document.body.classList.toggle('farm-editing', !!m); closeMenu();
    build.hidden = m !== 'edit'; side.hidden = !!m; workers.hidden = !!m;
    farm.setEditMode(!!m, m ? forbidden() : []);
    if (!m) { if (bm?.mover) farm.showObra(bm.mover); bm = null; objDrag = null; farm.setGhost(null); placeBar.hidden = true; }
  }
  function openBuild(tab) { openShop(tab); }
  function openEdit(tab) { play('tap'); if (tab) editTab = tab; if (bm?.mover) farm.showObra(bm.mover); bm = null; farm.setGhost(null); setMode('edit'); drawBuild(); drawPlace(); }
  function closeBuild() { setMode(null); }
  const placeOk = () => (bm.mover ? G.canPlace(r.id, bm.tipo, bm.x, bm.z, bm.mover) : G.canPlace(r.id, bm.tipo, bm.x, bm.z));
  function updateGhost() { if (!bm) return; const ok = placeOk(); farm.setGhost(bm.tipo, bm.x, bm.z, bm.rot, ok.ok); const t = placeBar.querySelector('.place-state'); if (t) { t.className = 'place-state ' + (ok.ok ? 'ok-txt' : 'bad-txt'); t.textContent = ok.ok ? '✅ Lugar livre — arraste ou toque no chão' : `⛔ ${ok.motivo}`; } const c = placeBar.querySelector('.place-go'); if (c) c.disabled = !ok.ok; }
  function selectObra(o) { if (bm?.mover && bm.mover !== o.uid) farm.showObra(bm.mover); bm = { tipo: o.tipo, x: o.x, z: o.z, rot: o.rot || 0, mover: o.uid }; farm.hideObra(o.uid); drawPlace(); drawBuild(); }
  function spotNear(id) { const f = farm.kidPos; const a = farm.camAng; const x = f.x - Math.sin(a) * 2.4, z = f.z - Math.cos(a) * 2.4; return G.findSpot(r.id, id, x, z) || [x, z]; }
  function newPlacement(id, how) { if (bm?.mover) farm.showObra(bm.mover); const sp = spotNear(id); bm = { tipo: id, x: sp[0], z: sp[1], rot: 0, [how]: true }; drawPlace(); drawBuild(); }
  // a barrinha flutuante do que está selecionado: girar, guardar, confirmar, cancelar
  function drawPlace() {
    placeBar.innerHTML = ''; placeBar.hidden = !bm;
    if (!mode) return;
    if (!bm) { if (mode === 'edit') placeBar.hidden = true; return; }
    const B = BUILDINGS[bm.tipo]; const ok = placeOk();
    const go = bm.buy ? '🔨 Construir aqui' : bm.fromStore ? '✔ Colocar' : '✔ Deixar aqui';
    placeBar.append(...[h('div', { class: 'place-what' }, h('span', { class: 'ci' }, B.icone), h('div', {}, h('b', {}, B.nome), h('div', { class: 'place-state ' + (ok.ok ? 'ok-txt' : 'bad-txt') }, ok.ok ? '✅ Lugar livre — arraste ou toque no chão' : `⛔ ${ok.motivo}`))),
      h('button', { class: 'pf-btn', title: 'Girar', onclick: () => { bm.rot = (bm.rot + Math.PI / 4) % (Math.PI * 2); play('tap'); updateGhost(); } }, '↻', h('small', {}, 'Girar')),
      bm.mover ? h('button', { class: 'pf-btn', title: 'Guardar no inventário', onclick: () => { const uid = bm.mover; bm = null; farm.setGhost(null); if (G.storeObra(r.id, uid)) { play('pop'); farm.setObras(obrasView(r.id)); say('📦 Guardado no inventário!'); flushNotices(); } drawPlace(); drawBuild(); } }, '📦', h('small', {}, 'Guardar')) : null,
      h('button', { class: 'pf-btn go place-go', disabled: !ok.ok, onclick: confirmPlace }, go),
      h('button', { class: 'pf-btn x', title: 'Cancelar', onclick: () => { if (bm?.mover) farm.showObra(bm.mover); const buy = bm?.buy; bm = null; farm.setGhost(null); play('tap'); if (buy) setMode(null); else { drawPlace(); drawBuild(); } } }, '✖')].filter(Boolean));
    updateGhost();
  }
  // o inventário do modo edição: ícones por categoria (o que está colocado aqui e o que está guardado)
  function drawBuild() {
    if (mode !== 'edit') return;
    const keep = build.querySelector('.inv-items')?.scrollLeft || 0;
    build.innerHTML = '';
    const cats = h('div', { class: 'inv-cats' }, ...CATS.map(([k, ico, label]) => h('button', { class: 'inv-cat' + (editTab === k ? ' on' : ''), title: label, onclick: () => { editTab = k; play('tap'); drawBuild(); } }, h('span', {}, ico), h('small', {}, label))));
    const items = h('div', { class: 'inv-items' });
    let any = false;
    for (const [id, B] of Object.entries(BUILDINGS)) {
      if (catOf(B) !== editTab) continue;
      const here = G.obrasOf(r.id).filter((o) => o.tipo === id); const st = G.stored(id);
      if (!here.length && !st) continue; any = true;
      const sel = bm?.tipo === id;
      items.append(h('button', { class: 'inv-card' + (sel ? ' sel' : ''), onclick: () => {
        play('tap');
        if (st > 0 && !(bm?.mover && bm.tipo === id)) { if (B.cocho && here.length) { say('Só cabe um por fazendinha'); return; } return newPlacement(id, 'fromStore'); }
        const i = bm?.mover ? (here.findIndex((o) => o.uid === bm.mover) + 1) % here.length : 0; selectObra(here[i]);
      } }, h('span', { class: 'ci' }, B.icone), h('b', {}, B.nome), st ? h('i', { class: 'inv-n store' }, `📦 ${st}`) : null, here.length ? h('i', { class: 'inv-n here' }, `✔ ${here.length}`) : null));
    }
    if (!any) items.append(h('div', { class: 'inv-empty' }, 'Nada desta categoria ainda.'));
    items.append(h('button', { class: 'inv-card shop', onclick: () => { setMode(null); openShop(editTab); } }, h('span', { class: 'ci' }, '🔨'), h('b', {}, 'Construir mais')));
    build.append(h('div', { class: 'inv-head' }, h('b', {}, '✏️ Edição'), h('span', { class: 'muted' }, bm ? 'arraste no chão para mover' : 'toque numa construção na fazendinha ou aqui embaixo · arraste o chão para olhar em volta'), h('button', { class: 'btn green small', onclick: () => { play('tap'); setMode(null); } }, '✔ Pronto')), h('div', { class: 'inv-body' }, cats, items));
    items.scrollLeft = keep;
  }
  // a loja de construções (modo construir): escolhe o que fazer e depois o lugar
  function openShop(tab) {
    play('tap'); let shopTab = tab && CATS.some((c) => c[0] === tab) ? tab : 'sobrev';
    modal((box, close) => {
      const draw = () => {
        box.innerHTML = '';
        box.append(h('h2', {}, '🔨 Construir'), h('p', { class: 'muted' }, 'Escolha o que construir e depois o lugar na fazendinha. O que você já tem fica no ✏️ Editar.'));
        box.append(h('div', { class: 'tabs build-tabs' }, ...CATS.map(([k, ico, label]) => h('button', { class: 'tab' + (shopTab === k ? ' on' : ''), onclick: () => { shopTab = k; play('tap'); draw(); } }, `${ico} ${label}`))));
        const list = h('div', { class: 'shop-grid' });
        for (const [id, B] of Object.entries(BUILDINGS)) {
          if (catOf(B) !== shopTab) continue;
          const st = G.buildState(id, r.id); const lim = st.lim < 40 ? st.lim : '∞';
          const cost = h('div', { class: 'req mini' }, ...Object.entries(B.custo).map(([it, n]) => h('span', { class: 'c ' + (G.has(it, n) ? 'ok' : 'no') }, `${ITEMS[it].emoji}${G.count(it)}/${n}`)));
          const status = st.done ? h('span', { class: 'badge-ok' }, 'Já tem todos') : st.locked ? h('span', { class: 'muted' }, st.temaFora ? `${THEMES[B.tema].icone} Só na época` : st.nivelFalta ? `🔒 Nível ${st.nivelFalta}` : `🔒 ${BUILDINGS[B.precisa].nome}`) : cost;
          list.append(h('button', { class: 'build-card' + (st.ok ? '' : ' off'), onclick: () => {
            if (!st.ok) { play('sad'); return toast(st.done ? 'Você já tem todos' : st.locked ? (st.temaFora ? 'Só na época certa!' : st.nivelFalta ? `Libera no nível ${st.nivelFalta}!` : `Precisa: ${BUILDINGS[B.precisa].nome}`) : 'Faltam materiais', innerWidth / 2 - 60, innerHeight / 2); }
            close(); setMode('place'); newPlacement(id, 'buy');
          } }, h('span', { class: 'cnt big' }, `${st.count}/${lim}`), h('span', { class: 'ci' }, B.icone), h('b', {}, B.nome), h('small', {}, B.desc), status));
        }
        box.append(list, h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Fechar')));
      };
      draw();
    }, { wide: true });
  }
  function confirmPlace() {
    if (!bm) return;
    if (bm.mover) { const uid = bm.mover; if (G.moveObra(r.id, uid, bm.x, bm.z, bm.rot)) { play('drop'); farm.setObras(obrasView(r.id)); farm.popAt(new farm.kid.position.constructor(bm.x, 0.4, bm.z), ['#ffffff', '#ffd25a'], 20); } farm.showObra(uid); bm = null; farm.setGhost(null); farm.setEditMode(true, forbidden()); drawPlace(); drawBuild(); return; }
    if (bm.fromStore) { const o = G.placeStored(r.id, bm.tipo, bm.x, bm.z, bm.rot); if (!o) { play('sad'); return; } bm = null; farm.setGhost(null); farm.setObras(obrasView(r.id)); farm.revealObra(o.uid); play('drop'); farm.setEditMode(true, forbidden()); drawPlace(); drawBuild(); return; }
    const o = G.build(r.id, bm.tipo, bm.x, bm.z, bm.rot); if (!o) { play('sad'); return; }
    const tipo = bm.tipo; bm = null; farm.setGhost(null); setMode(null);
    farm.setObras(obrasView(r.id)); farm.hideObra(o.uid); updateHud();
    const B = BUILDINGS[tipo]; let done = false;
    const finish = () => { if (done) return; done = true; farm.revealObra(o.uid); play('fanfare'); farm.kidAct('comemorar', 0.9); say(`${B.icone} ${B.nome} pronto!`, farm.obraObj(o.uid), 1.6); flushNotices(); sync(); };
    farm.walkTo(o.x, o.z, { stopAt: B.r + 0.5, marker: false, onArrive: () => farm.kidAct('construir', 2.2, () => { play('anvil', 2); farm.popAt(new farm.kid.position.constructor(o.x, 0.3, o.z), ['#c9a06a', '#ffffff', '#ffd25a'], 10); }, finish), onFail: finish });
  }
  // ---------- toques na tela: arrastar move o mundo; dois dedos dão zoom, giram e inclinam ----------
  const cv = $('#stage'); const ptrs = new Map(); let drag = null, two = null;
  const snap = (v) => Math.round(v * 4) / 4;
  const twoState = () => { const [a, b2] = [...ptrs.values()]; return { d: Math.hypot(a.x - b2.x, a.y - b2.y), ang: Math.atan2(b2.y - a.y, b2.x - a.x), my: (a.y + b2.y) / 2 }; };
  const pd = (e) => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) {
      drag = { x: e.clientX, y: e.clientY, moved: 0, t: performance.now(), btn: e.button };
      if (mode) { // editando: pegar uma construção (ou o fantasma) e arrastar
        const hit = farm.pick(rayAt(e.clientX, e.clientY)); const p = farm.groundAt(rayAt(e.clientX, e.clientY));
        if (mode === 'edit' && hit?.tipo === 'obra') { const o = G.obrasOf(r.id).find((q) => q.uid === hit.uid); if (o) { if (bm?.mover !== o.uid) selectObra(o); objDrag = { dx: o.x - (p?.x ?? o.x), dz: o.z - (p?.z ?? o.z) }; } }
        else if (bm && p && Math.hypot(p.x - bm.x, p.z - bm.z) < BUILDINGS[bm.tipo].r + 0.5) objDrag = { dx: bm.x - p.x, dz: bm.z - p.z };
      }
    } else { drag = null; objDrag = null; two = twoState(); }
  };
  const pm = (e) => {
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2 && two) { const n = twoState(); if (two.d && n.d) farm.zoomBy(two.d / n.d); let da = n.ang - two.ang; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; farm.rotate(-da / 0.006); farm.tiltBy((n.my - two.my) * 0.004); two = n; return; }
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (objDrag && bm) { const p = farm.groundAt(rayAt(e.clientX, e.clientY)); if (p) { bm.x = snap(p.x + objDrag.dx); bm.z = snap(p.z + objDrag.dz); updateGhost(); } }
    else if (drag.moved > 10) { if (drag.btn === 2 || e.shiftKey) { farm.rotate(dx); farm.tiltBy(dy * 0.004); } else farm.pan(dx, dy); }
    drag.x = e.clientX; drag.y = e.clientY;
  };
  const pu = (e) => {
    ptrs.delete(e.pointerId); if (ptrs.size < 2) two = null;
    if (objDrag && bm && drag?.moved > 10) { // soltou a construção arrastada
      objDrag = null; drag = null;
      if (bm.mover) { if (placeOk().ok) confirmPlace(); else { play('sad'); say('⛔ ' + placeOk().motivo); } } else updateGhost();
      return;
    }
    objDrag = null;
    if (!drag || e.target !== cv) { drag = null; return; } const moved = drag.moved; drag = null; if (moved > 10) return;
    let hit = farm.pick(rayAt(e.clientX, e.clientY)); if (!hit) return;
    unlockAudio();
    if (mode) { // editando: toque no chão leva o que está selecionado para lá
      if (hit.tipo === 'obra') return;
      const p = farm.groundAt(rayAt(e.clientX, e.clientY)); if (bm && p) { bm.x = snap(p.x); bm.z = snap(p.z); play('tap'); updateGhost(); }
      return;
    }
    // bicho selvagem: um toque perto dele (ou do "!") já conta — ele anda e é pequeno
    // os marcos (bandeira, X, estrela) aparecem por cima de tudo, então o toque neles também ganha de tudo
    if (hit.tipo !== 'extra' && !hit.lock) { let be = null, bd = 60; for (const x of farm.extraList()) { if (hit.tipo !== 'chao' && !race) { if (x.kind === 'fruta' && hit.tipo !== 'recurso') continue; const q = toScreen(x.obj, x.y); if (Math.hypot(q.x - e.clientX, q.y - e.clientY) > (x.kind === 'fruta' ? 34 : 42)) continue; be = x; break; } const p = toScreen(x.obj, 0.5); const d = Math.hypot(p.x - e.clientX, p.y - e.clientY); if (d < bd) { bd = d; be = x; } } if (be) hit = { tipo: 'extra', ...be }; }
    if (hit.tipo !== 'selvagem' && hit.tipo !== 'extra' && !race) { let bw = null, bd = ['chao', 'longe', 'lote'].includes(hit.tipo) ? 80 : 40; for (const w of farm.wildList()) { for (const dy of [w.c.userData.height * 0.5, w.c.userData.height + 0.5]) { const p = toScreen(w.c, dy); const d = Math.hypot(p.x - e.clientX, p.y - e.clientY); if (d < bd) { bd = d; bw = w; } } } if (bw) hit = { tipo: 'selvagem', id: bw.id, obj: bw.c }; }
    // os companheiros são pequenos: um toque perto deles conta como toque neles
    if (!race && !['brilho', 'npc', 'bolha', 'amigo', 'eu', 'lote', 'selvagem', 'extra'].includes(hit.tipo) || (hit.tipo === 'lote' && !hit.lock)) {
      let best = null, bd = ['chao', 'longe', 'lote'].includes(hit.tipo) ? 56 : 24;
      for (const w of farm.walkers) { const p = toScreen(w.c, w.c.userData.height * 0.5); const d = Math.hypot(p.x - e.clientX, p.y - e.clientY); if (d < bd) { bd = d; best = w; } }
      if (best) hit = { tipo: 'amigo', walker: best, obj: best.c };
    }
    closeMenu();
    switch (hit.tipo) {
      case 'chao': play('tap'); if (busy()) farm.kid.userData.ctrl.stop(); farm.walkTo(hit.x, hit.z); break;
      case 'longe': play('pop'); say('🌲 Lá é mata fechada!'); break;
      case 'lote': play('tap'); if (G.expandOptions(r.id).includes(hit.key)) expandZoneModal(r, hit.key); else say('🔒 Abra primeiro um lote vizinho a este'); break;
      case 'bolha': { play('tap'); const a = S().amigos.find((x) => x.uid === hit.walker.uid); if (a?.bolsa?.length) { collectFrom(a); sync(); } else menuFor(hit, e.clientX, e.clientY); break; }
      case 'amigo': play('tap'); menuFor(hit, e.clientX, e.clientY); break;
      case 'selvagem': play('pop'); if (race) farm.walkTo(hit.obj.position.x, hit.obj.position.z); else wildModal(r.id, hit.id); break;
      case 'extra': touchExtra(hit); break;
      default: play('tap'); menuFor(hit, e.clientX, e.clientY);
    }
  };
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  const wheel = (e) => farm.zoomBy(e.deltaY > 0 ? 1.08 : 0.92);
  cv.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu); cv.addEventListener('wheel', wheel, { passive: true });
  // o botãozinho do período (☀️ Manhã · 🌇 Tarde · 🌙 Noite)
  function paintDay(el = $('.alert-btn.day')) { if (!el) return; const p = farm.periodo(); const [ico, nome] = { manha: ['☀️', 'Manhã'], tarde: ['🌇', 'Tarde'], noite: ['🌙', 'Noite'] }[p]; if (el.dataset.p === p) return; el.dataset.p = p; el.innerHTML = ''; el.append(ico, h('span', {}, nome)); el.title = `${nome} (toque para passar o tempo)`; }
  function sync() {
    paintDay();
    // o que os bichos acabaram de fazer: os itens voam até a mochila
    for (const d of G.takeDone()) {
      if (d.rid !== r.id) continue; farm.finishTimer('p' + d.uid); farm.petHappy(d.uid);
      const pp = farm.walkerPos(d.uid); const a = S().amigos.find((x) => x.uid === d.uid);
      if (d.itens.length) { play('collect'); flyItems(d.itens, pp ? pp.clone().setY(1.3) : farm.kid); } else { play('pop'); if (pp && a) { const p = toScreenV(pp.clone().setY(1.3)); toast(`✔ ${G.TASK_INFO[d.tipo]?.icone || ''} ${G.nomeDe(a)} terminou!`, p.x, p.y); } }
      updateHud();
    }
    const live = new Set();
    for (const w of farm.walkers) {
      const a = S().amigos.find((x) => x.uid === w.uid); if (!a) continue;
      const n = a.bolsa?.length || 0; if (w.bubbles.length !== Math.min(3, n)) farm.setAmigoBubbles(a.uid, n, bagEmoji(a));
      const tk = G.taskOf(a); farm.setJob(a.uid, tk === 'explorar' ? null : tk, a.task?.alvo);
      if (a.task && !a.task.auto) { live.add('p' + a.uid); farm.setTimer('p' + a.uid, { follow: () => farm.walkerPos(a.uid), y: w.c.userData.height + 0.85, ini: a.task.ini, fim: a.task.fim, icon: G.TASK_INFO[tk]?.icone }); }
    }
    for (const o of G.obrasOf(r.id)) if (o.tipo === 'canteiro') {
      const k = 'g' + o.uid;
      if (o.st === 'regado') { live.add(k); farm.setTimer(k, { x: o.x, y: 1.25, z: o.z, ini: o.ini ?? o.ate - G.GROW_TIME, fim: o.ate, icon: G.cropOf(o).emoji }); }
      else if (o.st === 'pronto' && farm.timerState(k) && !farm.timerState(k).done) farm.finishTimer(k);
    }
    for (const k of farm.timerKeys()) if (k !== 'kid' && !live.has(k) && !farm.timerState(k)?.done) farm.clearTimer(k);
    B.spawnWilds(r.id); farm.setWilds(wildsView(r.id)); farm.setGiftTree(G.giftTree(r.id)); syncExtras();
    farm.setResources(resourcesView(r).filter((x) => !x.bloqueado));
    farm.setObras(obrasView(r.id));
    farm.setForno(G.amigosEm(r.id).some((a) => a.task?.tipo === 'fundir'));
    const cs = G.cochoState(r.id); farm.setNeeds(cs.fome, cs.sede);
    // com fome ou sede, de vez em quando um bichinho faz barulhinho (e pula) para chamar você
    if ((cs.fome || cs.sede) && G.amigosEm(r.id).length && Date.now() - (farm.lastNeedSound || 0) > 22000) { farm.lastNeedSound = Date.now(); play(cs.fome ? 'fome' : 'sede'); const am2 = G.amigosEm(r.id); const a = am2[Math.floor(Math.random() * am2.length)]; if (a) farm.petHappy?.(a.uid); }
    if (tema) farm.setThemeAlive(new Set([...(farm.themeIds?.() || [])].filter((id) => G.themePropAlive(r.id, id))));
    if (S().missaoNova || Math.random() < 0.2) G.fillMissions(r.id);
    drawUi(); if (mode === 'edit' && !objDrag) drawBuild();
  }
  farmSync = sync;
  let lastSpark = g.brilhos;
  farmSparkSync = () => { if (g.brilhos !== lastSpark) { lastSpark = g.brilhos; farm.setSparkles(g.brilhos); } };
  cleanup = () => { stopRace(); closeMenu(); document.body.classList.remove('farm-editing'); kidSpot[r.id] = [farm.kidPos.x, farm.kidPos.z]; unclass(); cv.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu); cv.removeEventListener('wheel', wheel); farmSync = null; farmSparkSync = null; farmApi = null; };
  farmApi = { farm, openBuild, openEdit, region: r }; window.__farm = farm; // ajuda nos testes
  // soneca na caminha e banho no chuveiro: o bicho ganha experiência / carinho
  farm.onPetAct = (uid, tipo) => { const a = S().amigos.find((x) => x.uid === uid); if (!a) return; if (tipo === 'dormir-fim') { G.amigoAddXp(a, 3); G.save(); } if (tipo === 'banho-fim') { a.carinho = (a.carinho || 0) + 1; G.amigoAddXp(a, 2); G.save(); } };
  sync();
  if (arg?.reveal) { play('fanfare'); setTimeout(() => say('🎉 Lote novo liberado!'), 300); }
  if (tema && !S().epoca[tema + new Date().getFullYear()]) { S().epoca[tema + new Date().getFullYear()] = true; G.save(); setTimeout(() => themeModal(tema), 600); }
}
let farmSync = null, farmSparkSync = null, farmApi = null;
function themeModal(tema) {
  const T = THEMES[tema]; const fams = FAMILIES.filter((f) => f.tema === tema);
  modal((box, close) => {
    box.classList.add('theme-modal'); box.style.setProperty('--tc', T.cor); box.style.setProperty('--tc2', T.cor2);
    box.append(h('div', { class: 'big' }, T.icone), h('h2', {}, `É época de ${T.nome}!`), h('p', {}, `De ${T.periodo} o Vale fica enfeitado e aparecem bichos especiais. Eles ficam com você para sempre!`),
      h('div', { class: 'theme-row' }, ...fams.map((f) => h('div', { class: 'theme-mon' }, h('img', { src: thumb(f.id * 3, { size: 128, silhouette: !S().descobertos[f.id * 3] }) }), h('small', {}, S().descobertos[f.id * 3] ? f.nomes[0] : '???'), h('span', { class: 'stars' }, stars(f.rar))))),
      h('p', { class: 'muted' }, `Ache ${ITEMS[THEME_ITEM[tema]].emoji} ${ITEMS[THEME_ITEM[tema]].nome} nos brilhos, arbustos e presentes, e coloque na Forja com outros itens. Na aba 🔨 Construir tem enfeite de época também!`),
      h('div', { class: 'actions' }, h('button', { class: 'btn gold', onclick: close }, 'Oba!')));
  });
}
function bancadaModal(r) {
  play('tap');
  modal((box, close) => {
    const s = S(); const reqs = (c) => h('div', { class: 'req' }, ...Object.entries(c).map(([id, n]) => reqRow(G.has(id, n), `${id === 'brilho' ? '🔷' : ITEMS[id].emoji} ${id === 'brilho' ? s.brilho : s.itens[id] || 0}/${n}`)));
    box.append(h('div', { class: 'big' }, '🛠️'), h('h2', {}, 'Bancada de Trabalho'), h('p', { class: 'muted' }, 'Madeira 🪵 vem das árvores, Ferro 🔩 das rochas, Frutas 🍎 dos canteiros e arbustos, Barras 🧱 do Forno. Para construir, use o botão 🔨 Construir da fazendinha.'));
    for (const c of CRAFTS) {
      box.append(h('div', { class: 'craft' }, h('span', { class: 'ci' }, c.icone), h('div', { class: 'grow' }, h('b', {}, c.nome), h('div', { class: 'muted' }, c.desc), reqs(c.custo)),
        h('button', { class: 'btn small', disabled: !G.canPay({ itens: c.custo }), onclick: () => { if (G.craft(c.id)) { play('anvil'); updateHud(); close(); farmApi?.farm.kidAct('construir', 1.2); bancadaModal(r); } } }, 'Fazer')));
    }
    box.append(h('div', { class: 'actions' }, s.base.forno ? h('button', { class: 'btn gold', onclick: () => { close(); fornoModal(); } }, '🏭 Abrir o Forno') : null, h('button', { class: 'btn ghost', onclick: close }, 'Fechar')));
  });
}
function fornoModal() {
  play('tap');
  modal((box, close) => {
    const s = S(); const home = REGIONS.find((x) => G.hasObra(x.id, 'forno')); const fire = home ? G.amigosEm(home.id).filter((a) => G.skillLevel(a, 'acender') > 0) : [];
    box.append(h('div', { class: 'big' }, '🏭'), h('h2', {}, 'Forno de Fundição'), h('p', {}, `Coloque Ferro Bruto 🔩 aqui. Um companheiro com 🔥 Acender${home ? ' em ' + home.nome : ''} derrete e faz Barras de Metal 🧱.`),
      h('div', { class: 'req' }, h('div', { class: 'r' }, `Na fila: 🔩 ${s.base.fila}`), h('div', { class: 'r' }, `Você tem: 🔩 ${s.itens.ferro || 0}`), h('div', { class: 'r ' + (fire.length ? 'ok' : 'no') }, fire.length ? `🔥 ${fire.length} acendedor(es)` : '🔥 Ninguém para acender')),
      h('div', { class: 'actions' },
        h('button', { class: 'btn', disabled: !s.itens.ferro, onclick: () => { G.addToForno(1); play('drop'); close(); fornoModal(); } }, '+1 🔩'),
        h('button', { class: 'btn gold', disabled: !s.itens.ferro, onclick: () => { G.addToForno(99); play('drop'); close(); fornoModal(); } }, 'Colocar todo o ferro'),
        h('button', { class: 'btn ghost', onclick: close }, 'Fechar')));
  });
}
function amigoMiniModal(a) {
  modal((box, close) => {
    const s = SPECIES[a.sp]; const tk = G.taskOf(a); const ti = G.TASK_INFO[tk] || { icone: '💤', nome: 'Esperando uma ordem' };
    box.append(h('img', { src: thumb(a.sp, { roupa: a.roupa, shiny: a.shiny, size: 160 }), style: 'width:130px' }), h('h2', {}, G.nomeDe(a)),
      h('p', {}, `Nível ${a.nivel} · ${s.estagio} · `, h('span', { class: 'stars' }, stars(s.rar))),
      h('p', {}, h('b', {}, `${ti.icone} ${ti.nome}`)), skillChips(a.sp),
      h('p', { class: 'muted' }, `Rende ~${yieldOf(a.sp).toFixed(1)} itens por tarefa. Toque nele na fazendinha para dar uma ordem!`),
      h('div', { class: 'actions' },
        h('button', { class: 'btn small', onclick: () => { close(); const w = farmApi?.farm.walkers.find((x) => x.uid === a.uid); if (w) farmApi.farm.walkTo(w.c.position.x, w.c.position.z, { follow: () => farmApi.farm.walkerPos(a.uid), stopAt: w.r + 0.6 }); } }, '🏃 Ir até ele'),
        h('button', { class: 'btn ghost small', onclick: () => { close(); go('perfil', a.uid); } }, '👀 Ver ficha'),
        h('button', { class: 'btn ghost small', onclick: () => { G.placeAmigo(a, null); close(); go('fazenda'); } }, '🏠 Descansar'),
        h('button', { class: 'btn ghost small', onclick: close }, 'OK')));
  });
}
function pickAmigoModal(r) {
  modal((box, close) => {
    const n = G.amigosEm(r.id).length, cap = G.farmSlots(r.id);
    box.append(h('h2', {}, `Quem vai trabalhar em ${r.nome}?`), h('p', { class: 'muted' }, `${n}/${cap} lugares · ⚡ = mesmo elemento (explora 2× mais rápido). Veja as habilidades de cada um!`));
    if (n >= cap) box.append(h('p', {}, '🏡 A fazendinha está cheia. Abra mais lotes ou construa Casinhas!'));
    const list = S().amigos.filter((a) => a.local !== r.id).sort((a, b) => (SPECIES[b.sp].el === r.el) - (SPECIES[a.sp].el === r.el) || b.nivel - a.nivel);
    if (!list.length) box.append(h('p', {}, 'Todos os seus companheiros já estão aqui. Forje mais na Forja! 🔨'));
    const grid = h('div', { class: 'pickgrid' });
    for (const a of list) grid.append(monCard(a, () => {
      if (n >= cap) { play('sad'); return; }
      if (G.placeAmigo(a, r.id)) { play('collect'); if (S().tutorial < 3) S().tutorial = 3; G.tick(); close(); go('fazenda'); }
    }, { tag: SPECIES[a.sp].el === r.el || SPECIES[a.sp].el === 'trovao' ? '⚡' : a.local ? '🏡' : '' }));
    box.append(grid, h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Fechar')));
  });
}
function cookModal(r, station) {
  play('tap');
  modal((box, close) => {
    const B = BUILDINGS[station];
    box.append(h('div', { class: 'big' }, B.icone), h('h2', {}, `Cozinhar na ${B.nome}`), h('p', { class: 'muted' }, 'Comida enche a sua energia 🍗. O que você cozinhar vai para a cesta do comedouro 🧺 (os bichos comem de lá).'));
    for (const c of COOKS[station]) {
      const it = ITEMS[c.id];
      box.append(h('div', { class: 'craft' }, h('span', { class: 'ci' }, it.emoji), h('div', { class: 'grow' }, h('b', {}, `${c.qtd}× ${it.nome}`), h('div', { class: 'muted' }, `🍗 +${it.energia} energia`), h('div', { class: 'req' }, ...Object.entries(c.custo).map(([id, n]) => reqRow(G.has(id, n), `${ITEMS[id].emoji} ${S().itens[id] || 0}/${n}`)))),
        h('button', { class: 'btn small', disabled: !G.canPay({ itens: c.custo }), onclick: () => { if (G.cook(r.id, station, c.id)) { play('collect'); farmApi?.farm.kidAct('regar', 1.2); close(); cookModal(r, station); flushNotices(); } } }, 'Cozinhar')));
    }
    box.append(h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Fechar')));
  });
}
const FOODS = ['torta', 'racao', 'mingau', 'espetinho', 'fruta'];
// escolher a semente: fruta, legume, verdura ou flor (cada uma com seu tempo)
function seedModal(onPick) {
  play('tap');
  modal((box, close) => {
    box.append(h('div', { class: 'big' }, '🌱'), h('h2', {}, 'O que plantar?'), h('p', { class: 'muted' }, 'Os bichos que plantam usam a última semente que você escolheu.'));
    const grid = h('div', { class: 'seed-grid' });
    for (const [id, c] of Object.entries(CROPS)) {
      const open = G.cropOpen(id); const it = ITEMS[c.item];
      grid.append(h('button', { class: 'seed-card' + (open ? '' : ' lock') + (S().semente === id ? ' on' : ''), onclick: () => { if (!open) { play('sad'); return toast(`🔒 Libera no nível ${c.nivel}!`, innerWidth / 2 - 60, innerHeight / 2); } close(); onPick(id); } },
        h('span', { class: 'e' }, c.emoji), h('b', {}, c.nome), h('small', {}, `${c.tipo} · ${fmtTime(c.tempo)}`), h('small', {}, `Colhe ${c.qtd}× ${it.emoji}`), open ? null : h('em', {}, `🔒 Nível ${c.nivel}`)));
    }
    box.append(grid, h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Fechar')));
  });
}
function fillModal(r) {
  play('tap');
  modal((box, close) => {
    const cs = G.cochoState(r.id);
    box.append(h('div', { class: 'big' }, '🧺'), h('h2', {}, 'Cesta de comida'));
    if (!cs.com) { box.append(h('p', {}, 'Construa o Comedouro (no ✏️ Editar → Sobrevivência) para guardar comida para os bichos.'), h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'OK'))); return; }
    box.append(h('p', {}, `Guardado: ${cs.comida}/${cs.cap} · cada bicho come 1 a cada 3 minutos (${cs.pets} aqui)`), h('div', { class: 'fbar big' }, h('i', { style: `width:${cs.comida / cs.cap * 100}%` })),
      h('p', { class: 'muted' }, 'A comida que você colhe e cozinha aqui vem para a cesta sozinha. Ela conta como item seu: dá para comer, cozinhar e entregar em missões.'));
    const inB = h('div', { class: 'row wrap', style: 'justify-content:center;gap:10px' });
    for (const id of G.FOOD_IDS) { const n = cs.itens[id] || 0; if (!n) continue; inB.append(h('button', { class: 'token', style: `--rc:${rarColor(ITEMS[id].rar)}`, title: `${ITEMS[id].nome}: tocar leva 1 para a mochila`, onclick: () => { if (G.takeFromTrough(r.id, id)) { play('pop'); close(); fillModal(r); } } }, ITEMS[id].emoji, h('span', { class: 'n' }, String(n)))); }
    if (!cs.comida) inB.append(h('p', { class: 'muted' }, 'Vazia por enquanto.'));
    const bag = h('div', { class: 'row wrap', style: 'justify-content:center;gap:10px' });
    for (const id of G.FOOD_IDS) { const n = S().itens[id] || 0; if (!n) continue; bag.append(h('button', { class: 'token', style: `--rc:${rarColor(ITEMS[id].rar)}`, disabled: cs.comida >= cs.cap, title: `${ITEMS[id].nome}: tocar põe 1 na cesta`, onclick: () => { if (G.fillTrough(r.id, id)) { play('drop'); close(); fillModal(r); } } }, ITEMS[id].emoji, h('span', { class: 'n' }, String(n)))); }
    box.append(h('h3', {}, '🧺 Na cesta'), inB);
    if (bag.childNodes.length) box.append(h('h3', {}, '🎒 Na mochila (toque para pôr na cesta)'), bag);
    box.append(h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Fechar')));
  });
}
function eatModal() {
  play('tap');
  modal((box, close) => {
    box.append(h('div', { class: 'big' }, '🍽️'), h('h2', {}, 'Hora do lanche!'), h('p', {}, `Energia: ${Math.round(G.energy())}/100`), h('div', { class: 'fbar big' }, h('i', { style: `width:${G.energy()}%` })), h('p', { class: 'muted' }, 'Cortar, minerar, plantar e regar cansam. Sem energia você trabalha mais devagar. Ela também volta sozinha, descansando.'));
    const row = h('div', { class: 'row wrap', style: 'justify-content:center;gap:10px' });
    for (const id of FOODS) { const n = G.count(id); const e = ITEMS[id].energia || 8; row.append(h('button', { class: 'token' + (n ? '' : ' off'), style: `--rc:${rarColor(ITEMS[id].rar)}`, disabled: !n || G.energy() >= 100, title: `${ITEMS[id].nome}: +${e}`, onclick: () => { if (G.eat(id)) { play('heart'); farmApi?.farm.kidAct('comemorar', 0.8); updateHud(); close(); eatModal(); } } }, ITEMS[id].emoji, h('span', { class: 'n' }, String(n)))); }
    box.append(row, h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Fechar')));
  });
}
function farmLevelModal(r) {
  play('tap');
  modal((box, close) => {
    const fl = G.farmLevel(r.id), fx = G.farmXp(r.id), fn = G.farmXpNeed(fl); const g = S().regioes[r.id];
    box.append(h('div', { class: 'big' }, '🏡⭐'), h('h2', {}, `${r.nome} · nível ${fl}`),
      h('div', { class: 'fbar big' }, h('i', { style: `width:${fl >= G.FARM_MAX ? 100 : Math.min(100, fx / fn * 100)}%` })), h('p', { class: 'muted' }, fl >= G.FARM_MAX ? 'Nível máximo!' : `${fx}/${fn} para o nível ${fl + 1}`),
      h('div', { class: 'lot-map' }, ...Array.from({ length: 25 }, (_, i) => { const k = `${i % 5 - 2},${Math.floor(i / 5) - 2}`; const open = g.zonas.includes(k); return h('i', { class: open ? 'open' : '' }, open ? '' : '🔒'); })),
      h('p', {}, h('b', {}, `Este mundo tem 25 lotes. Você abriu ${g.zonas.length}.`)),
      h('p', { class: 'muted' }, g.zonas.length >= 25 ? 'Todos os lotes abertos! 🎉' : `No nível ${fl} dá para abrir até ${lotes(G.zonesForLevel(fl))}.${fl < G.FARM_MAX ? ` No nível ${fl + 1}: até ${lotes(G.zonesForLevel(fl + 1))}. No nível ${G.FARM_MAX}: todos os 25.` : ''}`),
      h('div', { class: 'tips' }, h('b', {}, 'Como subir de nível:'), h('span', {}, '🪓 cortar, ⛏️ minerar e 🫐 catar aqui'), h('span', {}, '🌰 plantar, 💦 regar e 🧺 colher'), h('span', {}, '🎒 pegar os itens dos companheiros'), h('span', {}, '📜 cumprir as missões desta fazendinha'), h('span', {}, '🔨 construir')),
      h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'Entendi')));
  });
}
function expandZoneModal(r, key) {
  modal((box, close) => {
    const st = G.expandState(r.id); const c = G.expandCost(r.id); const s = S();
    if (st.completo) { box.append(h('h2', {}, 'A fazendinha está completa! 🎉'), h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'OK'))); return; }
    const fl = G.farmLevel(r.id);
    box.append(h('div', { class: 'big' }, st.precisa ? '🔒' : '🔓🌱'), h('h2', {}, 'Abrir este lote?'),
      h('p', {}, 'O lote sai da sombra e ganha cores: árvores, pedras e arbustos novos para você e seus companheiros, e mais espaço para construir!'),
      h('div', { class: 'req' }, reqRow(!st.precisa, `⭐ Fazendinha nível ${st.precisa || fl}${st.precisa ? ` (agora ${fl})` : ''}`), reqRow(s.moedas >= c.moedas, `🪙 ${s.moedas}/${c.moedas}`), ...Object.entries(c.itens).map(([id, n]) => reqRow(G.has(id, n), `${ITEMS[id].emoji} ${s.itens[id] || 0}/${n} ${ITEMS[id].nome}`))),
      ...(st.precisa ? [h('p', { class: 'bad-txt' }, `🔒 Primeiro a fazendinha precisa chegar ao nível ${st.precisa}. Trabalhe aqui e cumpra as missões!`)] : []),
      h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Depois'),
        st.precisa ? h('button', { class: 'btn blue', onclick: () => { close(); farmLevelModal(r); } }, '⭐ Como subir') : null,
        h('button', { class: 'btn green', disabled: !st.ok, onclick: () => { if (G.expand(r.id, key)) { close(); flushNotices(); go('fazenda', { reveal: key }); } } }, '🔓 Abrir!')));
  });
}
// tudo o que um nível do jogador libera
function unlocksAt(n) {
  const out = [...lookUnlocksAt(n)];
  for (const [id, B] of Object.entries(BUILDINGS)) if (B.nivel === n) out.push(`${B.icone} Construção: ${B.nome}`);
  if (n === G.RARITY_LEVEL.epico) out.push('🌟 Bichos Épicos na Forja');
  if (n === G.RARITY_LEVEL.lendario) out.push('👑 Bichos Lendários na Forja');
  if (n === 4) out.push('🔨 4º espaço na Forja');
  if (n === 6) out.push('⚡ Fusão do Trovão');
  return out;
}
// o mini menu que aparece em cima do que foi tocado
let menuEl = null;
function closeMenu() { if (menuEl) { const m = menuEl; menuEl = null; m.classList.add('out'); setTimeout(() => m.remove(), 160); } }
function actionMenu(x, y, { icon, title, sub, actions }) {
  closeMenu();
  const el = h('div', { class: 'act-menu' },
    h('div', { class: 'am-head' }, h('span', { class: 'am-ic' }, icon), h('div', {}, h('b', {}, title), sub ? h('small', {}, sub) : null), h('button', { class: 'am-x', onclick: () => { play('tap'); closeMenu(); } }, '✕')),
    h('div', { class: 'am-acts' }, ...actions.map((a) => h('button', { class: 'am-btn', disabled: a.disabled, title: a.hint || '', onclick: () => { play('tap'); closeMenu(); a.on(); } }, h('span', {}, a.ico), a.label))));
  document.body.append(el); menuEl = el;
  const w = el.offsetWidth, hh = el.offsetHeight;
  const left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)); let top = y - hh - 22; let below = false; if (top < 70) { top = y + 22; below = true; }
  el.style.left = left + 'px'; el.style.top = Math.min(innerHeight - hh - 8, top) + 'px'; el.style.setProperty('--ax', Math.max(18, Math.min(w - 18, x - left)) + 'px'); el.classList.toggle('below', below);
}
function rescueModal(r, farm) {
  modal((box, close) => {
    const res = r.resgate; const helpers = G.rescueHelpers(r.id); const s = S();
    let chosen = helpers[0];
    box.append(h('img', { src: thumb(0, { npc: res, size: 192 }), style: 'width:150px' }), h('h2', {}, `${res.quem} precisa de ajuda!`), h('p', {}, res.texto), h('p', { class: 'muted' }, '💡 ', res.ajuda));
    const stage = ['Filhote', 'Jovem', 'Adulto'][res.precisa.estagio];
    box.append(h('div', { class: 'req' },
      reqRow(helpers.length > 0, `${ELEMENTS[res.precisa.el].icone} Companheiro de ${ELEMENTS[res.precisa.el].nome}${res.precisa.estagio ? ` (${stage} ou maior)` : ''}`),
      ...Object.entries(res.itens).map(([id, n]) => reqRow(G.has(id, n), `${ITEMS[id].emoji} ${s.itens[id] || 0}/${n} ${ITEMS[id].nome}`))));
    if (helpers.length > 1) {
      const grid = h('div', { class: 'pickgrid' });
      const cards = helpers.map((a) => { const c = monCard(a, () => { chosen = a; cards.forEach((x) => x.style.outline = ''); c.style.outline = '5px solid #ffd25a'; }); return c; });
      cards[0].style.outline = '5px solid #ffd25a'; grid.append(...cards); box.append(h('p', {}, 'Quem vai ajudar?'), grid);
    }
    box.append(h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Depois'),
      h('button', { class: 'btn green', disabled: !G.canRescue(r.id), onclick: () => {
        const premio = G.rescue(r.id, chosen); if (!premio) return; close();
        farm?.freeNpc(); farm?.kidAct('comemorar', 1.8); play('fanfare'); if (S().tutorial < 5) S().tutorial = 5;
        modal((bx, cl) => {
          bx.append(h('img', { src: thumb(0, { npc: res, size: 192 }), style: 'width:150px' }), h('h2', {}, `${res.quem} está salv${res.g}! 🎉`), h('p', {}, `“Valeu, ${S().boneco.nome || 'amigo'} e ${G.nomeDe(chosen)}! Te devo essa. De vez em quando vou te pedir uma ajuda.”`),
            h('div', { class: 'req' }, h('div', { class: 'r ok' }, `🪙 +${premio.moedas}`), h('div', { class: 'r ok' }, '🔷 +1 Cristal de Evolução'), h('div', { class: 'r ok' }, '💠 +1 Runa do Trovão'), premio.coroa ? h('div', { class: 'r ok' }, '👑 +1 Coroa do Trovão') : null),
            h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => { cl(); if (screen === 'fazenda') farmSync?.(); } }, 'Oba!')));
        });
        flushNotices();
      } }, '🦸 Salvar!')));
  });
}

// =========================== AMIGOS ===========================
let amigosTab = 'todos';
function renderAmigos(sc) {
  const s = S();
  const head = h('div', { class: 'title' }, '🛡️ Minha equipe', h('small', {}, `${s.amigos.length} companheiros`));
  const festaBtn = h('button', { class: 'btn small ' + (s.fusao?.pronta ? 'gold pointing' : 'ghost'), onclick: festaModal }, s.fusao?.pronta ? '💎 Cristal da Fusão pronto!' : '⚡ Fusão do Trovão');
  sc.append(h('div', { class: 'row wrap' }, head, h('div', { class: 'grow' }), festaBtn));
  const tabs = h('div', { class: 'tabs' });
  const els = [...G.ownedElements()];
  for (const [k, label] of [['todos', 'Todos'], ['fazenda', '🏡 Trabalhando'], ['livres', '🏠 Descansando'], ...ELEMENT_ORDER.concat('trovao').filter((e) => els.includes(e)).map((e) => [e, ELEMENTS[e].icone + ' ' + ELEMENTS[e].nome])])
    tabs.append(h('button', { class: 'tab' + (amigosTab === k ? ' on' : ''), onclick: () => { amigosTab = k; play('tap'); go('amigos'); } }, label));
  sc.append(tabs);
  let list = s.amigos.slice();
  if (amigosTab === 'fazenda') list = list.filter((a) => a.local); else if (amigosTab === 'livres') list = list.filter((a) => !a.local); else if (amigosTab !== 'todos') list = list.filter((a) => SPECIES[a.sp].el === amigosTab);
  list.sort((a, b) => RARITY_ORDER.indexOf(SPECIES[b.sp].rar) - RARITY_ORDER.indexOf(SPECIES[a.sp].rar) || b.nivel - a.nivel);
  const grid = h('div', { class: 'grid' });
  if (!s.amigos.length) grid.append(h('div', { class: 'card' }, 'Você ainda não tem companheiros. Vá à 🔨 Forja e forje o primeiro!'));
  for (const a of list) {
    const c = G.canEvolve(a); const p = G.evoPlan(a);
    const evo = !p ? '⭐ Adulto' : c.ok ? '🌟 Pronto para evoluir!' : !p.lvlOk ? `🧬 Evolui no Nv ${p.need}` : `🧬 Falta: ${[!p.misOk && 'itens', !p.cristalOk && 'cristal'].filter(Boolean).join(' e ')}`;
    grid.append(monCard(a, () => { play('tap'); go('perfil', a.uid); }, { tag: c.ok ? '🌟 Evoluir!' : '', evo, ready: c.ok }));
  }
  sc.append(h('div', { class: 'scroll grow' }, grid));
}
// o guarda-roupa: cabeça, rosto e pescoço, cada um com cor (as fantasias de época ficam sempre)
const lotes = (n) => `${n} ${n === 1 ? 'lote' : 'lotes'}`;
function wardrobeModal(a, done) {
  play('tap'); const r = structuredClone(a.roupa || {}); let slot = 'cabeca';
  modal((box, close) => {
    const draw = () => {
      box.innerHTML = ''; const W = WARDROBE[slot]; const cur = r[slot] || {};
      const prev = h('img', { class: 'ward-prev', src: thumb(a.sp, { roupa: r, shiny: a.shiny, size: 192 }) });
      box.append(h('h2', {}, `👗 Roupinhas de ${G.nomeDe(a)}`), prev,
        FAMILIES[SPECIES[a.sp].fam].tema ? h('p', { class: 'muted' }, 'A fantasia de época fica sempre; dá para combinar com estas roupinhas.') : null,
        h('div', { class: 'tabs build-tabs' }, ...Object.entries(WARDROBE).map(([k, w]) => h('button', { class: 'tab' + (slot === k ? ' on' : ''), onclick: () => { slot = k; play('tap'); draw(); } }, `${w.icone} ${w.nome}`))),
        h('div', { class: 'opts' }, h('button', { class: 'opt' + (!cur.k ? ' on' : ''), onclick: () => { delete r[slot]; play('tap'); draw(); } }, '🚫 Nada'),
          ...W.itens.map(([k, nome, ico, lv]) => { const lk = S().nivel < lv && cur.k !== k; return h('button', { class: 'opt' + (cur.k === k ? ' on' : '') + (lk ? ' lock' : ''), onclick: () => { if (lk) { play('sad'); return toast(`🔒 Libera no nível ${lv}!`, innerWidth / 2 - 60, innerHeight / 2); } r[slot] = { k, cor: cur.cor || WARDROBE_COLORS[0] }; play('tap'); draw(); } }, h('span', {}, ico), nome, lk ? h('em', {}, `🔒 Nv ${lv}`) : null); })),
        cur.k && slot !== 'rosto' || (cur.k && slot === 'rosto') ? h('div', { class: 'swatches' }, ...WARDROBE_COLORS.map((c) => h('button', { class: 'sw' + (cur.cor === c ? ' on' : ''), style: `background:${c}`, onclick: () => { r[slot].cor = c; play('tap'); draw(); } }))) : null,
        h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Cancelar'), h('button', { class: 'btn green', onclick: () => { G.setRoupa(a, r); play('fanfare'); close(); done?.(); } }, '✔ Vestir')));
    };
    draw();
  });
}
function renderPerfil(sc, uid) {
  const a = S().amigos.find((x) => x.uid === uid); if (!a) return go('amigos');
  const show = showcaseScene(a.sp, a.shiny, a.roupa); show.sideCard = true; setScene(show);
  sc.append(h('button', { class: 'btn ghost small back', onclick: () => go('amigos') }, '⬅ Voltar'));
  const card = h('div', { class: 'card profile' }); sc.append(h('div', { class: 'grow passthru' }), card);
  let dragX = null; const cv = $('#stage');
  const pd = (e) => { dragX = e.clientX; }; const pm = (e) => { if (dragX != null) { show.turn(e.clientX - dragX); dragX = e.clientX; } }; const pu = () => { dragX = null; };
  cv.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu);
  show.onCreatureTap = () => { if (G.pet(a)) { show.hearts(); play('heart'); draw(); } else play('pop'); };
  cleanup = () => { cv.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); };
  function draw() {
    const s = SPECIES[a.sp]; const ev = G.canEvolve(a); card.innerHTML = '';
    const petLeft = G.PET_COOLDOWN - (Date.now() - (a.carinho || 0));
    card.append(
      h('div', { class: 'head' }, h('span', { class: 'name' }, G.nomeDe(a)), h('button', { class: 'btn ghost small', onclick: () => renameModal(a, draw) }, '✏️'), rarBadge(s.rar), h('span', { class: 'stars', style: 'font-size:22px' }, stars(s.rar)), a.shiny ? h('span', { class: 'chip' }, '✨ Cintilante') : null),
      h('div', { class: 'row wrap' }, elChip(s.el), h('span', { class: 'chip' }, '⚡ ', ELEMENTS[s.el].dom), h('span', { class: 'chip' }, `${s.estagio}${a.apelido ? ' · ' + s.nome : ''}`), h('span', { class: 'chip' }, a.local ? `🏡 ${REGIONS.find((r) => r.id === a.local).nome}` : '🏠 Descansando')),
      h('div', { class: 'row' }, h('b', {}, `Nível ${a.nivel}`), h('div', { class: 'bar grow' }, h('i', { style: `width:${a.nivel >= G.AMIGO_MAX ? 100 : (a.xp / G.amigoXpNeed(a)) * 100}%` })), h('span', { class: 'muted' }, a.nivel >= G.AMIGO_MAX ? 'máximo' : `${a.xp}/${G.amigoXpNeed(a)}`)),
      h('div', { class: 'row wrap' }, h('b', {}, 'Trabalho:'), ...skillsOf(a.sp).map((k) => h('span', { class: 'chip', title: SKILLS[k.id].desc }, SKILLS[k.id].icone, ' ', SKILLS[k.id].nome, ' ', h('span', { class: 'stars' }, '★'.repeat(Math.min(7, k.nivel))))), h('span', { class: 'chip' }, `🎒 ~${yieldOf(a.sp).toFixed(1)} itens/tarefa`)),
      h('div', { class: 'row wrap stat-line' }, h('b', {}, 'Força:'), statRow(B.statsOf(a)), h('span', { class: 'muted' }, B.movesOf(a.sp, a.nivel).map((m) => B.MOVES[m].icone).join(' ')), h('div', { class: 'grow' }),
        h('button', { class: 'btn small', onclick: () => trainModal(a, () => draw()) }, '💪 Treinar')),
      evoSummary(),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn ghost small', disabled: petLeft > 0, onclick: () => { if (G.pet(a)) { show.hearts(); show.happy(); play('heart'); draw(); } } }, petLeft > 0 ? `💕 Carinho em ${fmtTime(petLeft)}` : '💕 Fazer carinho'),
        h('button', { class: 'btn green small', onclick: () => placeModal(a, () => draw()) }, '🏡 Fazendinha'),
        h('button', { class: 'btn blue small', onclick: () => wardrobeModal(a, () => { show.set(a.sp, a.shiny, a.roupa); draw(); }) }, '👗 Roupinhas'),
        h('button', { class: 'btn ghost small', disabled: !G.has('fruta') && !G.has('racao'), onclick: () => { if (G.feed(a, G.has('racao') ? 'racao' : 'fruta')) { show.hearts(); show.happy(); play('heart'); draw(); } } }, G.has('racao') ? `🥗 Ração (${S().itens.racao})` : `🍎 Dar fruta (${S().itens.fruta || 0})`),
        null));
  }
  // painel de evolução: os 3 passos, com o que já tem (verde) e o que falta (vermelho)
  // na ficha: uma linha curta (o bicho continua aparecendo); o passo a passo abre numa janela
  function evoSummary() {
    const p = G.evoPlan(a);
    if (!p) return h('div', { class: 'evo-sum' }, h('b', {}, '⭐ Já é Adulto!'), h('span', { class: 'muted' }, ' Chegou na última forma.'));
    const steps = [p.lvlOk, p.misOk, p.cristalOk]; const n = steps.filter(Boolean).length;
    return h('div', { class: 'evo-sum' }, h('b', {}, '🧬 Evolução'), h('span', { class: 'evo-dots' }, ...steps.map((ok) => h('i', { class: ok ? 'ok' : '' }))), h('span', { class: 'muted' }, `${n}/3 passos`), h('div', { class: 'grow' }),
      p.ok ? h('button', { class: 'btn gold small pointing', onclick: () => doEvolve() }, '🌟 Evoluir!') : h('button', { class: 'btn blue small', onclick: () => evoModal() }, '🧬 Ver o que falta'));
  }
  function evoModal() {
    play('tap');
    modal((box, close) => {
      const paint = () => { box.innerHTML = ''; box.append(h('h2', {}, `🧬 Evoluir ${G.nomeDe(a)}`), evoBox(paint, close), h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Fechar'))); };
      paint();
    });
  }
  function evoBox(paint = draw, close = null) {
    const s = SPECIES[a.sp]; const p = G.evoPlan(a);
    if (!p) return h('div', { class: 'evo-box done' }, h('b', {}, '⭐ Já é Adulto!'), h('span', { class: 'muted' }, ' Chegou na última forma.'));
    const nx = SPECIES[a.sp + 1]; const known = S().descobertos[a.sp + 1];
    const chip = (r, ico) => h('span', { class: 'evo-it' + (r.ok ? ' ok' : '') , title: ITEMS[r.id]?.nome || '' }, ico || ITEMS[r.id].emoji, ` ${Math.min(r.tem, r.n)}/${r.n}`);
    const step = (ok, n, title, ...rest) => h('div', { class: 'evo-step' + (ok ? ' ok' : '') }, h('span', { class: 'evo-ck' }, ok ? '✔' : String(n)), h('div', { class: 'evo-body' }, h('b', {}, title), ...rest));
    const lvlPct = Math.min(100, (a.nivel / p.need) * 100);
    return h('div', { class: 'evo-box' },
      h('div', { class: 'evo-head' }, h('b', {}, `🧬 Evolução: ${s.estagio} → ${nx.estagio}`), h('span', { class: 'muted' }, ` vira ${known ? nx.nome : '???'}${nx.arch !== s.arch ? ' (muda de forma!)' : ''}`)),
      step(p.lvlOk, 1, `Chegar ao nível ${p.need}`, h('div', { class: 'row' }, h('div', { class: 'bar grow' }, h('i', { style: `width:${lvlPct}%` })), h('span', { class: 'evo-n' + (p.lvlOk ? ' ok' : '') }, `Nv ${a.nivel}/${p.need}`)),
        p.lvlOk ? null : h('small', { class: 'muted' }, '💕 carinho, 🍎 comida e trabalho na fazendinha dão experiência')),
      step(p.misOk, 2, p.misOk ? 'Itens entregues' : 'Entregar estes itens', p.misOk ? null : h('div', { class: 'row wrap' }, ...p.rows.map((r) => chip(r)),
        h('button', { class: 'btn green small', disabled: !p.lvlOk || !p.itensOk, title: !p.lvlOk ? `Libera no nível ${p.need}` : '', onclick: () => { const r = G.deliverEvo(a); if (r) { play('fanfare'); toast('🧬 Itens entregues!'); updateHud(); draw(); paint(); } } }, !p.lvlOk ? `🔒 Nv ${p.need}` : '📦 Entregar'))),
      step(p.cristalOk, 3, `${GROW_ITEM.emoji} ${GROW_ITEM.nome}`, h('div', { class: 'row wrap' }, h('span', { class: 'evo-it' + (p.cristalOk ? ' ok' : '') }, `${GROW_ITEM.emoji} ${Math.min(p.cristal, p.cost)}/${p.cost}`),
        p.cristalOk ? null : h('span', { class: 'muted' }, '· fazer na 🛠️ Bancada:'), ...(p.cristalOk ? [] : p.craftRows.map((r) => chip(r))),
        p.cristalOk ? null : h('button', { class: 'btn blue small', disabled: !p.craftOk, title: p.bancada ? '' : 'Construa a Bancada de Trabalho', onclick: () => { if (G.craft(p.craftId)) { play('collect'); toast(`${GROW_ITEM.emoji} Cristal pronto!`); updateHud(); draw(); paint(); } } }, p.bancada ? '🛠️ Fazer' : '🔒 Precisa da Bancada')),
        p.cristalOk ? null : h('small', { class: 'muted' }, 'Também ganha subindo de nível, nos Pedidos e nos resgates.')),
      h('button', { class: 'btn gold evo-go' + (p.ok ? ' pointing' : ''), disabled: !p.ok, onclick: () => { close?.(); doEvolve(); } }, p.ok ? '🌟 Evoluir agora!' : `🌟 Evoluir (falta ${[!p.lvlOk && 'nível', !p.misOk && 'itens', !p.cristalOk && 'cristal'].filter(Boolean).join(', ')})`));
  }
  function doEvolve() {
    const old = SPECIES[a.sp].nome; const res = G.evolve(a); if (!res) return;
    play('hatch', 5); show.evolveFx(res.depois, a.shiny); draw();
    setTimeout(() => modal((box, close) => { box.append(h('div', { class: 'big' }, '🌟'), h('h2', {}, 'Evoluiu!'), h('p', {}, `${old} virou `, h('b', {}, SPECIES[res.depois].nome), '!'), res.novo ? h('p', {}, h('span', { class: 'tag-new' }, 'NOVO NO CÓDICE!')) : null, h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'Incrível!'))); }), 1300);
    setTimeout(flushNotices, 1400);
  }
  draw();
}
function festaModal() {
  modal((box, close) => {
    const s = S();
    box.append(h('div', { class: 'big' }, '⚡🔨'), h('h2', {}, 'Fusão do Trovão'));
    if (!G.fusaoLiberada()) { box.append(h('p', {}, 'No nível 6 a Forja libera a Fusão: dois companheiros Adultos emprestam energia para forjar um cristal especial.'), h('p', { class: 'muted' }, 'Só pela Fusão saem as feras do Trovão ⚡ e o Mítico!'), h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'Entendi'))); return; }
    if (s.fusao) {
      if (s.fusao.pronta) box.append(h('p', {}, 'A Fusão terminou e deixou um cristal especial! 💎'), h('div', { class: 'actions' }, h('button', { class: 'btn gold', onclick: () => { close(); go('ninho', { fusao: true }); } }, '🔨 Quebrar na Forja')));
      else box.append(h('p', {}, `A Fusão está carregando! Volte em ${fmtTime(s.fusao.ate - Date.now())}.`), h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'OK')));
      return;
    }
    const cand = G.fusaoCandidates();
    box.append(h('p', {}, 'Escolha 2 companheiros Adultos. Eles carregam a Forja por 1 minuto e sai um cristal especial. Eles continuam na sua equipe!'), h('p', { class: 'muted' }, 'Elementos diferentes e raros podem gerar uma fera do Trovão. Dois Lendários... talvez o Mítico!'));
    if (cand.length < 2) { box.append(h('p', {}, `Você tem ${cand.length} Adulto(s) livre(s). Precisa de 2!`), h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'OK'))); return; }
    const sel = []; const grid = h('div', { class: 'pickgrid' });
    const go2 = h('button', { class: 'btn gold', disabled: true, onclick: () => { if (G.startFusao(sel[0], sel[1])) { play('thunder'); close(); flushNotices(); go('amigos'); } } }, '⚡ Começar a Fusão!');
    for (const a of cand) { const c = monCard(a, () => { const i = sel.indexOf(a); if (i >= 0) { sel.splice(i, 1); c.style.outline = ''; } else if (sel.length < 2) { sel.push(a); c.style.outline = '5px solid #7df9ff'; } go2.disabled = sel.length !== 2; play('tap'); }); grid.append(c); }
    box.append(grid, h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: close }, 'Depois'), go2));
  });
}

// =========================== CÓDICE ===========================
let codexTab = 'todos';
const codexFilter = { els: new Set(), rars: new Set() };
// a janela de filtro: escolha os elementos e as raridades que quer ver (pode marcar vários)
function codexFilterModal() {
  play('tap');
  modal((box, close) => {
    const F = codexFilter;
    const draw = () => {
      box.innerHTML = '';
      const chip = (on, label, flip, style) => h('button', { class: 'opt' + (on ? ' on' : ''), style, onclick: () => { flip(); play('tap'); draw(); } }, label, on ? ' ✓' : '');
      box.append(h('h2', {}, '🔍 Filtro'),
        h('div', { class: 'sec-sub' }, 'Elementos'), h('div', { class: 'opts' }, ...ELEMENT_ORDER.concat('trovao').map((e) => chip(F.els.has(e), `${ELEMENTS[e].icone} ${ELEMENTS[e].nome}`, () => (F.els.has(e) ? F.els.delete(e) : F.els.add(e))))),
        h('div', { class: 'sec-sub' }, 'Raridade'), h('div', { class: 'opts' }, ...RARITY_ORDER.map((r) => chip(F.rars.has(r), `${'★'.repeat(RARITIES[r].estrelas)} ${RARITIES[r].nome}`, () => (F.rars.has(r) ? F.rars.delete(r) : F.rars.add(r)), `border-color:${RARITIES[r].cor}`))),
        h('div', { class: 'actions' }, h('button', { class: 'btn ghost', onclick: () => { F.els.clear(); F.rars.clear(); play('tap'); draw(); } }, '✖ Limpar'), h('button', { class: 'btn green', onclick: () => { close(); go('codice'); } }, '✔ Ver')));
    };
    draw();
  });
}
function renderCodice(sc) {
  const n = G.discoveredCount();
  sc.append(h('div', { class: 'title' }, '📖 Códice das Feras', h('small', {}, `${n}/${CODEX_TOTAL} formas descobertas`)));
  const goals = h('div', { class: 'goals' }, h('div', { class: 'codex-bar' }, h('i', { style: `width:${(n / CODEX_TOTAL) * 100}%` })));
  for (const [meta, item, q] of G.codexGoals()) goals.append(h('span', { class: 'goal' + (n >= meta ? ' done' : '') }, `${meta}: ${item === 'brilho' ? '🔷' : ITEMS[item].emoji}×${q}`));
  sc.append(goals);
  // abas: Obtidos (os seus, do mais novo ao mais antigo) · Todos · Filtro (elementos e raridades) · Época
  const F = codexFilter; const nF = F.els.size + F.rars.size;
  const passF = (s) => (!F.els.size || F.els.has(s.el)) && (!F.rars.size || F.rars.has(s.rar));
  const inTab = (s, k) => (k === 'epoca' ? isSeasonal(s.id) : k === 'obtidos' ? !!S().descobertos[s.id] : !isSeasonal(s.id));
  const tabs = h('div', { class: 'tabs' });
  for (const [k, label] of [['obtidos', '⭐ Obtidos'], ['todos', 'Todos']]) {
    const tot = SPECIES.filter((s) => inTab(s, k) && passF(s)); const got = tot.filter((s) => S().descobertos[s.id]).length;
    tabs.append(h('button', { class: 'tab' + (codexTab === k ? ' on' : ''), onclick: () => { codexTab = k; play('tap'); go('codice'); } }, k === 'obtidos' ? `${label} ${got}` : `${label} ${got}/${tot.length}`));
  }
  tabs.append(h('button', { class: 'tab filter-tab' + (nF ? ' on' : ''), onclick: () => codexFilterModal() }, '🔍 Filtro', nF ? h('i', { class: 'fcount' }, String(nF)) : null));
  { const tot = SPECIES.filter((s) => inTab(s, 'epoca') && passF(s)); const got = tot.filter((s) => S().descobertos[s.id]).length; tabs.append(h('button', { class: 'tab' + (codexTab === 'epoca' ? ' on' : ''), onclick: () => { codexTab = 'epoca'; play('tap'); go('codice'); } }, `🎉 Época ${got}/${tot.length}`)); }
  sc.append(tabs);
  if (nF) sc.append(h('div', { class: 'filter-chips' }, ...[...F.els].map((e) => h('span', { class: 'chip' }, ELEMENTS[e].icone, ' ', ELEMENTS[e].nome)), ...[...F.rars].map((r) => h('span', { class: 'chip', style: `border-color:${RARITIES[r].cor}` }, '★ ', RARITIES[r].nome)), h('button', { class: 'chip clear', onclick: () => { F.els.clear(); F.rars.clear(); play('tap'); go('codice'); } }, '✖ Limpar')));
  const grid = h('div', { class: 'grid' });
  const queue = [];
  if (codexTab === 'epoca') { const t = G.themeOn(); sc.append(h('p', { class: 'muted', style: 'margin:4px 6px' }, t ? `${THEMES[t].icone} Agora é época de ${THEMES[t].nome}! Bichos de época ficam com você para sempre.` : '🎉 Cada época do ano (Natal, Férias, Carnaval, Páscoa, Festa Junina e Halloween) traz bichos especiais. Eles ficam para sempre!')); }
  // obtidos: do mais recente ao mais antigo (quem foi descoberto antes de guardar a data usa a ordem de chegada na equipe)
  const when = (s) => { const v = S().descobertos[s.id]; if (typeof v === 'number') return v; const own = S().amigos.filter((a) => a.sp === s.id); return own.length ? Math.max(...own.map((a) => a.desde || a.uid)) : 0; };
  let list = SPECIES.filter((s) => inTab(s, codexTab) && passF(s));
  if (codexTab === 'obtidos') list = list.sort((x, y) => when(y) - when(x));
  if (!list.length) grid.append(h('p', { class: 'muted', style: 'grid-column:1/-1;text-align:center;padding:30px' }, codexTab === 'obtidos' ? 'Nenhum bicho com esse filtro ainda. Vá até a Forja! 🔨' : 'Nada com esse filtro.'));
  for (const s of list) {
    const known = !!S().descobertos[s.id]; const f = FAMILIES[s.fam];
    const img = h('img', { alt: '' });
    queue.push(() => { img.src = thumb(s.id, { silhouette: !known, size: 160 }); });
    const card = h('button', { class: 'mon' + (known ? '' : ' unknown'), style: `--rc:${rarColor(s.rar)};--bg:${known ? ELEMENTS[s.el].cores[1] : '#f1ecf8'}`, onclick: () => codexModal(s) },
      img, h('span', { class: 'corner2' }, codexNo(s.id)),
      h('div', { class: 'nm' }, known ? s.nome : '???'), h('div', { class: 'sub stars' }, stars(s.rar)));
    if (!known) card.append(recipeHint(s, f));
    grid.append(card);
  }
  sc.append(h('div', { class: 'scroll grow' }, grid));
  // desenha as figurinhas aos poucos, sem travar a tela
  let alive = true; cleanup = () => { alive = false; };
  const step = () => { if (!alive) return; const t = performance.now(); while (queue.length && performance.now() - t < 14) queue.shift()(); if (queue.length) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function recipeHint(s, f) {
  if (f.fusao) return h('div', { class: 'sub' }, '⚡ Fusão do Trovão');
  if (f.tema && s.stage === 0) return h('div', { class: 'sub' }, `${THEMES[f.tema].icone} ${G.themeOn() === f.tema ? 'Agora!' : THEMES[f.tema].periodo}`);
  if (s.stage > 0) return h('div', { class: 'sub' }, `🌟 Evolui no Nv ${EVOLVE_AT[s.stage - 1]}`);
  return h('div', { class: 'recipe' }, ...f.receita.map((id) => h('span', { class: G.has(id) ? '' : 'miss', title: ITEMS[id].nome }, ITEMS[id].emoji)));
}
// painel de trabalho: habilidades com nome e estrelas, bolsa e rendimento
function workPanel(spId, hide) {
  const sp = SPECIES[spId];
  const bag = 3 + RARITY_ORDER.indexOf(sp.rar) + sp.stage;
  return h('div', { class: 'work' },
    h('div', { class: 'sec-h' }, '🛠️ Trabalho na fazendinha'),
    h('div', { class: 'work-list' }, ...skillsOf(spId).map((k) => h('div', { class: 'wsk', title: SKILLS[k.id].desc },
      h('span', { class: 'ic' }, SKILLS[k.id].icone), h('span', { class: 'nm' }, hide ? '???' : SKILLS[k.id].nome), h('span', { class: 'stars' }, '★'.repeat(Math.min(7, k.nivel)))))),
    h('div', { class: 'row wrap', style: 'justify-content:center;gap:6px;margin-top:6px' }, h('span', { class: 'chip' }, `🎒 Bolsa: ${bag}`), h('span', { class: 'chip' }, `📦 ~${yieldOf(spId).toFixed(1)} itens por tarefa`)));
}
// linha da evolução: as 3 formas, as não descobertas em silhueta
function evoLine(spId, onPick) {
  const sp = SPECIES[spId]; const base = sp.fam * 3;
  const parts = [];
  for (let st = 0; st < 3; st++) {
    const id = base + st; const known = !!S().descobertos[id];
    if (st) parts.push(h('div', { class: 'evo-arrow' }, '➜', h('small', {}, `Nv ${EVOLVE_AT[st - 1]}`), SPECIES[id].arch !== SPECIES[id - 1].arch ? h('small', { class: 'morph' }, 'muda!') : null));
    const img = h('img', { alt: '' }); setTimeout(() => { img.src = thumb(id, { silhouette: !known, size: 128 }); }, 30 + st * 40);
    parts.push(h(onPick ? 'button' : 'div', { class: 'evo' + (id === spId ? ' on' : ''), onclick: onPick ? () => onPick(SPECIES[id]) : null }, img, h('span', {}, known ? SPECIES[id].nome : '???'), h('small', {}, SPECIES[id].estagio)));
  }
  return h('div', { class: 'evoline' }, ...parts);
}
function codexModal(s) {
  play('tap');
  modal((box, close) => {
    box.classList.add('sheet');
    const known = !!S().descobertos[s.id]; const f = FAMILIES[s.fam]; const el = ELEMENTS[s.el];
    const owned = S().amigos.filter((a) => a.sp === s.id).length;
    box.style.setProperty('--ec', el.cores[0]); box.style.setProperty('--ec2', el.cores[2]); box.style.setProperty('--rc', rarColor(s.rar));
    box.append(
      h('div', { class: 'sheet-head' },
        h('span', { class: 'num' }, codexNo(s.id)),
        h('span', { class: 'el-big' }, el.icone),
        h('div', { class: 'sheet-art' + (known ? '' : ' unk') }, h('img', { src: thumb(s.id, { silhouette: !known, size: 256 }) })),
        h('h2', {}, known ? s.nome : '???'),
        h('div', { class: 'row wrap', style: 'justify-content:center' }, rarBadge(s.rar), h('span', { class: 'stars', style: 'font-size:22px' }, stars(s.rar)), elChip(s.el), h('span', { class: 'chip' }, s.estagio)),
        h('p', { class: 'owned' }, !known ? 'Ainda não descoberto' : owned ? `Você tem ${owned} na equipe` : 'Já descoberto · nenhum na equipe agora')),
    );
    const body = h('div', { class: 'sheet-body' },
      h('div', { class: 'sheet-sec' }, h('div', { class: 'sec-h' }, '🧬 Evolução'), evoLine(s.id, (o) => { close(); codexModal(o); })),
      h('div', { class: 'sheet-sec' }, workPanel(s.id, !known)));
    box.append(body);
    const how = h('div', { class: 'sheet-sec' }, h('div', { class: 'sec-h' }, '🔨 Como conseguir'));
    if (f.tema) how.append(h('p', {}, `${THEMES[f.tema].icone} Bicho de ${THEMES[f.tema].nome}: só aparece na Forja de ${THEMES[f.tema].periodo}, usando ${ITEMS[THEME_ITEM[f.tema]].emoji} ${ITEMS[THEME_ITEM[f.tema]].nome}. Depois fica com você para sempre!`));
    if (f.tema && s.stage > 0) { /* evolução normal */ }
    if (f.fusao) how.append(h('p', {}, '⚡ Só sai de uma Fusão do Trovão (dois Adultos na Forja).'));
    else if (s.stage > 0) how.append(h('p', {}, `🔷 Evolui de ${S().descobertos[s.id - 1] ? SPECIES[s.id - 1].nome : '???'} no nível ${EVOLVE_AT[s.stage - 1]}, com ${EVOLVE_COST[s.stage - 1]} Cristal de Evolução.`));
    else {
      how.append(h('div', { class: 'row', style: 'justify-content:center;gap:14px' }, ...f.receita.map((id) => token(id, G.count(id), null, G.has(id) ? '' : 'off'))));
      const where = [...new Set(f.receita.map((id) => ITEMS[id].el ? regionOf(ITEMS[id].el).nome : id === 'orvalho' ? 'brilhos e Bancada' : ITEMS[id].recurso ? 'fazendinha e Bancada' : 'pedidos e resgates'))];
      how.append(h('p', { class: 'muted' }, '📍 Onde achar: ', where.join(' · ')));
    }
    const reg = regionOf(s.el);
    how.append(h('p', { class: 'muted', style: 'margin:2px 0 0' }, reg ? `🏞️ Trabalha 2× mais rápido em ${reg.nome}` : '🌩️ Fera da Fusão: forte em qualquer lugar'));
    body.append(how, h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'Fechar')));
  });
}

// =========================== PEDIDOS ===========================
function renderPedidos(sc) {
  sc.append(h('div', { class: 'title' }, '📜 Pedidos', h('small', {}, 'ajude e ganhe prêmios')));
  const wrap = h('div', { class: 'scroll grow' });
  if (S().diario.pendente) wrap.append(h('div', { class: 'card row', style: 'margin-bottom:14px' }, h('span', { style: 'font-size:54px' }, '🎁'), h('div', { class: 'grow' }, h('b', { style: 'font-size:22px' }, 'Presente do dia!'), h('div', { class: 'muted' }, `Você veio ${S().diario.serie} dia(s) seguidos 🔥`)), h('button', { class: 'btn gold', onclick: dailyModal }, 'Abrir')));
  G.fillOrders();
  if (!S().pedidos.length) wrap.append(h('div', { class: 'card' }, h('p', { style: 'font-size:20px' }, '🦸 Salve alguém em perigo no Mapa! Quem você salvar vai te fazer pedidos com prêmios.')));
  const list = h('div', { class: 'orders' });
  for (const o of S().pedidos) {
    const reg = REGIONS.find((r) => r.id === o.regiao);
    let want;
    if (o.tipo === 'itens') want = `Me traz ${o.qtd} ${ITEMS[o.item].emoji} ${ITEMS[o.item].nome}? (você tem ${G.count(o.item)})`;
    else if (o.tipo === 'amigo') want = `Um companheiro de ${ELEMENTS[o.el].icone} ${ELEMENTS[o.el].nome}${o.estagio ? ' (Jovem ou maior)' : ''} pode me ajudar um pouquinho?`;
    else want = `Descubra ${o.alvo} espécies no Códice! (agora: ${G.discoveredCount()})`;
    const p = o.premio;
    const ready = G.orderReady(o);
    list.append(h('div', { class: 'card order' }, h('img', { src: thumb(0, { npc: reg.resgate, size: 160 }) }),
      h('div', { class: 'grow' }, h('div', { class: 'who' }, o.quem), h('div', { class: 'want' }, want),
        h('div', { class: 'prize' }, h('span', { class: 'chip' }, `🪙 ${p.moedas}`), h('span', { class: 'chip' }, `⭐ ${p.xp} xp`), p.brilho ? h('span', { class: 'chip' }, '🔷 1') : null, p.runa ? h('span', { class: 'chip' }, '💠 1') : null, p.coroa ? h('span', { class: 'chip' }, '👑 1') : null),
        h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'btn green small' + (ready ? ' pointing' : ''), disabled: !ready, onclick: () => deliver(o) }, ready ? '🎁 Entregar' : 'Ainda não'), h('button', { class: 'btn ghost small', onclick: () => { G.skipOrder(o); play('pop'); go('pedidos'); } }, '🔄 Trocar')))));
  }
  wrap.append(list); sc.append(wrap);
}
function deliver(o) {
  const finish = (helper) => {
    const p = G.deliver(o, helper); if (!p) return; play('coin'); play('fanfare');
    modal((box, close) => { box.append(h('div', { class: 'big' }, '💝'), h('h2', {}, `${o.quem} adorou!`), h('div', { class: 'req' }, h('div', { class: 'r ok' }, `🪙 +${p.moedas}`), h('div', { class: 'r ok' }, `⭐ +${p.xp}`), p.brilho ? h('div', { class: 'r ok' }, '🔷 +1') : null, p.runa ? h('div', { class: 'r ok' }, '💠 +1') : null, p.coroa ? h('div', { class: 'r ok' }, '👑 +1') : null), h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'Oba!'))); });
    flushNotices(); go('pedidos');
  };
  if (o.tipo !== 'amigo') return finish();
  modal((box, close) => {
    box.append(h('h2', {}, 'Quem vai ajudar?'), h('p', { class: 'muted' }, 'Ele volta em 1 minuto e meio, com mais experiência!'));
    const grid = h('div', { class: 'pickgrid' });
    for (const a of G.orderHelpers(o)) grid.append(monCard(a, () => { close(); finish(a); }));
    box.append(grid);
  });
}
function dailyModal() {
  const g = G.claimDaily(); if (!g) return;
  play('fanfare');
  modal((box, close) => {
    box.append(h('div', { class: 'big', style: 'animation:bounce .6s' }, '🎁'), h('h2', {}, 'Presente do dia!'), h('p', {}, `${g.serie} dia(s) seguido(s) 🔥 — volte amanhã para um presente maior!`),
      h('div', { class: 'req' }, h('div', { class: 'r ok' }, `🪙 +${g.moedas}`), h('div', { class: 'r ok' }, '🔷 +1'), ...Object.entries(g.itens).map(([id, n]) => h('div', { class: 'r ok' }, `${ITEMS[id].emoji} +${n}`))),
      h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: () => { close(); if (screen === 'pedidos') go('pedidos'); } }, 'Obrigado!')));
  });
  updateHud();
}

// =========================== MOCHILA, MEDALHAS, AJUSTES ===========================
function bagModal() {
  modal((box, close) => {
    box.append(h('h2', {}, '🎒 Mochila'), h('p', { class: 'muted' }, 'Toque num item para saber onde achar.'));
    const info = h('p', { style: 'min-height:28px' });
    const wrap = h('div', { class: 'row wrap', style: 'justify-content:center;gap:14px' });
    const ids = Object.keys(ITEMS).filter((id) => !ITEMS[id].tema || G.count(id)).sort((a, b) => (ELEMENT_ORDER.indexOf(ITEMS[a].el) - ELEMENT_ORDER.indexOf(ITEMS[b].el)) || RARITY_ORDER.indexOf(ITEMS[a].rar) - RARITY_ORDER.indexOf(ITEMS[b].rar));
    for (const id of ids) {
      const it = ITEMS[id]; const n = G.count(id);
      wrap.append(token(id, n, () => { play('tap'); info.textContent = `${it.emoji} ${it.nome} — ${RARITIES[it.rar].nome}. ${it.tema ? `Item da época de ${THEMES[it.tema].nome} (${THEMES[it.tema].periodo}): chama bichos especiais na Forja.` : it.el ? 'Colhido em ' + regionOf(it.el).nome + '.' : id === 'orvalho' ? 'Aparece em todas as fazendinhas.' : it.recurso ? 'Vem das árvores, rochas, arbustos, canteiros ou do Forno.' : 'Ganho em pedidos, resgates, presentes e no Códice.'}`; }, n ? 'mini' : 'mini off'));
    }
    box.append(h('p', {}, `${GROW_ITEM.emoji} ${GROW_ITEM.nome}: `, h('b', {}, String(S().brilho)), h('span', { class: 'muted' }, ' (usado para evoluir)')), wrap, info, h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'Fechar')));
  });
}
function medalsModal() {
  modal((box, close) => {
    const got = Object.keys(S().conquistas).length;
    box.append(h('h2', {}, `🏅 Medalhas ${got}/${ACHIEVEMENTS.length}`));
    const g = h('div', { class: 'medals' });
    for (const a of ACHIEVEMENTS) g.append(h('div', { class: 'medal' + (S().conquistas[a.id] ? '' : ' off') }, h('div', { class: 'i' }, a.icone), h('b', {}, a.nome), h('small', {}, a.desc)));
    box.append(g, h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'Fechar')));
  });
}
function levelModal() {
  modal((box, close) => {
    const s = S();
    box.append(h('div', { class: 'big' }, '⭐'), h('h2', {}, `Nível ${s.nivel}`), h('p', {}, `${s.xp}/${G.playerXpNeed()} de experiência para o próximo nível.`),
      h('p', { class: 'muted' }, 'Ganhe experiência colhendo, descobrindo espécies, evoluindo, salvando pessoas e entregando pedidos.'),
      h('p', {}, s.nivel < 4 ? '🔓 Nível 4: 4º espaço na Forja' : s.nivel < 6 ? '🔓 Nível 6: Fusão do Trovão' : '🎉 Tudo liberado! Continue subindo para ganhar presentes.'),
      h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'OK')));
  });
}
// =========================== ATUALIZAÇÕES ===========================
// a versão nova baixa em segundo plano; o jogo avisa e só troca quando o jogador toca em "Atualizar".
// O progresso fica guardado no aparelho (separado dos arquivos do jogo), então nada se perde.
let swReg = null, updateReady = false;
function setupUpdates() {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    swReg = reg;
    const watch = (w) => { if (!w) return; if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(); w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(); }); };
    watch(reg.waiting); watch(reg.installing);
    reg.addEventListener('updatefound', () => watch(reg.installing));
    const check = () => reg.update().catch(() => {});
    setInterval(check, 15 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  }).catch(() => {});
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloading && updateReady) { reloading = true; location.reload(); } });
}
function showUpdate() {
  if (updateReady) return; updateReady = true;
  const bar = h('div', { class: 'update-bar' }, h('span', { class: 'e' }, '✨'), h('div', {}, h('b', {}, 'Versão nova do Brilhinhos!'), h('small', {}, 'Seus bichos, fazendinhas e personagem continuam iguais.')),
    h('button', { class: 'btn green small', onclick: () => doUpdate() }, '🔄 Atualizar'), h('button', { class: 'btn ghost small', onclick: () => { bar.remove(); updateReady = 'depois'; } }, 'Depois'));
  document.body.append(bar);
}
function doUpdate() {
  G.saveNow(); // guarda o progresso antes de trocar
  const w = swReg?.waiting; if (!w) { location.reload(); return; }
  updateReady = true; w.postMessage('atualizar');
  setTimeout(() => location.reload(), 2500); // se o aviso de troca não chegar
}
function optionsModal() {
  modal((box, close) => {
    const s = S();
    const sfx = h('button', { class: 'btn ' + (s.som ? 'green' : 'ghost'), onclick: () => { s.som = !s.som; setSfx(s.som); G.save(); close(); optionsModal(); } }, s.som ? '🔊 Sons ligados' : '🔈 Sons desligados');
    const mus = h('button', { class: 'btn ' + (s.musica ? 'green' : 'ghost'), onclick: () => { s.musica = !s.musica; setMusic(s.musica); G.save(); close(); optionsModal(); } }, s.musica ? '🎵 Música ligada' : '🎵 Música desligada');
    const musics = h('div', { class: 'track-list' }, ...TRACKS.map((t, i) => h('button', { class: 'track' + ((s.trilha || 0) === i && s.musica ? ' on' : ''), onclick: () => { s.trilha = i; s.musica = true; setMusic(true); setTrack(i); G.save(); play('tap'); close(); optionsModal(); } }, h('span', { class: 'e' }, t.icone), h('b', {}, t.nome), h('small', {}, t.desc), (s.trilha || 0) === i && s.musica ? h('i', {}, '▶ tocando') : null)));
    box.append(h('h2', {}, '⚙️ Ajustes'), h('div', { class: 'actions' }, sfx, mus), h('div', { class: 'sec-sub' }, '🎵 Música de fundo'), musics,
      h('div', { class: 'sec-sub' }, '🧒 Jogar com'), h('div', { class: 'actions' }, h('button', { class: 'btn ghost small', onclick: () => { close(); playerModal(); } }, h('img', { src: meThumb(64), style: 'width:30px;height:30px;border-radius:50%' }), ' ', G.playsDirect() ? 'Sem ninguém (toque direto)' : G.playsAsPet() ? `Bicho: ${meName()}` : 'Meu personagem', ' · trocar')),
      h('div', { class: 'actions' }, swReg?.waiting ? h('button', { class: 'btn green', onclick: () => { close(); doUpdate(); } }, '🔄 Atualizar agora') : h('button', { class: 'btn ghost small', onclick: (e) => { const b = e.currentTarget; b.textContent = '⏳ Procurando…'; if (!swReg) { b.textContent = 'Atualizações só no jogo instalado'; return; } swReg.update().then(() => setTimeout(() => { if (swReg.waiting) { close(); showUpdate(); } else b.textContent = '✅ Você já tem a versão mais nova'; }, 1500)).catch(() => { b.textContent = 'Sem internet agora'; }); } }, '🔄 Procurar atualização')),
      h('p', { class: 'muted', style: 'margin-top:20px' }, 'Brilhinhos não tem propaganda nem compras. Tudo se ganha jogando!'),
      h('div', { class: 'actions' }, h('button', { class: 'btn ghost small', onclick: () => { close(); resetModal(); } }, '🗑️ Começar de novo'), h('button', { class: 'btn', onclick: close }, 'Fechar')));
  });
}
function resetModal() {
  modal((box, close) => {
    box.append(h('div', { class: 'big' }, '⚠️'), h('h2', {}, 'Começar tudo de novo?'), h('p', {}, 'Todos os companheiros, itens e o Códice serão apagados. Peça ajuda a um adulto!'),
      h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: close }, 'Não, voltar'), h('button', { class: 'btn ghost', onclick: () => { G.resetGame(); close(); go('mapa'); } }, 'Sim, apagar tudo')));
  });
}

// =========================== GUIA (tutorial) ===========================
const guideSeen = {}; let guideTimer = 0;
const guideTime = (t) => Math.min(11000, Math.max(4000, 2200 + t.length * 60));
function updateGuide() {
  const s = S(); const gEl = $('#guide');
  document.querySelectorAll('#nav .pointing').forEach((b) => b.classList.remove('pointing'));
  let text = null, nav = null;
  const placed = s.amigos.some((a) => a.local);
  if (screen === 'boneco' && !s.boneco.criado) text = 'Monte o seu personagem do jeitinho que quiser! Depois é só tocar em Começar.';
  else if (s.tutorial < 2) { if (screen !== 'ninho') { text = 'E aí! Eu sou o Raiozinho ⚡ Vamos forjar seu primeiro companheiro na Forja do Trovão?'; nav = 'ninho'; } else text = 'Escolha o tipo de bicho e coloque 3 itens dele na bigorna (experimente 🍀 🍀 🍀) e toque em Forjar!'; }
  else if (s.tutorial === 2 && !placed) { if (screen !== 'fazenda' && screen !== 'ninho') { text = 'Mande seu companheiro para a Fazendinha! 🏡'; nav = 'fazenda'; } else if (screen === 'fazenda') text = 'Toque em 🐾 Bichos e depois em ➕ Colocar bicho!'; }
  else if (s.tutorial <= 3 && placed) { if (screen === 'fazenda') text = (G.playsDirect() ? 'Toque numa árvore 🌳, pedra ⛰️ ou canteiro para trabalhar.' : 'Toque no chão para andar! Toque numa árvore 🌳, pedra ⛰️ ou canteiro para trabalhar.') + ' Seu bicho explora sozinho: quando aparecerem bolhas, toque em 🎒 Pegar tudo! Toque nele para mandar cortar, minerar, plantar... depois ele volta a explorar.'; else { text = 'Vá até a Fazendinha colher itens! 🧺'; nav = 'fazenda'; } }
  else if (s.tutorial === 4 && !s.regioes.floresta.salvo) { if (screen === 'fazenda') text = 'A Vovó Margarida precisa de ajuda! Junte 3 Trevos e toque nela'; else { text = 'A Vovó Margarida está pedindo socorro na Floresta Viva!'; nav = 'fazenda'; } }
  else if (s.tutorial === 5) { text = 'Você é um herói! Agora veja os 📜 Pedidos, descubra receitas no 📖 Códice e conserte as pontes 🌉 no Mapa!'; setTimeout(() => { if (S().tutorial === 5) { S().tutorial = 6; G.save(); updateGuide(); } }, 9000); }
  if (modalOpen) text = null;
  // a dica fica o tempo de ler (mais longa, mais tempo) e some; a mesma dica só volta depois de 2 minutos
  const now = Date.now(); if (text && guideSeen[text] && now - guideSeen[text] > guideTime(text) && now - guideSeen[text] < 120000) text = null;
  document.body.classList.toggle('guiding', !!text);
  clearTimeout(guideTimer);
  if (!text) { gEl.hidden = true; return; }
  if (!guideSeen[text] || now - guideSeen[text] >= 120000) guideSeen[text] = now;
  guideTimer = setTimeout(updateGuide, Math.max(300, guideTime(text) - (now - guideSeen[text]) + 50));
  gEl.onclick = () => { guideSeen[text] = Date.now() - guideTime(text) - 10; updateGuide(); };
  gEl.hidden = false; $('p', gEl).textContent = text; $('img', gEl).src = thumb(GUIDE_SPECIES, { size: 128 });
  if (nav) $(`#nav [data-go=${nav}]`).classList.add('pointing');
}

// =========================== INÍCIO ===========================
function start() {
  G.load();
  window.__brilhinhos = G; // ajuda nos testes
  window.__eat = () => eatModal();
  setSfx(S().som);
  initStage($('#stage'));
  document.querySelectorAll('#nav button').forEach((b) => b.addEventListener('click', () => { play('tap'); go(b.dataset.go); }));
  $('#hud-bag').onclick = () => { play('tap'); bagModal(); };
  $('#hud-medals').onclick = () => { play('tap'); medalsModal(); };
  $('#hud-opts').onclick = () => { play('tap'); optionsModal(); };
  $('#hud-gift').onclick = () => { dailyModal(); };
  $('#hud-level').onclick = () => { play('tap'); levelModal(); };
  // o áudio só pode começar depois do primeiro toque
  const first = () => { unlockAudio(); setTrack(S().trilha || 0); setMusic(S().musica); window.removeEventListener('pointerdown', first); };
  window.addEventListener('pointerdown', first);
  setInterval(() => {
    const changed = G.tick();
    if (screen === 'fazenda') { farmSync?.(); farmSparkSync?.(); }
    updateHud();
  }, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) G.tick(); else G.save(); });
  $('#hud-me').onclick = () => { play('tap'); if (screen !== 'boneco') go('boneco', { back: screen === 'perfil' ? 'amigos' : screen }); };
  go(S().amigos.length ? 'mapa' : 'ninho'); // o personagem agora é opcional (fica em ⚙️ Ajustes → Jogar com)
  setTimeout(() => $('#splash').classList.add('hide'), 300); setTimeout(() => $('#splash').remove(), 1000);
  flushNotices();
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !location.hostname.match(/^(localhost|127\.)/)) setupUpdates();
}
start();
