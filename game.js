const DATA = require('./data/players.json');
const VAL = { BOM: 3, MEDIO: 2, RUIM: 1 };
const TL = { BOM: 'BOM', MEDIO: 'MÉDIO', RUIM: 'RUIM' };
const DEFF = { 5: [1, 2, 1], 11: [4, 4, 2] };
function normForm(cfg) {
  const t = String(cfg.formation || '').split('-').map(Number), n = cfg.size - 1;
  const ok = t.length === 3 && t.every(x => Number.isInteger(x) && x >= 0) && t[0] + t[1] + t[2] === n && t[0] <= 5 && t[1] <= 5 && t[2] <= 4;
  return (ok ? t : DEFF[cfg.size]).join('-');
}
const slotsOf = cfg => { const [d, m, a] = normForm(cfg).split('-').map(Number); return ['GOL', ...Array(d).fill('ZAG'), ...Array(m).fill('MEI'), ...Array(a).fill('ATA')]; };
const STY = ['Troca de Passes', 'Contra-Ataque', 'Chutes de Longe', 'Jogo pelas Pontas'];
const PAIRS = [[0, 1], [0, 2], [1, 2], [1, 0], [2, 0], [2, 1]];
const rooms = new Map();
let io;
const rnd = n => Math.floor(Math.random() * n);
const later = (r, ms, fn) => { clearTimeout(r.t); r.t = setTimeout(fn, ms); };

function newCode() {
  let s = 'FUT' + (10 + rnd(90));
  while (rooms.has(s)) s += 'ABCDEFGHJKLMNPQRSTUVWXYZ'[rnd(24)];
  return s;
}
function make(cfg, pub, local) {
  const r = {
    code: newCode(), pub, local, cfg, slots: slotsOf(cfg), phase: 'lobby', round: 0, used: new Set(), recv: [], dealt: {}, last: Date.now(),
    seats: cfg.names.map(n => ({ name: n, sid: null, token: null, bot: false, cards: [], trust: [0, 0, 0] })),
  };
  rooms.set(r.code, r);
  return r;
}
function view(r) {
  const m = r.m;
  return {
    code: r.code, local: r.local, cfg: r.cfg, phase: r.phase, round: r.round, total: r.slots.length, pos: r.pos,
    starter: r.starter, actor: r.actor, turn: r.turn, recv: r.recv, dealt: r.dealt, msg: r.msg, dl: r.dl || 0, now: Date.now(),
    offers: r.phase === 'turn' ? r.offers : [],
    seats: r.seats.map(s => ({ name: s.name, cards: s.cards, bot: s.bot, on: r.local || s.bot || !!s.sid, claimed: r.local || s.bot || !!s.token })),
    rank: r.rank, mi: r.mi, champ: r.champ,
    table: r.table && [...r.table].sort((a, b) => b.pts - a.pts || (b.gp - b.gc) - (a.gp - a.gc) || b.gp - a.gp),
    m: m && { final: m.final, h: m.h, a: m.a, min: m.min, g: m.g, style: m.style, stance: m.stance, log: m.log },
  };
}
const emit = r => { r.last = Date.now(); io.to(r.code).emit('state', view(r)); };

