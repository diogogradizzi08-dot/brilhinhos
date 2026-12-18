// Brilhinhos — bichos selvagens, batalha por turnos e captura com o Disco Estrelado (rodada 20).
// Atributos: Vida, Ataque, Defesa e Velocidade. Saem do animal (o corpo), da raridade, da forma
// (Filhote/Jovem/Adulto), do nível, dos "genes" de cada bicho (sempre os mesmos para ele) e do treino.
// Tipos: cada elemento é forte contra alguns e fraco contra outros. Golpes: um básico, os do elemento
// e um golpe especial no Adulto. Captura: só com o bicho ainda de pé (vida > 0) — quanto menos vida,
// mais fácil; se a vida zerar ele foge derrotado.
import { SPECIES, FAMILIES, ELEMENTS, RARITY_ORDER, REGIONS, ITEMS } from './data.js';
import * as G from './game.js';

const S = () => G.S;
const rnd = Math.random;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function hashN(n) { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return n >>> 0; }

// ---------- atributos ----------
export const STATS = [
  { id: 'hp', nome: 'Vida', icone: '❤️' }, { id: 'atq', nome: 'Ataque', icone: '⚔️' },
  { id: 'def', nome: 'Defesa', icone: '🛡️' }, { id: 'vel', nome: 'Velocidade', icone: '💨' },
];
// o corpo de cada animal: [vida, ataque, defesa, velocidade] (média ~60)
const BODY = {
  forte: [80, 70, 75, 35], tanque: [85, 55, 85, 30], rapido: [50, 62, 45, 85], equilibrado: [62, 62, 60, 60], voador: [55, 60, 48, 78],
  aquatico: [68, 60, 58, 62], bichinho: [48, 52, 66, 55], magico: [60, 66, 55, 68], cacador: [58, 78, 50, 70],
};
const ARCH_BODY = {
  urso: 'forte', mamute: 'tanque', rinoceronte: 'tanque', hipopotamo: 'tanque', golem: 'tanque', dino: 'forte', tartaruga: 'tanque', gliptodonte: 'tanque',
  triceratops: 'tanque', estegossauro: 'tanque', megaterio: 'forte', yeti: 'forte', crocodilo: 'forte', javali: 'forte', macaco: 'equilibrado',
  coelho: 'rapido', raposa: 'rapido', lontra: 'rapido', cavalo: 'rapido', cervo: 'rapido', porcoespinho: 'bichinho', sapo: 'equilibrado', pinguim: 'aquatico',
  lobo: 'cacador', felino: 'cacador', dentesabre: 'cacador', lagarto: 'equilibrado', salamandra: 'equilibrado', kitsune: 'magico', unicornio: 'magico', pegaso: 'voador',
  ave: 'voador', coruja: 'voador', morcego: 'voador', mariposa: 'voador', grifo: 'cacador', dragao: 'forte', fenix: 'magico', passarotrovao: 'voador', pterossauro: 'voador', dodo: 'equilibrado', quetzalcoatl: 'magico',
  peixe: 'aquatico', tubarao: 'cacador', megalodon: 'forte', arraia: 'aquatico', enguia: 'aquatico', aguaviva: 'magico', polvo: 'aquatico', boto: 'aquatico', plesiossauro: 'aquatico', amonite: 'bichinho',
  serpente: 'cacador', boitata: 'magico', besouro: 'bichinho', escorpiao: 'cacador', trilobita: 'bichinho',
};
const RAR_MUL = { comum: 1, incomum: 1.07, raro: 1.14, epico: 1.22, lendario: 1.32, mitico: 1.42 };
export const TRAIN_MAX = 10; // cada atributo pode ser treinado até 10 vezes
const baseOf = (spId) => { const s = SPECIES[spId]; const b = BODY[ARCH_BODY[s.arch] || 'equilibrado']; const k = RAR_MUL[s.rar] * (1 + s.stage * 0.12); return b.map((v) => v * k); };
// genes: de 0 a 15 em cada atributo, sempre os mesmos para aquele bicho
export const genesOf = (seed) => STATS.map((_, i) => hashN(seed * 7 + i * 131 + 17) % 16);
export function statsFor(spId, nivel, seed, treino = {}) {
  const b = baseOf(spId), g = genesOf(seed);
  const out = {};
  STATS.forEach((st, i) => {
    const core = Math.floor(((2 * b[i] + g[i]) * nivel) / 50);
    out[st.id] = (st.id === 'hp' ? core + nivel + 12 : core + 6) + Math.round((treino[st.id] || 0) * (st.id === 'hp' ? 2 : 1.5));
  });
  return out;
}
export const statsOf = (a) => statsFor(a.sp, a.nivel, a.uid * 13 + 5, a.treino);
export const power = (s) => Math.round(s.hp * 0.5 + s.atq + s.def + s.vel);

