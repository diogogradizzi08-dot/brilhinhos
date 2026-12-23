// Teste rápido das regras: node dev/test-logic.mjs
import * as D from '../js/data.js';
import * as G from '../js/game.js';
import * as W from '../js/world.js';
import * as B from '../js/battle.js';
import { forceTheme, themeOn } from '../js/season.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FALHOU:', m); } };
forceTheme('nenhum');
ok(D.BASE_FAMILIES === 150 && D.CODEX_TOTAL === D.FAMILIES.filter((f) => !f.tema).length * 3 && D.CODEX_TOTAL > 450, 'Códice: os 150 de sempre + os históricos e míticos');
{ const first = D.FAMILIES.findIndex((f) => f.mitico); ok(first === 172 && D.FAMILIES.slice(first).every((f) => f.mitico), 'os bichos novos entram depois de todos os antigos'); }
ok(D.codexNo(0) === '#001' && D.codexNo(449) === '#450' && D.codexNo(D.FAMILIES.find((f) => f.mitico).id * 3) === '#451', 'números do Códice: antigos iguais, novos depois');
ok(D.FAMILIES.filter((f) => f.tema).length === 22 && D.FAMILIES.filter((f) => f.tema === 'natal').length === 7, '22 famílias de época, 7 de Natal');
const keys = D.FAMILIES.filter((f) => f.receita).map((f) => D.recipeKey(f.receita));
ok(new Set(keys).size === keys.length, 'receitas únicas');
ok(D.FAMILIES.every((f) => !f.receita || f.receita.every((i) => D.ITEMS[i])), 'itens das receitas existem');
ok(new Set(D.SPECIES.map((s) => s.nome)).size === D.SPECIES.length, 'nomes únicos');
ok(D.skillsOf(0).length === 1 && D.skillsOf(449).length >= 4, 'raridade dá mais habilidades');