/* ---------- DRAFT ---------- */
function start(r) { r.round = 0; nextRound(r); }
function nextRound(r) {
  const slots = r.slots;
  if (r.round >= slots.length) return finish(r);
  const pos = slots[r.round];
  const pool = DATA[r.cfg.league].filter(p => p.posicao === pos && !r.used.has(p.nome));
  r.offers = ['BOM', 'MEDIO', 'RUIM'].map(t => {
    const c = pool.filter(p => p.tier === t);
    const p = c[rnd(c.length)];
    r.used.add(p.nome);
    return p;
  });
  Object.assign(r, { pos, starter: rnd(3), actor: null, phase: 'roulette', msg: null, recv: [], dealt: {} });
  emit(r);
  later(r, 3300, () => { r.phase = 'turn'; r.turn = 1; r.actor = r.starter; arm(r); });
}
function arm(r) {
  r.dl = Date.now() + 30000;
  emit(r);
  const st = r.seats[r.actor];
  if (st.bot) later(r, 1500 + rnd(1500), () => bot(r));
  else if (!r.local && !st.sid) later(r, 3000, () => auto(r));
  else later(r, 30500, () => auto(r));
}
const targets = r => [0, 1, 2].filter(i => i !== r.actor && !r.recv.includes(i));
function give(r, to, from, c) {
  r.seats[to].cards.push(c);
  r.recv.push(to);
  r.dealt[to] = c.tier;
  if (from != null) r.seats[to].trust[from] += VAL[c.tier];
}
function pick(r, ci, to) {
  if (r.phase !== 'turn' || !r.offers[ci] || !targets(r).includes(to)) return;
  const a = r.actor;
  const c = r.offers.splice(ci, 1)[0];
  give(r, to, a, c);
  r.msg = `${r.seats[a].name} deu o ${TL[c.tier]} para ${r.seats[to].name}!`;
  if (r.turn === 1) { r.turn = 2; r.got = { from: a, v: VAL[c.tier] }; r.actor = to; return arm(r); }
  const rest = [0, 1, 2].find(i => !r.recv.includes(i));
  give(r, rest, null, r.offers[0]);
  r.offers = []; r.actor = null; r.phase = 'summary';
  emit(r);
  later(r, 2500, () => { r.round++; nextRound(r); });
}
function auto(r) {
  if (r.phase !== 'turn') return;
  const ok = targets(r);
  pick(r, rnd(r.offers.length), ok[rnd(ok.length)]);
}
function bot(r) {
  if (r.phase !== 'turn') return;
  const a = r.actor, st = r.seats[a], ok = targets(r);
  let ci, to;
  if (r.turn === 1) { // dá o MÉDIO a quem mais foi generoso com o bot
    to = ok.sort((x, y) => (st.trust[y] - st.trust[x]) || rnd(3) - 1)[0];
    ci = r.offers.findIndex(c => c.tier === 'MEDIO');
  } else { // retribui se recebeu bom/médio, retalia se recebeu o ruim
    const o = r.offers.map((c, i) => [VAL[c.tier], i]).sort((x, y) => y[0] - x[0]);
    to = r.got.from;
    ci = (r.got.v >= 2 ? o[0] : o[1])[1];
  }
  pick(r, ci, to);
}