// ---------- tipos: quem é forte contra quem ----------
export const STRONG = {
  planta: ['agua', 'pedra'], agua: ['fogo', 'pedra'], fogo: ['planta', 'gelo'], vento: ['planta', 'eletrico'], gelo: ['planta', 'vento'],
  pedra: ['fogo', 'gelo', 'eletrico'], eletrico: ['agua', 'vento'], cosmo: ['cosmo', 'trovao'], trovao: ['agua', 'vento', 'cosmo'], normal: [],
};
export function typeMul(atkEl, defEl) {
  if (atkEl === 'normal') return 1;
  if ((STRONG[atkEl] || []).includes(defEl)) return 2;
  if ((STRONG[defEl] || []).includes(atkEl) || (atkEl === defEl && atkEl !== 'cosmo')) return 0.5;
  return 1;
}

// ---------- golpes ----------
// pow: força; prec: chance de acertar; rec: turnos para usar de novo
export const MOVES = {
  investida: { nome: 'Investida', el: 'normal', pow: 40, prec: 100, icone: '💥' },
  planta1: { nome: 'Chicote de Cipó', el: 'planta', pow: 45, prec: 100, icone: '🌿' }, planta2: { nome: 'Chuva de Folhas', el: 'planta', pow: 75, prec: 92, rec: 1, icone: '🍃' }, planta3: { nome: 'Floresta Furiosa', el: 'planta', pow: 105, prec: 88, rec: 2, icone: '🌳' },
  agua1: { nome: 'Jato d\'Água', el: 'agua', pow: 45, prec: 100, icone: '💧' }, agua2: { nome: 'Onda Gigante', el: 'agua', pow: 75, prec: 92, rec: 1, icone: '🌊' }, agua3: { nome: 'Maremoto', el: 'agua', pow: 105, prec: 88, rec: 2, icone: '🔱' },
  fogo1: { nome: 'Faísca de Fogo', el: 'fogo', pow: 45, prec: 100, icone: '🔥' }, fogo2: { nome: 'Bola de Fogo', el: 'fogo', pow: 75, prec: 92, rec: 1, icone: '☄️' }, fogo3: { nome: 'Erupção', el: 'fogo', pow: 105, prec: 88, rec: 2, icone: '🌋' },
  vento1: { nome: 'Rajada', el: 'vento', pow: 45, prec: 100, icone: '🌬️' }, vento2: { nome: 'Corte de Ar', el: 'vento', pow: 75, prec: 92, rec: 1, icone: '🪶' }, vento3: { nome: 'Furacão', el: 'vento', pow: 105, prec: 88, rec: 2, icone: '🌪️' },
  gelo1: { nome: 'Floco Gelado', el: 'gelo', pow: 45, prec: 100, icone: '❄️' }, gelo2: { nome: 'Raio de Gelo', el: 'gelo', pow: 75, prec: 92, rec: 1, icone: '🧊' }, gelo3: { nome: 'Nevasca', el: 'gelo', pow: 105, prec: 88, rec: 2, icone: '🏔️' },
  pedra1: { nome: 'Pedrada', el: 'pedra', pow: 45, prec: 100, icone: '🪨' }, pedra2: { nome: 'Avalanche', el: 'pedra', pow: 75, prec: 92, rec: 1, icone: '⛰️' }, pedra3: { nome: 'Terremoto', el: 'pedra', pow: 105, prec: 88, rec: 2, icone: '💎' },
  eletrico1: { nome: 'Choquinho', el: 'eletrico', pow: 45, prec: 100, icone: '⚡' }, eletrico2: { nome: 'Raio Elétrico', el: 'eletrico', pow: 75, prec: 92, rec: 1, icone: '🌩️' }, eletrico3: { nome: 'Supertrovão', el: 'eletrico', pow: 105, prec: 88, rec: 2, icone: '🔋' },
  cosmo1: { nome: 'Poeira Estelar', el: 'cosmo', pow: 45, prec: 100, icone: '✨' }, cosmo2: { nome: 'Raio Lunar', el: 'cosmo', pow: 75, prec: 92, rec: 1, icone: '🌙' }, cosmo3: { nome: 'Chuva de Cometas', el: 'cosmo', pow: 105, prec: 88, rec: 2, icone: '☄️' },
  trovao1: { nome: 'Faísca do Trovão', el: 'trovao', pow: 50, prec: 100, icone: '⚡' }, trovao2: { nome: 'Relâmpago', el: 'trovao', pow: 80, prec: 92, rec: 1, icone: '🌩️' }, trovao3: { nome: 'Fúria do Trovão', el: 'trovao', pow: 110, prec: 88, rec: 2, icone: '💠' },
};
// os golpes de um bicho: o básico e o do elemento sempre; o forte a partir do nível 8 (ou Jovem); o especial no Adulto
export function movesOf(spId, nivel) {
  const s = SPECIES[spId]; const e = s.el;
  const list = ['investida', e + '1'];
  if (nivel >= 8 || s.stage >= 1) list.push(e + '2');
  if (s.stage >= 2) list.push(e + '3');
  return list;
}