G.setState(G.newState()); const S = G.S;
ok(G.obrasOf('floresta').filter((o) => o.tipo === 'canteiro').length === 2, 'começa com 2 canteiros');
const r = G.mix(['trevo', 'trevo', 'trevo']); ok(r && r.exato, 'receita exata funciona');
const planta = r.amigo; ok(G.skillLevel(planta, 'semear') > 0, 'companheiro de planta semeia');
G.addItem('concha', 3); const ag = G.mix(['concha', 'concha', 'concha']).amigo; ok(G.skillLevel(ag, 'regar') > 0, 'companheiro de água rega');
G.placeAmigo(planta, 'floresta'); G.placeAmigo(ag, 'floresta');
let t = Date.now();
const plots = () => G.obrasOf('floresta').filter((o) => o.tipo === 'canteiro');
G.tick(t); ok(planta.task?.tipo === 'explorar' && planta.task.auto, 'sem ordem o bicho explora sozinho');
ok(G.petCommands(planta).some((c) => c.tipo === 'semear' && c.ok), 'o bicho de planta sabe plantar');
ok(G.commandPet(planta, 'semear') && planta.task?.tipo === 'semear', 'manda o bicho plantar (para de explorar)');
ok(!G.commandPet(ag, 'cortar'), 'não manda fazer o que ele não sabe');
G.tick(planta.task.fim + 10); ok(plots().some((c) => c.st === 'semeado') && planta.task?.tipo === 'explorar', 'o bicho plantou e voltou a explorar');
ok(G.commandPet(ag, 'regar'), 'manda o bicho de água regar'); G.tick(ag.task.fim + 10); ok(plots().some((c) => c.st === 'regado'), 'regou');
G.tick(Date.now() + 3600000); ok(ag.bolsa.length === G.bagCap(ag) && G.taskOf(ag) === 'cheio', 'explorando enche a bolsa e para');
const n0 = Object.values(G.S.itens).reduce((x, y) => x + y, 0); const gotB = G.collect(ag); ok(gotB.length && !ag.bolsa.length && ag.task?.tipo === 'explorar', 'Pegar tudo esvazia a bolsa e ele volta a explorar');
ok(Object.values(G.S.itens).reduce((x, y) => x + y, 0) + G.cochoState('floresta').comida >= n0, 'os itens da bolsa vão para o inventário');
G.setExplore(ag, false); ok(!ag.task && !G.explores(ag), 'desliga a exploração'); G.tick(Date.now() + 3600000); ok(!ag.task, 'desligado, fica parado');
G.setExplore(ag, true); ok(ag.task?.tipo === 'explorar', 'liga de novo');
// o jogador: corta, minera, cata; o recurso some e volta em 5 minutos
G.setState(G.newState());
const res = G.resourcesOf('floresta'); ok(res.some((x) => x.tipo === 'arvore') && res.some((x) => x.tipo === 'rocha') && res.some((x) => x.tipo === 'arbusto'), 'lote do meio tem árvore, rocha e arbusto');
const tree = res.find((x) => x.tipo === 'arvore'); const got = G.playerGather('floresta', tree.id);
ok(got.itens?.includes('madeira'), 'cortar dá madeira: ' + JSON.stringify(got));
ok(!G.resAlive('floresta', tree.id), 'a árvore some depois de cortada');
ok(G.playerGather('floresta', tree.id).erro, 'não dá para cortar de novo na hora');
ok(G.resAlive('floresta', tree.id, Date.now() + G.RESPAWN + 10), 'a árvore volta em 5 minutos');
const plot = G.obrasOf('floresta').find((o) => o.tipo === 'canteiro');
ok(G.playerPlant('floresta', plot.uid) && G.playerWater('floresta', plot.uid), 'o jogador planta e rega');
G.tick(Date.now() + G.GROW_TIME + 10); ok(G.harvestPlot('floresta', plot.uid) > 0, 'o jogador colhe');
// construir: escolher o lugar
G.addItem('madeira', 30); G.addItem('ferro', 10);
ok(!G.canPlace('floresta', 'bancada', 30, 30).ok, 'não constrói fora da área liberada');
ok(!G.canPlace('floresta', 'bancada', tree.x, tree.z).ok, 'não constrói em cima de árvore');
const spot = G.findSpot('floresta', 'bancada', 2, 2); ok(spot && G.build('floresta', 'bancada', spot[0], spot[1]), 'constrói a bancada onde escolheu');
ok(G.S.base.bancada && !G.buildState('bancada', 'floresta').ok, 'a bancada é única');
ok(!G.canPlace('floresta', 'cerca', spot[0], spot[1]).ok, 'não sobrepõe construção');
const cerca = G.build('floresta', 'cerca', ...G.findSpot('floresta', 'cerca', -3, -1)); ok(cerca, 'constrói enfeite');
ok(G.storeObra('floresta', cerca.uid) && !G.obrasOf('floresta').includes(cerca) && G.stored('cerca') === 1, 'guarda o enfeite no inventário');
const c2 = G.placeStored('floresta', 'cerca', ...G.findSpot('floresta', 'cerca', 3, 3)); ok(c2 && G.stored('cerca') === 0, 'coloca de novo de graça');
// aumentar: um lote vizinho de cada vez
ok(G.expandOptions('floresta').length === 4, '4 lotes vizinhos para abrir');
G.S.moedas = 999; G.addItem('trevo', 20); G.addItem('cogumelo', 5);
ok(!G.expand('floresta', '1,0') && G.expandState('floresta').precisa === 2, 'sem o nível da fazendinha não abre lote');
G.addFarmXp('floresta', G.farmXpNeed(1)); ok(G.farmLevel('floresta') === 2, 'fazendinha sobe de nível com experiência');
ok(!G.expand('floresta', '2,2'), 'não abre lote longe');
ok(G.expand('floresta', '1,0') && G.S.regioes.floresta.zonas.length === 2, 'abre o lote vizinho');
ok(G.resourcesOf('floresta').some((x) => x.id.startsWith('1,0:')), 'o lote novo tem recursos');
ok(W.ZONE_ORDER[0] === '0,0' && W.ZONE_ORDER.length === 25, 'grade de 25 lotes');
// missões, comedouro e evolução
G.setState(G.newState()); G.addItem('concha', 3);
const pet = G.mix(['concha', 'concha', 'concha']).amigo; G.placeAmigo(pet, 'floresta');
G.fillMissions('floresta');
ok(G.missions().some((m) => m.tipo === 'construir' && m.obra === 'comedouro'), 'com bicho na fazendinha pede para construir o comedouro');
ok(G.missions().some((m) => m.tipo === 'fazenda' && m.rid === 'floresta'), 'tem missão da fazendinha');
ok(!G.cochoState('floresta').ok, 'sem comedouro os bichos ficam com fome');
G.addItem('madeira', 30); G.addItem('fruta', 10); G.addItem('seixo', 10);
G.build('floresta', 'comedouro', ...G.findSpot('floresta', 'comedouro', 2, 3)); G.build('floresta', 'bebedouro', ...G.findSpot('floresta', 'bebedouro', -2, -1));
ok(G.cochoState('floresta').vazio && !G.cochoState('floresta').sede, 'o comedouro novo começa vazio');
ok(G.fillTrough('floresta', 'fruta', 2) === 2 && G.cochoState('floresta').ok, 'com comida no comedouro e o bebedouro ficam bem');
const mc = G.missions().find((m) => m.tipo === 'construir' && m.obra === 'comedouro'); ok(mc && G.missionReady(mc) && G.completeMission(mc.id), 'missão de construir se cumpre');
for (let i = 0; i < 3; i++) { G.addItem('concha', 3); G.placeAmigo(G.mix(['concha', 'concha', 'concha']).amigo, 'floresta'); }
G.fillMissions('floresta'); ok(!G.missions().some((m) => m.tipo === 'cocho'), 'comedouro não tem mais níveis');
G.amigoAddXp(pet, 500); G.S.brilho = 5; ok(G.canEvolve(pet).missao, 'evoluir pede a missão do bicho');
G.fillMissions('floresta'); const me = G.missions().find((m) => m.tipo === 'evolucao' && m.uid === pet.uid); ok(me, 'aparece a missão de evolução');
for (const [id, n] of Object.entries(me.pede)) G.addItem(id, n); ok(G.completeMission(me.id) && G.canEvolve(pet).ok, 'cumprida a missão, pode evoluir');
ok(G.S.nivel < 5 ? !G.rarityOpen('epico') : true, 'épico só a partir do nível 5');
// sobrevivência: fogueira, comida, comedouro que esvazia e energia
G.setState(G.newState()); G.addItem('madeira', 20); G.addItem('seixo', 10); G.addItem('fruta', 10); G.addItem('orvalho', 5); G.addItem('ferro', 5);
ok(G.buildState('canteiro', 'floresta').lim === 3, 'canteiros cabem pelo nível da fazendinha (nível 1 = 3)');
ok(!G.buildState('fogao', 'floresta').ok, 'forno de barro pede a fogueira antes');
ok(G.build('floresta', 'fogueira', ...G.findSpot('floresta', 'fogueira', 2, 2)), 'constrói a fogueira');
ok(G.cook('floresta', 'fogueira', 'espetinho') === 2 && G.S.itens.espetinho === 2, 'cozinha espetinho na fogueira');
G.S.energia = 10; ok(G.eat('espetinho') && G.energy() === 35, 'comer recupera energia');
const res2 = G.resourcesOf('floresta').find((x) => x.tipo === 'rocha'); G.playerGather('floresta', res2.id); ok(G.energy() < 35, 'trabalhar cansa');
G.addItem('concha', 3); const pp = G.mix(['concha', 'concha', 'concha']).amigo; G.placeAmigo(pp, 'floresta');
G.build('floresta', 'comedouro', ...G.findSpot('floresta', 'comedouro', -2, -2)); G.build('floresta', 'bebedouro', ...G.findSpot('floresta', 'bebedouro', 1, -2));
ok(G.cochoState('floresta').fome, 'comedouro novo vem vazio');
const pl2 = G.obrasOf('floresta').find((o) => o.tipo === 'canteiro'); G.playerPlant('floresta', pl2.uid); G.playerWater('floresta', pl2.uid); G.tick(Date.now() + G.GROW_TIME + 10);
const fr0 = G.S.itens.fruta || 0; ok(G.harvestPlot('floresta', pl2.uid) && G.cochoState('floresta').itens.fruta >= 1 && (G.S.itens.fruta || 0) === fr0, 'a colheita vai direto para a cesta do comedouro');
ok(G.cochoState('floresta').ok, 'com comida na cesta os bichos ficam bem');
ok(G.has('fruta', fr0 + 1), 'a comida da cesta conta como item');
G.S.energia = 10; G.S.itens.fruta = 0; ok(G.eat('fruta') && !G.cochoState('floresta').comida, 'dá para comer a fruta da cesta');
G.fillTrough('floresta', 'espetinho', 1); G.tick(Date.now()); G.tick(Date.now() + 4 * 3600000); ok(G.cochoState('floresta').vazio && G.cochoState('floresta').fome, 'os bichos comem e a cesta esvazia');
// sem semeador não planta
G.setState(G.newState()); G.addItem('concha', 3); const so = G.mix(['concha', 'concha', 'concha']).amigo; G.placeAmigo(so, 'floresta');
ok(!G.commandPet(so, 'semear') && plots().every((c) => c.st === 'vazio'), 'sem semeador não planta');
// forja: mínimo de 3 itens, toda receita tem 3+, e o começo tem variedade de elementos
G.setState(G.newState()); ok(G.mix(['trevo']) === null && G.mix(['trevo', 'concha']) === null, 'forja exige 3 itens');
ok(D.FAMILIES.every((f) => !f.receita || f.receita.length >= 3), 'toda receita tem 3 itens');
// tipos da forja: cada tipo só com os itens dele + comuns
G.setState(G.newState()); ok(G.mix(['trevo', 'concha', 'brasa']) === null, 'não mistura tipos diferentes');
ok(G.mix(['orvalho', 'orvalho', 'orvalho']) === null, 'só itens comuns não forja');
{ let certo = 0; for (let i = 0; i < 40; i++) { G.setState(G.newState()); const r2 = G.mix(['brasa', 'brasa', 'orvalho']); if (D.SPECIES[r2.amigo.sp].el === 'fogo') certo++; } ok(certo === 40, 'itens de fogo + comum sempre dão bicho de fogo: ' + certo); }
ok(D.FAMILIES.every((f) => !f.receita || new Set(f.receita.map((i) => D.ITEMS[i].el).filter(Boolean)).size <= 1), 'toda receita usa um tipo só');
ok(G.forgeItemFits('madeira', 'gelo') && G.forgeItemFits('floco', 'gelo') && !G.forgeItemFits('brasa', 'gelo'), 'na forja de gelo: comuns e gelo, nada de fogo');
{ const st = G.newState(); ok(new Set(Object.keys(st.itens).map((k) => D.ITEMS[k].el).filter(Boolean)).size >= 5, 'mochila inicial com vários elementos'); }
{ let up = 0; for (let i = 0; i < 400; i++) { G.setState(G.newState()); G.addItem('onda', 1); const r3 = G.mix(['onda', 'concha', 'concha']); if (D.RARITY_ORDER.indexOf(D.SPECIES[r3.amigo.sp].rar) >= 1) up++; } ok(up > 110, 'item incomum puxa raridade: ' + up + '/400'); }
{ let tema = 0; for (let i = 0; i < 200; i++) { G.setState(G.newState()); const r4 = G.mix(['trevo', 'trevo', 'orvalho']); if (D.isSeasonal(r4.amigo.sp)) tema++; } ok(tema === 0, 'fora de época não sai bicho de época'); }
// época: com o item da época sai bicho especial, e ele fica para sempre
forceTheme('natal'); ok(themeOn() === 'natal', 'época forçada');
G.setState(G.newState()); G.addItem('enfeite', 3);
const n1 = G.mix(['enfeite', 'trevo', 'trevo']); ok(n1 && D.FAMILIES[D.SPECIES[n1.amigo.sp].fam].tema === 'natal', 'item de Natal chama bicho de Natal');
ok(G.discoveredCount() === 0 && G.seasonalCount() === 1, 'bicho de época conta à parte do Códice');
forceTheme('nenhum'); ok(G.S.amigos.length === 1 && D.isSeasonal(G.S.amigos[0].sp), 'depois da época o bicho continua na equipe');
ok(G.mix(['enfeite', 'enfeite', 'trevo']) && !D.isSeasonal(G.S.amigos[1].sp), 'fora da época o enfeite vale como item comum');
// jogo antigo (versão 3) vira terreno em lotes
{
  const old = G.newState(); old.v = 3; old.regioes.floresta.fazenda = 3; old.regioes.floresta.cant = [{ st: 'pronto' }, { st: 'vazio' }, { st: 'regado', ate: 5 }]; old.base = { bancada: true, forno: true, casinha: 1, totem: false, fila: 2 };
  delete old.boneco; for (const k in old.regioes) { delete old.regioes[k].zonas; delete old.regioes[k].obras; delete old.regioes[k].rec; }
  globalThis.localStorage = { getItem: () => JSON.stringify(old), setItem() {} };
  const s = G.load();
  ok(s.v === 4 && s.regioes.floresta.zonas.length === 5, 'migra: nível 3 vira 5 lotes');
  ok(G.obrasOf('floresta').filter((o) => o.tipo === 'canteiro').length === 3 && G.obrasOf('floresta').some((o) => o.st === 'pronto'), 'migra: canteiros com o que estava plantado');
  ok(G.countBuilt('bancada') === 1 && G.countBuilt('forno') === 1 && G.countBuilt('casinha') === 1 && s.base.fila === 2, 'migra: construções no lugar');
  ok(s.boneco && !s.boneco.criado, 'migra: pede para criar o personagem');
}
// canteiro: escolher o que plantar
{ G.setState(G.newState()); const pl = G.obrasOf('floresta').find((o) => o.tipo === 'canteiro');
  ok(!G.playerPlant('floresta', pl.uid, 'tomate'), 'tomate só libera no nível 3');
  ok(G.playerPlant('floresta', pl.uid, 'cenoura') && pl.planta === 'cenoura' && G.S.semente === 'cenoura', 'planta cenoura');
  G.playerWater('floresta', pl.uid); ok(pl.ate - pl.ini === D.CROPS.cenoura.tempo, 'cada planta cresce no seu tempo');
  G.tick(pl.ate + 10); const c0 = G.count('cenoura'); ok(G.harvestPlot('floresta', pl.uid) === 2 && G.count('cenoura') === c0 + 2 && G.lastHarvest === 'cenoura', 'colhe cenoura'); }