/* ---------- FINAL ---------- */
const cnt = s => { const c = { BOM: 0, MEDIO: 0, RUIM: 0 }; s.cards.forEach(x => c[x.tier]++); return c; };
function finish(r) {
  r.actor = null;
  if (r.cfg.mode === 'count') {
    r.rank = r.seats.map((s, i) => ({ i, ...cnt(s) })).sort((a, b) => b.BOM - a.BOM || b.MEDIO - a.MEDIO || a.RUIM - b.RUIM);
    r.phase = 'count';
    return emit(r);
  }
  r.table = r.seats.map((_, i) => ({ i, pts: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0 }));
  r.mi = 0;
  nextMatch(r);
}
const cmpT = (a, b) => b.pts - a.pts || (b.gp - b.gc) - (a.gp - a.gc) || b.gp - a.gp;
function nextMatch(r) {
  if (r.mi >= 7) { r.phase = 'done'; r.m = null; return emit(r); }
  const fn = r.mi === 6;
  const [h, a] = fn ? [...r.table].sort(cmpT).slice(0, 2).map(t => t.i) : PAIRS[r.mi];
  r.m = { h, a, final: fn, min: 0, g: { [h]: 0, [a]: 0 }, style: {}, stance: { [h]: 'EQ', [a]: 'EQ' }, log: [] };
  [h, a].forEach(i => { if (r.seats[i].bot) r.m.style[i] = STY[rnd(4)]; });
  r.phase = 'prematch';
  r.dl = Date.now() + 25000;
  emit(r);
  later(r, 25000, () => go(r));
  maybeGo(r);
}
function maybeGo(r) {
  if (r.phase === 'prematch' && r.m.style[r.m.h] && r.m.style[r.m.a]) later(r, 800, () => go(r));
}
function go(r) {
  const m = r.m;
  [m.h, m.a].forEach(i => { m.style[i] = m.style[i] || STY[0]; });
  r.phase = 'live';
  emit(r);
  later(r, 500, () => tick(r));
}
const sec = (s, ps) => {
  const c = s.cards.filter(x => ps.includes(x.posicao));
  return c.length ? c.reduce((t, x) => t + VAL[x.tier], 0) / c.length : 1;
};
function odds(r, x, y) {
  const m = r.m, A = r.seats[x], B = r.seats[y], sa = m.stance[x], sb = m.stance[y], ya = m.style[x];
  let att = (sec(A, ['ATA']) * 1.2 + sec(A, ['MEI'])) / 2.2;
  let def = (sec(B, ['GOL']) + sec(B, ['ZAG'])) / 2;
  att *= sa === 'PRESSAO' ? 1.3 : sa === 'RECUADO' ? 0.7 : 1;
  def *= sb === 'RECUADO' ? 1.25 : sb === 'PRESSAO' ? 0.8 : 1;
  if (sb === 'PRESSAO' && ya === 'Contra-Ataque') att *= 1.25;
  if (sb === 'RECUADO' && ya === 'Jogo pelas Pontas') att *= 1.2;
  if (ya === 'Troca de Passes') att *= 1 + 0.05 * sec(A, ['MEI']);
  let pc = 0.06 * att / def;
  if (ya === 'Chutes de Longe') pc *= 1.15;
  return { pc: Math.min(pc, 0.2), cv: ya === 'Chutes de Longe' ? 0.2 : 0.3 };
}
function tick(r) {
  const m = r.m;
  m.min++;
  if (m.min % 15 === 0) [m.h, m.a].forEach(i => {
    if (!r.seats[i].bot) return;
    const d = m.g[i] - m.g[i === m.h ? m.a : m.h];
    m.stance[i] = d < 0 ? 'PRESSAO' : d > 0 && m.min > 60 ? 'RECUADO' : 'EQ';
  });
  [[m.h, m.a], [m.a, m.h]].forEach(([x, y]) => {
    const { pc, cv } = odds(r, x, y);
    if (Math.random() >= pc) return;
    const A = r.seats[x], B = r.seats[y];
    const pool = A.cards.filter(c => c.posicao === 'ATA' || c.posicao === 'MEI');
    const p = pool[rnd(pool.length)] || A.cards[0];
    let t;
    if (Math.random() < cv) { m.g[x]++; t = `${m.min}' ⚽ GOL! ${p.nome} marca para ${A.name}!`; }
    else t = [`${m.min}' ${p.nome} chuta e o goleiro espalma!`, `${m.min}' ${p.nome} manda pra fora!`, `${m.min}' Na trave! ${p.nome} quase marca`, `${m.min}' A defesa de ${B.name} afasta o perigo`][rnd(4)];
    m.log.unshift(t);
    m.log.length = Math.min(m.log.length, 14);
  });
  if (m.min === 45 && r.local) {
    r.phase = 'half'; r.dl = Date.now() + 10000; m.log.unshift("45' Intervalo! Ajustem a tática.");
    emit(r);
    return later(r, 10000, () => { r.phase = 'live'; emit(r); later(r, 400, () => tick(r)); });
  }
  if (m.min < 90) { emit(r); return later(r, 400, () => tick(r)); }
  const T = r.table, gh = m.g[m.h], ga = m.g[m.a];
  if (!m.final) [[m.h, gh, ga], [m.a, ga, gh]].forEach(([i, f, c]) => {
    const t = T[i];
    t.gp += f; t.gc += c;
    if (f > c) { t.v++; t.pts += 3; } else if (f === c) { t.e++; t.pts++; } else t.d++;
  });
  m.log.unshift("90' Fim de jogo!");
  if (m.final) {
    const w = gh > ga ? m.h : ga > gh ? m.a : (rnd(2) ? m.h : m.a);
    if (gh === ga) m.log.unshift(`Pênaltis: ${r.seats[w].name} vence!`);
    r.champ = w;
  }
  r.phase = 'matchEnd';
  emit(r);
  later(r, 3500, () => { r.mi++; nextMatch(r); });
}

/* ---------- SOCKETS ---------- */
const publicList = () => [...rooms.values()].filter(r => r.pub && r.phase === 'lobby')
  .map(r => ({ code: r.code, n: r.seats.filter(x => x.token).length, league: r.cfg.league, size: r.cfg.size, mode: r.cfg.mode, max: r.cfg.humans }))
  .filter(r => r.n < r.max);