// ---------- treino: comidas que deixam um atributo mais forte para sempre ----------
export const TRAIN_ITEMS = { mel_vida: 'hp', suco_forca: 'atq', cha_escudo: 'def', bala_vento: 'vel' };
export function train(a, item) {
  const st = TRAIN_ITEMS[item]; if (!st || !G.has(item)) return false;
  a.treino ||= {}; if ((a.treino[st] || 0) >= TRAIN_MAX) return false;
  G.useItem(item); a.treino[st] = (a.treino[st] || 0) + 1; G.amigoAddXp(a, 5); G.save(); return true;
}

// ---------- bichos selvagens nos mundos ----------
export const WILD_MAX = 2;              // no máximo 2 por mundo ao mesmo tempo
export const WILD_EVERY = 3 * 60 * 1000; // aparece um novo a cada 3 minutos
export const WILD_LIFE = 12 * 60 * 1000; // e vai embora depois de 12 minutos
const RAR_W = [['comum', 58], ['incomum', 26], ['raro', 11], ['epico', 4], ['lendario', 1]];
export const wildsIn = (rid) => ((S().selvagens ||= {})[rid] ||= []).filter((w) => w.ate > Date.now());
export function wildLevelFor(rid) {
  const i = REGIONS.findIndex((r) => r.id === rid);
  return clamp(Math.round(2 + i * 2 + G.farmLevel(rid) * 0.8 + S().nivel * 0.5), 1, 30);
}
export function spawnWilds(rid, t = Date.now()) {
  const reg = REGIONS.find((r) => r.id === rid); if (!reg || !S().regioes[rid]?.aberta) return [];
  S().selvagens ||= {}; const list = (S().selvagens[rid] || []).filter((w) => w.ate > t); S().selvagens[rid] = list;
  S().selvagemDesde ||= {}; const last = S().selvagemDesde[rid] || 0;
  const novos = [];
  while (list.length < WILD_MAX && t - last >= WILD_EVERY * (novos.length + (list.length ? 1 : 0))) {
    const w = makeWild(rid, t); if (!w) break; list.push(w); novos.push(w); S().selvagemDesde[rid] = t;
    if (list.length >= 1 && novos.length >= 1 && last && t - last < WILD_EVERY * 2) break;
  }
  if (novos.length) G.save();
  return novos;
}
export function makeWild(rid, t = Date.now()) {
  const reg = REGIONS.find((r) => r.id === rid);
  let rar = weightedPick(RAR_W.filter(([r]) => G.rarityOpen(r)));
  let cands = FAMILIES.filter((f) => f.el === reg.el && !f.fusao && !f.tema && f.rar === rar);
  if (!cands.length) cands = FAMILIES.filter((f) => f.el === reg.el && !f.fusao && !f.tema);
  const f = pick(cands);
  const nivel = clamp(wildLevelFor(rid) + Math.floor(rnd() * 5) - 2, 1, 30);
  const stage = nivel >= 16 && rnd() < 0.4 ? 2 : nivel >= 7 && rnd() < 0.45 ? 1 : 0;
  const id = (S().nextWild = (S().nextWild || 1) + 1);
  return { id, sp: f.id * 3 + stage, nivel, shiny: rnd() < 1 / 60, ate: t + WILD_LIFE, seed: hashN(id * 977 + t % 100000) % 100000 };
}
function weightedPick(entries) { let tot = entries.reduce((s, [, w]) => s + w, 0), r = rnd() * tot; for (const [k, w] of entries) { if ((r -= w) <= 0) return k; } return entries[0][0]; }
export function removeWild(rid, id) { const l = S().selvagens?.[rid]; if (l) S().selvagens[rid] = l.filter((w) => w.id !== id); G.save(); }