// menino ou menina
{ const K = await import('../js/kidlook.js'); const k = K.defaultKid(); k.genero = 'menino'; k.cabelo.estilo = 'chiquinhas'; k.baixo.tipo = 'saia'; k.acess.laco = { on: true, cor: '#f00' }; K.fitGender(k);
  ok(k.cabelo.estilo === 'curto' && k.baixo.tipo === 'short' && !k.acess.laco, 'menino não fica com itens de menina');
  ok(!K.allowed('menino', 'colar', 'coracao') && K.allowed('menina', 'colar', 'coracao') && !K.allowed('menina', 'cabelo', 'moicano'), 'cada um vê só o que é seu');
  let bad = 0; for (let i = 0; i < 200; i++) { const r2 = K.randomKid(Object.assign(K.defaultKid(), { genero: 'menino' })); if (r2.acess.laco || r2.baixo.tipo === 'saia' || r2.topo.tipo === 'vestido') bad++; } ok(!bad, 'surpresa de menino sem itens de menina: ' + bad); }
// misturas diferentes dão bichos diferentes; a mesma mistura tende a repetir
{ const fams = (mixItems) => { const c = {}; for (let i = 0; i < 300; i++) { G.setState(G.newState()); for (const id of mixItems) G.addItem(id, 1); const r = G.mix(mixItems); c[D.FAMILIES[D.SPECIES[r.amigo.sp].fam].arch] = (c[D.FAMILIES[D.SPECIES[r.amigo.sp].fam].arch] || 0) + 1; } return c; };
  const a = fams(['trevo', 'madeira', 'fruta']), b = fams(['trevo', 'orvalho', 'ferro']);
  const top = (c) => Object.entries(c).sort((x, y) => y[1] - x[1])[0];
  ok(top(a)[1] > 30 && top(a)[0] !== top(b)[0], 'mistura muda o bicho: ' + JSON.stringify(top(a)) + ' x ' + JSON.stringify(top(b)));
  ok(Object.keys(a).length >= 3, 'mas ainda há surpresa: ' + Object.keys(a).join(',')); }
{ forceTheme('natal'); const seen = new Set(); for (let i = 0; i < 200; i++) { G.setState(G.newState()); const its = [['enfeite', 'trevo', 'trevo'], ['enfeite', 'floco', 'floco'], ['enfeite', 'pena', 'pena'], ['enfeite', 'madeira', 'fruta']][i % 4]; for (const id of its) G.addItem(id, 1); const r = G.mix(its); seen.add(D.FAMILIES[D.SPECIES[r.amigo.sp].fam].arch); } forceTheme('nenhum'); ok(seen.size >= 4, 'no Natal saem vários animais: ' + [...seen].join(',')); }
// evolução: o plano mostra o que falta e dá para entregar e evoluir pela ficha
{ G.setState(G.newState()); const a = G.mix(['concha', 'concha', 'concha']).amigo; let p = G.evoPlan(a);
  ok(p && !p.lvlOk && !p.ok && p.rows.length === 3, 'plano de evolução: falta nível');
  a.nivel = 5; ok(G.deliverEvo(a) === null, 'sem os itens não entrega');
  for (const [id, n] of Object.entries(G.evoNeeds(a))) G.addItem(id, n);
  ok(G.deliverEvo(a) && a.evoOk[0], 'entrega a missão de evolução pela ficha');
  G.S.brilho = 0; G.S.base.bancada = true; G.addItem('barra', 2); G.addItem('fruta', 3); p = G.evoPlan(a);
  ok(!p.cristalOk && p.craftOk && G.craft(p.craftId) && G.evoPlan(a).ok, 'faz o cristal na bancada e fica pronto');
  const sp0 = a.sp; ok(G.evolve(a) && a.sp === sp0 + 1, 'evolui'); }