function check(r) {
  if (r.phase === 'lobby' && r.seats.every(x => x.token || x.bot)) { r.phase = 'starting'; emit(r); later(r, 1500, () => start(r)); }
}
function init(i) {
  io = i;
  setInterval(() => rooms.forEach((r, k) => { if (Date.now() - r.last > 30 * 60000 && r.seats.every(s => !s.sid)) { clearTimeout(r.t); rooms.delete(k); } }), 5 * 60000);
}
function handle(s) {
  const get = () => rooms.get(s.data?.code);
  const claim = (r, i, name) => {
    const st = r.seats[i], t = Math.random().toString(36).slice(2);
    st.sid = s.id; st.token = t;
    if (!st.name) st.name = (name || '').trim().slice(0, 14) || 'Jogador ' + (i + 1);
    s.data = { code: r.code, seat: i };
    s.join(r.code);
    return t;
  };
  const enter = (r, name, cb) => {
    const i = r.seats.findIndex(x => !x.token && !x.bot);
    if (r.phase !== 'lobby' || i < 0) return cb({ err: 'Sala cheia ou já iniciada' });
    const t = claim(r, i, name);
    cb({ ok: 1, code: r.code, token: t, seat: i });
    emit(r); check(r);
  };
  s.on('create', (d, cb) => {
    const type = d.type, cfg = d.cfg, BN = ['Bot Craque', 'Bot Maluco'];
    cfg.humans = type === 'solo' ? 1 : Math.max(type === 'online' ? 2 : 1, Math.min(3, +cfg.humans || 3));
    cfg.size = +cfg.size === 11 ? 11 : 5;
    cfg.mode = cfg.mode === 'liga' ? 'liga' : 'count';
    cfg.formation = normForm(cfg);
    cfg.league = cfg.league === 'europeu' ? 'europeu' : 'brasileiro';
    cfg.names = [0, 1, 2].map(i => {
      const n = String((cfg.names || [])[i] || '').trim().slice(0, 14);
      return n || (i >= cfg.humans ? BN[i - cfg.humans] || 'Bot' : type === 'online' ? '' : 'Jogador ' + (i + 1));
    });
    const r = make(cfg, type === 'online' && !!d.pub, type === 'local');
    r.seats.forEach((x, i) => { if (i >= cfg.humans) x.bot = true; });
    if (type === 'local') {
      s.data = { code: r.code, seat: -1 }; s.join(r.code);
      cb({ ok: 1, code: r.code, token: 'local', seat: -1 });
      return start(r);
    }
    const t = claim(r, 0, d.name);
    cb({ ok: 1, code: r.code, token: t, seat: 0 });
    if (type === 'solo') return start(r);
    emit(r);
  });
  s.on('join', ({ code, name }, cb) => {
    const r = rooms.get((code || '').toUpperCase());
    if (!r) return cb({ err: 'Sala não encontrada' });
    enter(r, name, cb);
  });
  s.on('quick', ({ name, league }, cb) => {
    const lg = league === 'europeu' ? 'europeu' : 'brasileiro';
    let r = [...rooms.values()].find(x => x.pub && x.phase === 'lobby' && x.cfg.league === lg && x.seats.some(q => !q.token && !q.bot));
    if (!r) r = make({ names: ['', '', ''], league: lg, size: 5, mode: 'count', humans: 3 }, true, false);
    enter(r, name, cb);
  });
  s.on('rejoin', ({ code, token }, cb) => {
    const r = rooms.get(code);
    if (!r) return cb({});
    if (token === 'local' && r.local) { s.data = { code, seat: -1 }; s.join(code); emit(r); return cb({ ok: 1, seat: -1 }); }
    const i = r.seats.findIndex(x => x.token && x.token === token);
    if (i < 0) return cb({});
    r.seats[i].sid = s.id; s.data = { code, seat: i }; s.join(code);
    emit(r); cb({ ok: 1, seat: i });
  });
  s.on('list', (_, cb) => cb && cb(publicList()));
  s.on('pick', ({ ci, to }) => {
    const r = get();
    if (r && (r.local || s.data.seat === r.actor)) pick(r, ci, to);
  });
  s.on('style', ({ seat, style }) => {
    const r = get();
    if (!r || r.phase !== 'prematch' || !STY.includes(style)) return;
    const i = r.local ? seat : s.data.seat;
    if (i !== r.m.h && i !== r.m.a) return;
    r.m.style[i] = style; emit(r); maybeGo(r);
  });
  s.on('stance', ({ seat, stance }) => {
    const r = get();
    if (!r || !r.m || !['RECUADO', 'EQ', 'PRESSAO'].includes(stance)) return;
    const i = r.local ? seat : s.data.seat;
    if (i === r.m.h || i === r.m.a) { r.m.stance[i] = stance; emit(r); }
  });
  s.on('rematch', () => {
    const r = get();
    if (!r || !['count', 'done'].includes(r.phase)) return;
    r.seats.forEach(x => { x.cards = []; x.trust = [0, 0, 0]; });
    Object.assign(r, { used: new Set(), table: null, rank: null, m: null, champ: null });
    start(r);
  });
  s.on('disconnect', () => {
    const r = get();
    if (!r || s.data.seat < 0) return;
    const st = r.seats[s.data.seat];
    if (st.sid !== s.id) return;
    st.sid = null;
    if (r.phase === 'lobby') { st.token = null; if (r.seats.every(x => !x.token)) rooms.delete(r.code); }
    emit(r);
  });
}
module.exports = { init, handle };