// ---------- chefes: um por mundo, forte, não pode ser capturado; volta mais forte depois ----------
export const BOSS_REST = 20 * 60 * 1000; // depois de vencido, o chefe descansa 20 minutos
const BOSS_NAMES = { planta: 'Rei da Floresta', agua: 'Senhor das Marés', fogo: 'Guardião do Vulcão', vento: 'Dono dos Ventos', gelo: 'Rainha do Gelo', pedra: 'Gigante do Cânion', eletrico: 'Mestre dos Raios', cosmo: 'Guardião das Estrelas' };
export function bossOf(rid) {
  const reg = REGIONS.find((r) => r.id === rid); if (!reg || !S().regioes[rid]?.aberta) return null;
  const c = (S().chefes ||= {})[rid] || { vezes: 0, vencido: 0 };
  if (c.vencido && Date.now() - c.vencido < BOSS_REST) return null;
  const fams = FAMILIES.filter((f) => f.el === reg.el && !f.fusao && !f.tema && ['lendario', 'epico'].includes(f.rar));
  const f = fams[c.vezes % fams.length] || FAMILIES.find((x) => x.el === reg.el);
  const nivel = clamp(wildLevelFor(rid) + 5 + c.vezes * 3, 6, 40);
  return { id: 'chefe-' + rid, chefe: true, nomeChefe: BOSS_NAMES[reg.el] || 'Chefe', sp: f.id * 3 + 2, nivel, shiny: false, seed: 4242 + c.vezes, ate: Infinity, boost: 1.25 + c.vezes * 0.05 };
}
export const bossesView = (rid) => { const b = bossOf(rid); return b ? [b] : []; };
export const findFoe = (rid, id) => (String(id).startsWith('chefe-') ? bossOf(rid) : wildsIn(rid).find((x) => x.id === id) || null);