// bichos históricos e míticos: receita própria, um tipo só, e saem na forja
{ const M = D.FAMILIES.filter((f) => f.mitico); ok(M.length >= 20 && M.every((f) => f.receita && D.RECIPE_INDEX[D.recipeKey(f.receita)] === f.id), 'cada histórico/mítico tem receita própria');
  G.setState(G.newState()); G.S.nivel = 30; const fe = M.find((f) => f.arch === 'fenix'); for (const id of fe.receita) G.addItem(id, 1);
  const r = G.mix(fe.receita); ok(r && r.exato && r.fam.id === fe.id && D.SPECIES[r.amigo.sp].nome === 'Fenixinha', 'a receita da Fênix forja a Fênix');
  ok(G.discoveredCount() === 1 && G.seasonalCount() === 0, 'mítico conta no Códice, não na época'); }
// batalha, tipos, treino e captura (rodada 20)
{ G.setState(G.newState()); ok(G.count('disco') === 5, 'começa com 5 discos');
  ok(B.typeMul('agua', 'fogo') === 2 && B.typeMul('fogo', 'agua') === 0.5 && B.typeMul('normal', 'pedra') === 1, 'tabela de tipos');
  const sp = D.FAMILIES.find((f) => f.el === 'fogo' && !f.tema).id * 3; const s5 = B.statsFor(sp, 5, 1), s20 = B.statsFor(sp, 20, 1);
  ok(s20.hp > s5.hp && s20.atq > s5.atq, 'atributos crescem com o nível'); ok(B.statsFor(sp + 2, 20, 1).atq > s20.atq, 'o Adulto é mais forte');
  ok(B.movesOf(sp, 1).length === 3 && B.movesOf(sp + 2, 20).length === 4 && B.movesOf(sp + 2, 20).includes('fogo3'), 'golpes: 3 desde o começo, golpe final no Adulto');
  ok(D.SPECIES.every((s) => new Set(B.movesOf(s.id, 1).map((m) => B.MOVES[m].anim)).size >= 3), 'todo bicho tem 3 tipos de golpe diferentes desde o começo');
  const a = G.mix(['brasa', 'brasa', 'brasa']).amigo; const atq0 = B.statsOf(a).atq; G.addItem('suco_forca', 1); ok(B.train(a, 'suco_forca') && B.statsOf(a).atq > atq0, 'treino deixa mais forte');
  ok(!G.forgeItemFits('disco', 'fogo') && !G.forgeItemFits('suco_forca', 'fogo'), 'disco e treino não vão para a Forja');
  // um selvagem aparece na Floresta e a batalha acontece até o fim
  const rid = 'floresta'; G.S.selvagemDesde = {}; const nov = B.spawnWilds(rid); ok(nov.length >= 1 && B.wildsIn(rid).length <= B.WILD_MAX, 'bicho selvagem aparece no mundo');
  a.nivel = 25; let b = B.startBattle(rid, B.wildsIn(rid)[0].id, a.uid); ok(b && b.wild.hp > 0, 'batalha começa');
  for (let i = 0; i < 40 && !b.fim; i++) B.turn(b, { tipo: 'golpe', id: b.me.moves.find((m) => !(b.me.rec[m] > 0)) });
  ok(b.fim === 'venceu' && b.log.some((e) => e.tipo === 'golpe' && e.dmg > 0) && !B.wildsIn(rid).some((w) => w.id === b.wildId), 'vence e o bicho sai do mapa');
  // captura: com o bicho bem fraquinho e muitos discos, uma hora pega e vem para a equipe
  G.S.selvagemDesde = {}; B.spawnWilds(rid); const w = B.wildsIn(rid)[0]; const n0 = G.S.amigos.length; G.addItem('disco', 30);
  b = B.startBattle(rid, w.id, a.uid); b.wild.hp = 1; ok(B.catchChance(b) > B.catchChance({ ...b, wild: { ...b.wild, hp: b.wild.max } }), 'com menos vida é mais fácil capturar');
  for (let i = 0; i < 30 && !b.fim; i++) { B.turn(b, { tipo: 'disco' }); if (!b.fim) b.wild.hp = 1; b.me.hp = b.me.max; }
  ok(b.fim === 'capturou' && G.S.amigos.length === n0 + 1 && G.S.amigos.at(-1).nivel === b.wild.nivel, 'captura e o bicho entra na equipe no nível dele');
  const b2 = { ...b, fim: null, wild: { ...b.wild, hp: 0 } }; ok(B.catchChance(b2) === 0, 'com a vida zerada não dá para capturar'); }