// ---------- a batalha ----------
function fighter(spId, nivel, seed, treino, extra = {}) {
  const st = statsFor(spId, nivel, seed, treino);
  return { sp: spId, nivel, st, hp: st.hp, max: st.hp, el: SPECIES[spId].el, moves: movesOf(spId, nivel), rec: {}, ...extra };
}
export function startBattle(rid, wildId, uid) {
  const w = findFoe(rid, wildId); const a = S().amigos.find((x) => x.uid === uid); if (!w || !a) return null;
  const wf = fighter(w.sp, w.nivel, w.seed, {}, { shiny: w.shiny, nome: w.chefe ? w.nomeChefe : SPECIES[w.sp].nome });
  if (w.chefe) { for (const k of ['atq', 'def', 'vel']) wf.st[k] = Math.round(wf.st[k] * w.boost); wf.max = wf.hp = Math.round(wf.st.hp * w.boost * 1.4); }
  return {
    rid, wildId, fim: null, log: [], turno: 1, usados: [uid], caidos: [], chefe: !!w.chefe,
    wild: wf,
    me: fighter(a.sp, a.nivel, a.uid * 13 + 5, a.treino, { uid, nome: G.nomeDe(a), shiny: a.shiny }),
  };
}
const lvlMul = (L) => (2 * L) / 5 + 2;
export function damage(att, def, moveId, roll = rnd()) {
  const m = MOVES[moveId]; const tm = typeMul(m.el, def.el); const stab = m.el === att.el ? 1.5 : 1;
  const crit = roll < 0.06 ? 1.5 : 1; const v = 0.85 + ((roll * 997) % 1) * 0.15;
  const dmg = Math.max(1, Math.floor(((lvlMul(att.nivel) * m.pow * (att.st.atq / Math.max(1, def.st.def))) / 50 + 2) * stab * tm * crit * v));
  return { dmg, tm, crit: crit > 1 };
}
// a IA escolhe: prefere o golpe que mais machuca, com um pouco de sorte
function aiMove(f, foe) {
  const ok = f.moves.filter((id) => !(f.rec[id] > 0));
  return ok.map((id) => ({ id, s: MOVES[id].pow * typeMul(MOVES[id].el, foe.el) * (MOVES[id].el === f.el ? 1.5 : 1) * (0.7 + rnd() * 0.6) })).sort((x, y) => y.s - x.s)[0].id;
}
function hit(b, who, moveId) {
  const att = who === 'me' ? b.me : b.wild, def = who === 'me' ? b.wild : b.me; const m = MOVES[moveId];
  if (m.rec) att.rec[moveId] = m.rec + 1;
  const ev = { tipo: 'golpe', quem: who, golpe: moveId, nome: att.nome };
  if (rnd() * 100 >= m.prec) { ev.errou = true; b.log.push(ev); return ev; }
  const d = damage(att, def, moveId); def.hp = Math.max(0, def.hp - d.dmg);
  Object.assign(ev, d); b.log.push(ev); return ev;
}
function tickRec(f) { for (const k in f.rec) if (f.rec[k] > 0) f.rec[k]--; }
// um turno: os dois agem; o mais rápido primeiro. Devolve a lista do que aconteceu (para a tela animar)
export function turn(b, action) {
  if (b.fim) return [];
  const evs = []; const start = b.log.length;
  const wildAct = () => { if (b.wild.hp > 0 && b.me.hp > 0) hit(b, 'wild', aiMove(b.wild, b.me)); };
  if (action.tipo === 'golpe') {
    if (!b.me.moves.includes(action.id) || b.me.rec[action.id] > 0) return [];
    const meFirst = b.me.st.vel > b.wild.st.vel || (b.me.st.vel === b.wild.st.vel && rnd() < 0.5);
    if (meFirst) { hit(b, 'me', action.id); wildAct(); } else { wildAct(); if (b.me.hp > 0) hit(b, 'me', action.id); }
  } else if (action.tipo === 'trocar') {
    const a = S().amigos.find((x) => x.uid === action.uid); if (!a || b.caidos.includes(a.uid) || a.uid === b.me.uid) return [];
    b.me = fighter(a.sp, a.nivel, a.uid * 13 + 5, a.treino, { uid: a.uid, nome: G.nomeDe(a), shiny: a.shiny });
    if (!b.usados.includes(a.uid)) b.usados.push(a.uid);
    b.log.push({ tipo: 'troca', uid: a.uid, nome: b.me.nome, gratis: !!action.gratis });
    if (!action.gratis) wildAct();
  } else if (action.tipo === 'disco') {
    const res = throwDisc(b, action.item || 'disco'); if (!res) return [];
    if (!res.pegou) wildAct();
  } else if (action.tipo === 'fugir') {
    b.fim = 'fugiu'; b.log.push({ tipo: 'fim', fim: 'fugiu' });
  }
  if (!b.fim) {
    tickRec(b.me); tickRec(b.wild); b.turno++;
    if (b.wild.hp <= 0) finish(b, 'venceu');
    else if (b.me.hp <= 0) { b.caidos.push(b.me.uid); b.log.push({ tipo: 'caiu', nome: b.me.nome }); if (!canSwitch(b).length) finish(b, 'perdeu'); }
  }
  return b.log.slice(start);
}
export const canSwitch = (b) => S().amigos.filter((a) => !b.caidos.includes(a.uid) && a.uid !== b.me.uid);
export const needSwitch = (b) => !b.fim && b.me.hp <= 0;