// presente na árvore, caminha e chuveiro
{ G.setState(G.newState()); const rid = 'floresta'; const id = G.giftTree(rid); ok(id && G.resourcesOf(rid).find((r) => r.id === id)?.tipo === 'arvore', 'aparece presente numa árvore');
  const out = G.playerGather(rid, id); ok(out.presente && Object.keys(out.presente).length && !G.S.regioes[rid].presente, 'cortar a árvore dá o presente');
  ok(D.BUILDINGS.cama && D.BUILDINGS.chuveiro, 'caminha e chuveiro existem'); }
// equilíbrio: o selvagem acompanha a equipe, não o nível do jogador
{ G.setState(G.newState()); G.S.nivel = 25; for (const lv of [11, 12, 11]) G.adopt(D.FAMILIES[0].id * 3 + 1, false, lv);
  G.S.selvagens = { floresta: [{ id: 99, sp: 0, nivel: 26, ate: Date.now() + 99999, seed: 1 }] }; G.S.selvagemDesde = {};
  B.spawnWilds('floresta'); const lv = B.wildsIn('floresta').map((w) => w.nivel);
  ok(lv.length && lv.every((n) => n >= 7 && n <= 13) && !lv.includes(26), 'selvagens da Floresta perto do nível da equipe (e o nível 26 antigo some): ' + lv); }
// golpes especiais: escudo, rugido, cura e ataque rápido funcionam
{ G.setState(G.newState()); const a = G.mix(['trevo', 'trevo', 'trevo']).amigo; a.nivel = 10; const fresh = () => { G.S.selvagemDesde = {}; G.S.selvagens = {}; B.spawnWilds('floresta'); return B.startBattle('floresta', B.wildsIn('floresta')[0].id, a.uid); };
  let b = fresh(); b.me.moves = ['escudo', 'rugido', 'curar', 'rapida']; b.me.hp = 5;
  B.turn(b, { tipo: 'golpe', id: 'escudo' }); ok(b.me.mods.def?.mult > 1 || b.fim, 'escudo aumenta a defesa');
  if (!b.fim) { B.turn(b, { tipo: 'golpe', id: 'rugido' }); ok(b.wild.mods.atq?.mult < 1 || b.fim || b.log.some((e) => e.errou), 'rugido diminui o ataque do outro'); }
  b = fresh(); b.me.moves = ['curar']; b.me.hp = 1; b.wild.st.atq = 1; const h0 = b.me.hp; B.turn(b, { tipo: 'golpe', id: 'curar' }); ok(b.me.hp > h0, 'cura recupera vida');
  b = fresh(); b.me.moves = ['rapida']; b.me.st.vel = 1; b.wild.st.vel = 999; const ev = B.turn(b, { tipo: 'golpe', id: 'rapida' }); ok(ev.find((e) => e.tipo === 'golpe')?.quem === 'me', 'ataque rápido vai primeiro'); }