// ---------- captura com o Disco ----------
export const DISCS = { disco: { nome: 'Disco Estrelado', mul: 1 }, disco2: { nome: 'Disco Supernova', mul: 2 } };
const RAR_CATCH = { comum: 1, incomum: 0.85, raro: 0.65, epico: 0.42, lendario: 0.25, mitico: 0.12 };
export function catchChance(b, item = 'disco') {
  const w = b.wild; if (w.hp <= 0) return 0;
  const vida = w.hp / w.max; const lv = clamp(1 - (w.nivel - b.me.nivel) * 0.03, 0.6, 1.2);
  const base = (0.18 + (1 - vida) * 0.72) * RAR_CATCH[SPECIES[w.sp].rar] * DISCS[item].mul * lv;
  return clamp(base, 0.04, 0.97);
}
// palavra para a criança: em vez de porcentagem
export const chanceWord = (p) => (p >= 0.8 ? 'Muito fácil!' : p >= 0.55 ? 'Boa chance' : p >= 0.3 ? 'Pode dar!' : p >= 0.15 ? 'Difícil...' : 'Quase impossível');
export function throwDisc(b, item = 'disco') {
  if (b.fim || b.chefe || b.wild.hp <= 0 || !G.has(item)) return null;
  G.useItem(item);
  const p = catchChance(b, item); const pegou = rnd() < p;
  // balanços antes de abrir (0 a 3): quanto mais perto de pegar, mais balança
  const balancos = pegou ? 3 : Math.min(2, Math.floor((p + rnd() * 0.5) * 3));
  const ev = { tipo: 'disco', item, pegou, balancos, chance: p }; b.log.push(ev);
  if (pegou) finish(b, 'capturou');
  G.save(); return ev;
}

// ---------- fim: experiência, captura e o bicho sai do mapa ----------
export const xpFor = (w) => 4 + Math.round(w.nivel * 1.6 * RAR_MUL[SPECIES[w.sp].rar]);
function finish(b, fim) {
  b.fim = fim; const ev = { tipo: 'fim', fim };
  if (fim === 'venceu' || fim === 'capturou') {
    const xp = xpFor(b.wild); ev.xp = xp; ev.subiu = [];
    for (const uid of b.usados) { const a = S().amigos.find((x) => x.uid === uid); if (!a) continue; const n0 = a.nivel; G.amigoAddXp(a, b.caidos.includes(uid) ? Math.ceil(xp / 2) : xp); if (a.nivel > n0) ev.subiu.push({ uid, nome: G.nomeDe(a), nivel: a.nivel }); }
    G.addXp(fim === 'capturou' ? 4 : 3); S().moedas += 3 + Math.floor(b.wild.nivel / 2); ev.moedas = 3 + Math.floor(b.wild.nivel / 2);
    S().stats.vitorias = (S().stats.vitorias || 0) + 1;
    if (b.chefe) { const c = (S().chefes ||= {})[b.rid] ||= { vezes: 0, vencido: 0 }; c.vezes++; c.vencido = Date.now(); ev.premio = { brilho: 1, runa: 1, disco2: 2 }; G.addItem('runa', 1); G.addItem('disco2', 2); S().brilho += 1; S().moedas += 40; ev.moedas += 40; }
    if (fim === 'capturou') {
      const r = G.adopt(b.wild.sp, b.wild.shiny, b.wild.nivel); ev.amigo = r.amigo.uid; ev.novo = r.novo;
      S().stats.capturas = (S().stats.capturas || 0) + 1;
    }
  }
  b.log.push(ev);
  if (!b.chefe) removeWild(b.rid, b.wildId);
  G.save();
}