// o chefe é o desafio final: só luta com todos os lotes abertos
{ G.setState(G.newState()); const a = G.mix(['trevo', 'trevo', 'trevo']).amigo; const boss = B.bossOf('floresta');
  ok(boss && boss.trancado && boss.faltam > 0 && !B.startBattle('floresta', boss.id, a.uid), 'chefe trancado até abrir todos os lotes');
  G.S.regioes.floresta.zonas = [...W.ALL_ZONES]; ok(!B.bossOf('floresta').trancado && B.startBattle('floresta', boss.id, a.uid), 'com todos os lotes abertos dá para enfrentar o chefe'); }
// desviar do golpe
{ G.setState(G.newState()); const a = G.mix(['trevo', 'trevo', 'trevo']).amigo; a.nivel = 10;
  const run = (q) => { G.S.selvagemDesde = {}; G.S.selvagens = {}; B.spawnWilds('floresta'); const b = B.startBattle('floresta', B.wildsIn('floresta')[0].id, a.uid); b.me.max = b.me.hp = 9999; b.wild.max = b.wild.hp = 99999; b.wild.moves = ['investida']; b.wild.st.vel = 1; b.wild.st.atq = 40; b.wild.nivel = 10; b.wild.el = 'planta'; let ped = 0; const evs = [];
    for (let i = 0; i < 40; i++) evs.push(...B.turn(b, { tipo: 'golpe', id: 'investida' }, () => { ped++; return q; })); return { ped, w: evs.filter((e) => e.quem === 'wild'), me: evs.filter((e) => e.quem === 'me'), b }; };
  const r2 = run(2), r1 = run(1), r0 = run(0); const media = (r) => { const d = r.w.filter((e) => e.dmg); return d.reduce((t, e) => t + e.dmg, 0) / d.length; };
  ok(r2.ped === 20 && r2.w.filter((e) => e.desviou && !e.dmg).length === 20, 'desvio perfeito não leva dano e pede 1 turno de fôlego: ' + r2.ped);
  ok(r0.ped === 40 && r1.w.every((e) => e.raspao) && media(r1) < media(r0) * 0.75, 'de raspão leva metade');
  ok(B.dodgeQuality(0, 0.2) === 2 && B.dodgeQuality(-0.3, 0.2) === 1 && B.dodgeQuality(0.5, 0.2) === 0, 'a hora certa do toque'); }
{ // ninguém cai com um golpe só, e os selvagens fortes demais da versão antiga vão embora
  const { FAMILIES: FF } = await import('../js/data.js'), GG = await import('../js/game.js'), BB = await import('../js/battle.js'), WW = await import('../js/world.js');
  GG.setState(GG.newState()); GG.S.regioes.floresta.aberta = true; GG.S.regioes.floresta.zonas = [...WW.ALL_ZONES];
  const fraco = GG.adopt(FF.find((f) => f.el === 'agua').id * 3, false, 3).amigo;
  const velho = { ...BB.makeWild('floresta'), nivel: 30, ate: Date.now() + 1e7 }; let caiu = 0, golpes = 0;
  for (let i = 0; i < 300; i++) {
    GG.S.selvagens = { floresta: [velho] }; const b = BB.startBattle('floresta', i % 2 ? velho.id : 'chefe-floresta', fraco.uid);
    BB.turn(b, { tipo: 'golpe', id: b.me.moves[0] }); if (b.log.some((e) => e.quem === 'wild' && e.dmg)) golpes++; if (b.me.hp <= 0) caiu++;
  }
  if (caiu || golpes < 100) { fail++; console.log('FALHA um golpe só derrubou', caiu, 'de', golpes); }
  GG.S.selvagemDesde = { floresta: Date.now() }; BB.spawnWilds('floresta');
  if (BB.wildsIn('floresta').some((w) => w.id === velho.id)) { fail++; console.log('FALHA selvagem nível 30 ficou no mapa de uma equipe nível 3'); }
}
{ // mais coisas para fazer no mapa: tesouro, corrida, frutas dos selvagens
  G.setState(G.newState()); const g = G.S.regioes.floresta; g.zonas = ['0,0', '1,0', '0,1', '-1,0'];
  const livre = (p, r) => W.insideOpen(g.zonas, p.x, p.z, r) && !G.resourcesOf('floresta').some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + r) && !W.pondsOf('floresta', g.zonas).some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + r);
  const t1 = G.treasure('floresta'); ok(t1 && livre(t1, 0.8), 'o X do tesouro fica num lugar livre'); ok(G.treasure('floresta') === t1, 'o X não muda de lugar sozinho');
  const m0 = G.S.moedas, d = G.digTreasure('floresta'); ok(d.itens.length === 2 && d.itens.every((x) => D.ITEMS[x]) && G.S.moedas > m0 && !G.treasure('floresta'), 'cavar dá prêmio e o X some');
  ok(G.digTreasure('floresta').erro && G.treasure('floresta', Date.now() + G.DIG_EVERY + 1000), 'outro X aparece depois de 5 minutos');
  let ruins = 0; for (let i = 0; i < 40; i++) { const f = G.raceFlag('floresta'); const P = G.racePath('floresta', f.x, f.z); if (P.pts.length !== 8 || !P.pts.every((p) => livre(p, 0.5)) || P.tempo < 15 || P.tempo > 60) ruins++; }
  ok(!ruins, 'a corrida tem 8 estrelas em lugares livres e tempo justo');
  const n0 = G.count('disco'), r8 = G.finishRace('floresta', 8, 8, 20.5); ok(r8.tudo && r8.recorde && G.count('disco') === n0 + 2 && !G.raceFlag('floresta'), 'pegar todas dá 2 discos e a bandeira descansa');
  ok(!G.finishRace('floresta', 8, 8, 25).recorde && G.finishRace('floresta', 3, 8, 30).itens.length === 0, 'recorde só quando é mais rápido');
  const b2 = G.newState(); G.setState(b2); G.S.regioes.floresta.zonas = ['0,0']; ok(!G.raceFlag('floresta'), 'com um lote só ainda não tem corrida');
  const a = G.mix(['trevo', 'trevo', 'trevo']).amigo; a.nivel = 10; G.S.selvagemDesde = {}; B.spawnWilds('floresta'); const w = B.wildsIn('floresta')[0];
  const c0 = B.catchChance(B.startBattle('floresta', w.id, a.uid)); B.fedWild('floresta', w.id); const c1 = B.catchChance(B.startBattle('floresta', w.id, a.uid)); ok(c1 > c0 && c1 < c0 * 1.3, 'selvagem de barriga cheia é mais fácil de capturar');
}
console.log(fail ? `${fail} FALHA(S)` : 'tudo certo');
