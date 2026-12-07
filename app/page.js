'use client';
import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const TC = { BOM: 'from-emerald-400 to-yellow-300 text-black', MEDIO: 'from-sky-400 to-yellow-200 text-black', RUIM: 'from-zinc-500 to-red-500 text-white' };
const TL = { BOM: 'BOM', MEDIO: 'MÉDIO', RUIM: 'RUIM' };
const SC = { RECUADO: 'Recuado', EQ: 'Equilibrado', PRESSAO: 'Pressão Total' };
const STY = ['Troca de Passes', 'Contra-Ataque', 'Chutes de Longe', 'Jogo pelas Pontas'];
const ct = c => ['BOM', 'MEDIO', 'RUIM'].map(t => c.filter(x => x.tier === t).length + t[0]).join(' · ');

const Btn = ({ className = 'bg-lime-400 text-black', ...p }) =>
  <button {...p} className={`rounded-2xl px-4 py-3 font-extrabold active:scale-95 transition disabled:opacity-40 ${className}`} />;

const FC = {};
const ini = n => n.split(' ').map(w => w[0]).slice(0, 2).join('');
function Foto({ p, cls = 'w-14 h-14 rounded-xl' }) {
  const [u, setU] = useState(FC[p.nome]);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    if (p.foto) return;
    if (FC[p.nome] !== undefined) { setU(FC[p.nome]); return; }
    let ok = true;
    fetch('https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch='+encodeURIComponent(p.nome+' footballer')+'&gsrlimit=1&prop=pageimages&piprop=thumbnail&pithumbsize=160&format=json&origin=*').then(r => r.json()).then(j => {
      const pg = j.query && Object.values(j.query.pages)[0];
      FC[p.nome] = (pg && pg.thumbnail && pg.thumbnail.source) || null;
      ok && setU(FC[p.nome]);
    }).catch(() => { FC[p.nome] = null; });
    return () => { ok = false; };
  }, [p.nome]);
  if (p.foto && !bad) return <img src={p.foto} alt={p.nome} onError={() => setBad(true)} className={cls + ' object-cover shrink-0'} />;
  return u ? <img src={u} alt={p.nome} className={cls + ' object-cover shrink-0'} />
    : <div className={cls + ' bg-black/20 grid place-items-center font-black shrink-0'}>{ini(p.nome)}</div>;
}

const Card = ({ p, onClick, sel }) => p ? (
  <button onClick={onClick} className={`w-full rounded-2xl p-3 text-left bg-gradient-to-br ${TC[p.tier]} shadow-lg transition flex items-center gap-3 ${sel ? 'ring-4 ring-white scale-[1.03]' : ''}`}>
    <Foto p={p} />
    <div>
      <div className="text-xs font-black tracking-widest opacity-80">{TL[p.tier]} · {p.posicao}</div>
      <div className="text-lg font-extrabold leading-tight">{p.nome}</div>
      <div className="text-sm opacity-80">{p.clube} · {p.nacionalidade}</div>
    </div>
  </button>) : null;

const Pitch = ({ s, onClose }) => (
  <div className="fixed inset-0 bg-black/70 z-50 p-4 flex items-center" onClick={onClose}>
    <div className="w-full max-w-md mx-auto bg-green-700 rounded-3xl p-4 space-y-3 border-4 border-white/40">
      <div className="text-center font-black">{s.name} · {ct(s.cards)}</div>
      {['ATA', 'MEI', 'ZAG', 'GOL'].map(r => (
        <div key={r} className="flex justify-center gap-2 min-h-[2.5rem]">
          {s.cards.filter(c => c.posicao === r).map(c => (
            <div key={c.nome} className={`w-20 text-center text-[11px] font-bold rounded-lg p-1 bg-gradient-to-br ${TC[c.tier]}`}>{c.nome}</div>))}
        </div>))}
      <div className="text-center text-xs opacity-70">toque para fechar</div>
    </div>
  </div>);

const WURL = q => 'https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=' + encodeURIComponent(q) + '&gsrlimit=1&prop=pageimages&piprop=thumbnail&pithumbsize=120&format=json&origin=*';
const WC = {};
function useWiki(key, q) {
  const [u, setU] = useState(WC[key]);
  useEffect(() => {
    if (WC[key] !== undefined) { setU(WC[key]); return; }
    let ok = true;
    fetch(WURL(q)).then(r => r.json()).then(j => {
      const pg = j.query && Object.values(j.query.pages)[0];
      WC[key] = (pg && pg.thumbnail && pg.thumbnail.source) || null;
      ok && setU(WC[key]);
    }).catch(() => { WC[key] = null; });
    return () => { ok = false; };
  }, [key]);
  return u;
}
const DEFF = { 5: '1-2-1', 11: '4-4-2' };
const FORMS = { 5: [['1-1-2', ''], ['1-2-1', 'Equilibrada'], ['2-1-1', ''], ['2-0-2', ''], ['1-0-3', 'Tudo ou nada'], ['3-0-1', 'Retranca']], 11: [['4-4-2', 'Clássica'], ['4-3-3', 'Ataque'], ['3-5-2', 'Meio forte'], ['5-3-2', 'Retranca'], ['4-5-1', 'Compacta'], ['3-4-3', 'Tudo ou nada']] };
const formOf = c => c.formation || DEFF[c.size];
const fLabel = k => k.split('-').filter((x, i) => !(x === '0' && i === 1)).join('-');
const TB = { BOM: 'bg-yellow-300 text-green-900', MEDIO: 'bg-sky-300 text-sky-950', RUIM: 'bg-red-400 text-white' };

function Crest({ club }) {
  const u = useWiki('c:' + club, club + ' football club');
  return u ? <img src={u} alt="" className="w-7 h-7 object-contain" />
    : <span className="text-[10px] font-black text-neutral-500">{club.split(/[\s-]+/).map(w => w[0]).slice(0, 3).join('')}</span>;
}
const PCard = ({ p, sel, onClick }) => (
  <button onClick={onClick} className={`flex flex-col items-center text-center rounded-3xl p-2 pb-3 border-2 transition ${sel ? 'border-green-700 bg-[#e6f3ea] ring-4 ring-green-100 scale-[1.03]' : 'border-neutral-200 bg-white'}`}>
    <div className="relative w-full">
      <Foto p={p} cls="w-full aspect-square rounded-3xl bg-neutral-100" />
      <span className={`absolute -top-2 -left-2 px-2 py-1 rounded-xl text-[11px] font-black shadow ${TB[p.tier]}`}>{TL[p.tier]}</span>
      <div className="absolute -top-3 -right-3 w-10 h-10 rounded-full bg-white shadow-md grid place-items-center overflow-hidden"><Crest club={p.clube} /></div>
    </div>
    <div className="mt-2 font-extrabold text-[13px] leading-tight">{p.nome}</div>
    <div className="text-[11px] text-neutral-500 mt-0.5">{p.nacionalidade}</div>
    <div className="text-[10px] text-neutral-400 leading-tight">{p.clube}</div>
  </button>);

const Ring = ({ left }) => {
  const r = 54, c = 2 * Math.PI * r, red = left <= 5;
  return (
    <div className="relative w-44 h-44 mx-auto">
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90"><circle cx="60" cy="60" r={r} fill="none" stroke="#e6f3ea" strokeWidth="9" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={red ? '#ef4444' : '#166534'} strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(left, 30) / 30)} /></svg>
      <div className={`absolute inset-0 grid place-items-center text-7xl font-black tabular-nums ${red ? 'text-red-500' : 'text-green-800'}`}>{left}</div>
    </div>);
};

const ROW = { GOL: 90, ZAG: 67, MEI: 43, ATA: 18 };
const PLBL = { GOL: 'GOL', ZAG: 'DEFENSOR', MEI: 'MEIO-CAMPISTA', ATA: 'ATACANTE' };
function Pitch2({ s, cfg, big, onClick }) {
  const f = formOf(cfg).split('-').map(Number);
  const rows = [['ATA', f[2]], ['MEI', f[1]], ['ZAG', f[0]], ['GOL', 1]];
  const col = cfg.league === 'brasileiro' ? 'from-[#22c55e] to-[#0f8a4b]' : 'from-[#3b63ff] to-[#1237d6]';
  const sz = big ? 'w-14 h-14' : 'w-8 h-8';
  return (
    <div onClick={onClick} className={`relative w-full ${big ? 'aspect-[4/4.6]' : 'aspect-[4/5]'} rounded-3xl bg-gradient-to-b ${col} overflow-hidden`}>
      <div className="absolute inset-3 border border-white/30 rounded-xl" />
      <div className="absolute left-3 right-3 top-1/2 border-t border-white/30" />
      {rows.map(([pos, n]) => Array.from({ length: n }).map((_, i) => {
        const p = s.cards.filter(c => c.posicao === pos)[i];
        return (
          <div key={pos + i} className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center" style={{ left: ((i + 1) / (n + 1)) * 100 + '%', top: ROW[pos] + '%' }}>
            {p ? <Foto p={p} cls={`${sz} rounded-full border-2 border-white bg-white`} />
              : <div className={`${sz} rounded-full border-2 border-dashed border-white/80 grid place-items-center text-white ${big ? 'text-2xl' : 'text-sm'}`}>+</div>}
            <span className={`mt-1 rounded-full bg-[#0b1530] text-white font-black tracking-wide truncate ${big ? 'text-[9px] px-2 py-0.5 max-w-[84px]' : 'text-[6px] px-1 max-w-[44px]'}`}>{p ? p.nome.split(' ').slice(-1)[0] : PLBL[pos]}</span>
          </div>);
      }))}
      <span className="absolute bottom-2 right-3 text-white/60 text-[10px] font-bold">{s.cards.length}/{cfg.size}</span>
    </div>);
}

function Wheel({ g }) {
  const [d, setD] = useState(0), [ok, setOk] = useState(false);
  useEffect(() => {
    setD(0); setOk(false);
    const a = setTimeout(() => setD(360 * 5 - (g.starter * 120 + 60)), 60);
    const b = setTimeout(() => setOk(true), 2700);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [g.round]);
  const col = ['#22b8ff', '#ff5c5c', '#3ddc84'], W = 'min(82vw,360px)';
  return (
    <div className="fixed inset-0 z-40 backdrop-blur-md bg-white/50 flex flex-col items-center justify-center gap-6 px-4 text-neutral-900">
      <div className="font-black bg-white rounded-full px-5 py-2 shadow">Rodada {g.round + 1} de {g.total} — Posição: {g.pos}</div>
      <div className="relative" style={{ width: W, height: W }}>
        <div className="absolute -top-5 left-1/2 -translate-x-1/2 z-10 text-4xl drop-shadow">▼</div>
        <div className="w-full h-full rounded-full border-[6px] border-white shadow-2xl relative"
          style={{ background: `conic-gradient(${col[0]} 0 120deg,${col[1]} 120deg 240deg,${col[2]} 240deg 360deg)`, transform: `rotate(${d}deg)`, transition: d ? 'transform 2.5s cubic-bezier(.15,.7,.2,1)' : 'none' }}>
          {g.seats.map((s, i) => (
            <div key={i} className="absolute left-1/2 top-1/2 font-black text-lg w-28 text-center text-white"
              style={{ transform: `translate(-50%,-50%) rotate(${i * 120 + 60}deg) translateY(-105px)`, textShadow: '0 2px 4px #0006' }}>{s.name}</div>))}
        </div>
        <div className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-white shadow-inner" />
      </div>
      <div className="text-3xl font-black h-10">{ok ? `${g.seats[g.starter].name} começa!` : 'Sorteando...'}</div>
    </div>);
}

const Table = ({ g }) => (
  <table className="w-full text-center text-sm">
    <thead><tr className="text-neutral-500"><th className="text-left">Time</th><th>Pts</th><th>V</th><th>E</th><th>D</th><th>SG</th></tr></thead>
    <tbody>{g.table.map(t => (
      <tr key={t.i} className="border-t border-neutral-200"><td className="text-left font-bold py-1">{g.seats[t.i].name}</td><td>{t.pts}</td><td>{t.v}</td><td>{t.e}</td><td>{t.d}</td><td>{t.gp - t.gc}</td></tr>))}</tbody>
  </table>);

const SV = ({ pts }) => (
  <svg viewBox="0 0 80 50" className="w-20 shrink-0"><rect x="1" y="1" width="78" height="48" rx="6" fill="none" stroke="#9ca3af" strokeWidth="2" /><line x1="40" y1="1" x2="40" y2="49" stroke="#9ca3af" strokeWidth="2" />{pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="3.5" fill="#166534" />)}</svg>);
const P5 = [[8, 25], [24, 14], [24, 36], [52, 25], [70, 25]];
const P11 = [[8, 25], [22, 9], [22, 20], [22, 31], [22, 42], [40, 10], [40, 22], [40, 34], [58, 18], [58, 32], [72, 25]];
const IL = <svg viewBox="0 0 80 50" className="w-20 shrink-0"><rect x="4" y="8" width="52" height="6" rx="3" fill="#166534" /><rect x="4" y="20" width="40" height="6" rx="3" fill="#6b7f72" /><rect x="4" y="32" width="28" height="6" rx="3" fill="#6b7f72" /><circle cx="68" cy="25" r="6" fill="#166534" /></svg>;
const IC = <svg viewBox="0 0 80 50" className="w-20 shrink-0"><rect x="4" y="8" width="62" height="8" rx="4" fill="#34d399" /><rect x="4" y="21" width="44" height="8" rx="4" fill="#38bdf8" /><rect x="4" y="34" width="26" height="8" rx="4" fill="#ef4444" /></svg>;
const IV = <svg viewBox="0 0 80 50" className="w-20 shrink-0"><circle cx="40" cy="25" r="12" fill="none" stroke="#166534" strokeWidth="3" /><path d="M40 13v24M28 25h24" stroke="#166534" strokeWidth="3" /></svg>;
const Opt = ({ on, onClick, title, desc, meta, icon }) => (
  <button onClick={onClick} className={`w-full text-left rounded-3xl p-4 flex gap-4 items-center border-2 transition ${on ? 'bg-[#e6f3ea] border-green-800 ring-4 ring-green-100' : 'bg-white border-neutral-200'}`}>
    {icon}
    <div><div className="font-bold text-lg leading-tight">{title}</div>
      <div className={`text-sm mt-1 ${on ? 'text-green-800' : 'text-neutral-500'}`}>{desc}</div>
      {meta && <div className="text-sm font-bold mt-2">{meta}</div>}</div>
  </button>);

const STEPS = [
  ['1', 'Gire a roleta', 'A cada rodada a roleta sorteia quem começa. Cada posição do time tem a sua rodada: goleiro, zagueiro, meio e ataque.'],
  ['2', 'Dê e receba cartas', 'Aparecem 3 jogadores: um BOM, um MÉDIO e um RUIM. Quem começa entrega uma carta a um rival, que escolhe a próxima. A última sobra para o terceiro. São 30 segundos por escolha.'],
  ['3', 'Dispute o título', 'Com o time pronto, vence quem tem mais jogadores bons. Ou os 3 times se enfrentam em pontos corridos e você muda a tática durante o jogo.'],
];
const LG = [
  { k: 'brasileiro', t: 'Futebol Brasileiro', d: 'Mais de 500 jogadores brasileiros, de craques a pouco conhecidos. Time de 5 ou de 11.', bg: 'bg-[#0f8a4b]', btn: 'bg-yellow-300 text-[#12351f]', n: 'e mais 500', av: ['Arrascaeta', 'Pedro Guilherme', 'Hulk', 'Thiago Silva', 'Gabigol'] },
  { k: 'europeu', t: 'Futebol Europeu', d: 'Mais de 1.800 jogadores europeus, de estrelas a desconhecidos. Time de 5 ou de 11.', bg: 'bg-[#1237d6]', btn: 'bg-cyan-300 text-[#06124d]', n: 'e mais 1.800', av: ['Kylian Mbappé', 'Erling Haaland', 'Lamine Yamal', 'Harry Kane', 'Vinícius Júnior'] },
];

export default function App() {
  const sock = useRef();
  const [g, setG] = useState(null), [scr, setScr] = useState('home'), [me, setMe] = useState(-1), [err, setErr] = useState('');
  const [list, setList] = useState([]), [foc, setFoc] = useState(null), [sel, setSel] = useState(null);
  const [name, setName] = useState(''), [code, setCode] = useState(''), [, tickN] = useState(0);
  const [f, setF] = useState({ type: 'local', names: ['Doidinho', 'Maluquinho', 'Fraquinho'], league: 'brasileiro', size: 5, formation: '1-2-1', mode: 'count' });

  useEffect(() => {
    const s = io(); sock.current = s;
    s.on('state', x => setG({ ...x, off: x.now - Date.now() }));
    s.on('connect', () => {
      const sv = JSON.parse(localStorage.getItem('fut') || 'null');
      if (sv) s.emit('rejoin', sv, r => { if (r && r.ok) setMe(r.seat); else localStorage.removeItem('fut'); });
    });
    const q = new URLSearchParams(location.search).get('sala');
    if (q) { setCode(q.toUpperCase()); setScr('join'); }
    const t = setInterval(() => tickN(x => x + 1), 250);
    return () => { s.close(); clearInterval(t); };
  }, []);
  useEffect(() => {
    if (scr !== 'public') return;
    const go = () => sock.current.emit('list', null, setList);
    go(); const t = setInterval(go, 3000);
    return () => clearInterval(t);
  }, [scr]);
  useEffect(() => setSel(null), [g?.actor, g?.round]);

  const send = (ev, d) => sock.current.emit(ev, d);
  const em = (ev, d) => sock.current.emit(ev, d, r => {
    if (r?.err) return setErr(r.err);
    setErr('');
    if (r?.token) localStorage.setItem('fut', JSON.stringify({ code: r.code, token: r.token }));
    if (r?.seat !== undefined) setMe(r.seat);
  });
  const left = g ? Math.max(0, Math.ceil((g.dl - Date.now() - g.off) / 1000)) : 0;
  const upd = (k, v) => setF({ ...f, [k]: v });
  const inp = 'w-full rounded-xl bg-slate-800 p-3 font-bold';

  /* ---------- telas fora da partida ---------- */
  const go = (lg, type) => {
    setF(x => ({ ...x, league: lg, type, pub: false, humans: type === 'solo' ? 1 : 3, names: type === 'solo' ? ['Você', 'Bot Craque', 'Bot Maluco'] : type === 'local' ? ['Doidinho', 'Maluquinho', 'Fraquinho'] : ['', '', ''] }));
    setErr(''); setScr(type === 'public' ? 'public' : 'create');
  };
  if (!g && scr === 'home') return (
    <div className="bg-white text-neutral-900 min-h-screen">
      <section className="min-h-[85vh] flex flex-col items-center justify-center text-center px-6">
        <h1 className="text-[5.5rem] leading-[.85] font-black italic tracking-tighter">DRAFT<br /><span className="text-green-700">FC</span></h1>
        <p className="mt-8 max-w-xs text-lg text-neutral-600">Um jogo de futebol para 3 amigos: a roleta sorteia, as cartas passam de mão em mão e o melhor elenco leva a taça.</p>
        <div className="mt-10 text-2xl text-neutral-400 animate-bounce">↓</div>
      </section>
      <section className="max-w-md mx-auto px-6 pb-4">
        {STEPS.map(([n, t, d]) => (
          <div key={n} className="border-t-2 border-green-900 py-6">
            <div className="text-3xl font-black text-green-700">{n}</div>
            <div className="font-bold mt-2">{t}</div>
            <p className="text-sm text-neutral-500 mt-1">{d}</p>
          </div>))}
      </section>
      <section className="max-w-md mx-auto px-4 py-6 space-y-5">
        <h2 className="text-3xl font-black px-1">Crie a sua sala</h2>
        {err && <p className="text-red-600 font-bold px-1">{err}</p>}
        {LG.map(l => (
          <div key={l.k} className={`${l.bg} text-white rounded-[2rem] p-7 shadow-xl`}>
            <h3 className="text-4xl font-black leading-none tracking-tight">{l.t}</h3>
            <p className="mt-4 text-white/80">{l.d}</p>
            <div className="mt-5 flex items-center gap-3">
              <div className="flex -space-x-3">{l.av.map(n => <Foto key={n} p={{ nome: n }} cls="w-12 h-12 rounded-full border-2 border-white bg-white text-black" />)}</div>
              <span className="text-sm text-white/80">{l.n}</span>
            </div>
            <div className="mt-6 flex gap-2">
              <button className={`rounded-xl px-5 py-3 font-extrabold ${l.btn}`} onClick={() => go(l.k, 'online')}>Criar sala</button>
              <button className="rounded-xl px-4 py-3 font-bold border border-white/50" onClick={() => go(l.k, 'public')}>Salas públicas</button>
            </div>
            <div className="mt-4 flex gap-5 text-sm">
              <button className="underline text-white/80" onClick={() => go(l.k, 'solo')}>Treinar contra bots</button>
              <button className="underline text-white/80" onClick={() => go(l.k, 'local')}>Mesmo celular</button>
            </div>
          </div>))}
      </section>
      <section className="max-w-md mx-auto px-5 pb-14 space-y-3">
        <div className="font-bold">Já tem um código de sala?</div>
        <div className="flex gap-2">
          <input className="w-full rounded-xl border-2 border-neutral-300 p-3 font-bold text-black" placeholder="FUT42" value={code} onChange={e => setCode(e.target.value.toUpperCase())} />
          <button className="rounded-xl px-5 font-extrabold bg-green-900 text-white" onClick={() => setScr('join')}>Entrar</button>
        </div>
      </section>
    </div>);

  if (!g && scr === 'create') {
    const h = f.humans, nb = 3 - h, on = f.type === 'online', mn = on ? 2 : 1;
    const lgName = f.league === 'brasileiro' ? 'Futebol Brasileiro' : 'Futebol Europeu';
    const sub = { solo: 'Treinar contra bots', local: 'Mesmo celular', online: 'Sala online' }[f.type];
    const create = () => em('create', { type: f.type, pub: f.pub, name, cfg: { names: f.names, league: f.league, size: f.size, mode: f.mode, humans: h, formation: f.mode === 'liga' ? (f.formation || DEFF[f.size]) : DEFF[f.size] } });
    const H = ({ children }) => <h2 className="font-black text-xl pt-4">{children}</h2>;
    const ip = 'w-full rounded-xl border-2 border-neutral-300 p-3 font-bold text-black bg-white';
    return (
      <div className="bg-white text-neutral-900 min-h-screen pb-48">
        <div className="max-w-md mx-auto px-5 pt-6 space-y-3">
          <button className="text-sm text-neutral-500" onClick={() => setScr('home')}>← Voltar</button>
          <h1 className="text-3xl font-black leading-tight">{lgName}<div className="text-lg text-green-700">{sub}</div></h1>
          <H>Tamanho do time</H>
          <Opt on={f.size === 5} onClick={() => setF(x => ({ ...x, size: 5, formation: DEFF[5] }))} icon={<SV pts={P5} />} title="5 em campo" desc="Goleiro, zagueiro, dois meias e um atacante. Jogo rápido." meta="5 rodadas de draft" />
          <Opt on={f.size === 11} onClick={() => setF(x => ({ ...x, size: 11, formation: DEFF[11] }))} icon={<SV pts={P11} />} title="11 em campo" desc="Goleiro, 4 zagueiros, 4 meias e 2 atacantes. Time completo." meta="11 rodadas de draft" />
          <H>Formato</H>
          <Opt on={f.mode === 'liga'} onClick={() => upd('mode', 'liga')} icon={IL} title="Pontos corridos + final" desc="Os 3 times se enfrentam em ida e volta. Os 2 primeiros decidem a final." meta="7 jogos, com tática ao vivo" />
          <Opt on={f.mode === 'count'} onClick={() => upd('mode', 'count')} icon={IC} title="Contagem de elencos" desc="Vence quem tiver mais BONS. Empate: mais MÉDIOS, depois menos RUINS." meta="Sem partidas" />
          {f.mode === 'liga' && <>
            <H>Formação</H>
            <div className="grid grid-cols-3 gap-2">
              {FORMS[f.size].map(([k, sub]) => (
                <button key={k} onClick={() => upd('formation', k)} className={`rounded-2xl p-3 text-center border-2 ${(f.formation || DEFF[f.size]) === k ? 'bg-white border-green-800 ring-4 ring-green-100' : 'bg-neutral-100 border-transparent'}`}>
                  <div className="font-black text-lg">{fLabel(k)}</div><div className="text-[10px] text-neutral-500 h-3">{sub}</div>
                </button>))}
            </div>
            <p className="text-sm text-neutral-500">Defensores, meias e atacantes. Vale para os 3 times.</p>
          </>}
          {f.type !== 'solo' && <>
            <H>Quantas pessoas vão jogar</H>
            <div className="flex items-center gap-4">
              <button className="w-14 h-12 rounded-2xl bg-[#e6f3ea] text-2xl font-black text-green-900 disabled:opacity-40" disabled={h <= mn} onClick={() => upd('humans', h - 1)}>−</button>
              <div className="text-5xl font-black text-green-800 w-10 text-center">{h}</div>
              <button className="w-14 h-12 rounded-2xl bg-[#e6f3ea] text-2xl font-black text-green-900 disabled:opacity-40" disabled={h >= 3} onClick={() => upd('humans', h + 1)}>+</button>
            </div>
            <p className="text-sm text-neutral-500">Os lugares que sobrarem ficam com bots{on ? '. Online, a sala começa quando todas as pessoas entrarem.' : '.'}</p>
          </>}
          {on ? <>
            <H>Seu nome</H>
            <input className={ip} placeholder="Como você quer aparecer" maxLength={14} value={name} onChange={e => setName(e.target.value)} />
            <p className="text-sm text-neutral-500">Quem entrar na sala coloca o próprio nome.</p>
            <H>Visibilidade</H>
            <Opt on={!f.pub} onClick={() => upd('pub', false)} icon={IV} title="Sala privada" desc="Só entra quem tiver o código ou o link de convite." />
            <Opt on={f.pub} onClick={() => upd('pub', true)} icon={IV} title="Sala pública" desc="Aparece na lista de salas públicas para qualquer pessoa entrar." />
          </> : <>
            <H>Nomes</H>
            {f.names.map((n, i) => <input key={i} className={ip} maxLength={14} value={n} placeholder={i < h ? `Jogador ${i + 1}` : '🤖 Bot'}
              onChange={e => upd('names', f.names.map((x, k) => k === i ? e.target.value : x))} />)}
            <p className="text-sm text-neutral-500">{f.type === 'solo' ? 'O 1º nome é você; os outros dois são bots.' : `Os ${nb ? 'últimos ' + nb + ' nomes' : 'nomes'} ${nb ? 'são de bots.' : 'são dos jogadores.'}`}</p>
          </>}
        </div>
        <div className="fixed bottom-0 inset-x-0 bg-white border-t border-neutral-200 p-4">
          <div className="max-w-md mx-auto space-y-2">
            <p className="text-sm text-neutral-600"><b className="text-black">{lgName}.</b> {f.size} em campo, {f.mode === 'liga' ? 'pontos corridos + final' : 'contagem de elencos'}, {h} {h > 1 ? 'pessoas' : 'pessoa'}, {nb} {nb === 1 ? 'bot' : 'bots'}{on ? `, sala ${f.pub ? 'pública' : 'privada'}` : ''}.</p>
            {err && <p className="text-red-600 font-bold text-sm">{err}</p>}
            <button className="w-full rounded-2xl py-4 font-extrabold bg-green-900 text-white" onClick={create}>{on ? 'Criar sala' : 'Começar partida'}</button>
          </div>
        </div>
      </div>);
  }

  if (!g) return (
    <main className="max-w-md mx-auto p-5 space-y-4">
      <h1 className="text-5xl font-black text-center italic tracking-tight text-lime-300">DRAFT FC</h1>
      {err && <p className="text-red-400 text-center font-bold">{err}</p>}
      {scr === 'public' && <div className="space-y-3">
        <input className={inp} placeholder="Seu nome" value={name} maxLength={14} onChange={e => setName(e.target.value)} />
        <Btn className="w-full" onClick={() => em('quick', { name, league: f.league })}>⚡ Entrar rápido</Btn>
        {list.length === 0 && <p className="text-center text-slate-400">Nenhuma sala aberta agora.</p>}
        {list.map(r => (
          <div key={r.code} className="flex items-center justify-between bg-slate-800 rounded-2xl p-3">
            <div><div className="font-black">{r.code} · {r.n}/{r.max}</div><div className="text-xs text-slate-400">{r.league === 'brasileiro' ? 'Brasileiro' : 'Europeu'} · {r.size} vagas · {r.mode === 'count' ? 'Contagem' : 'Pontos corridos'}</div></div>
            <Btn className="bg-amber-400 text-black" onClick={() => em('join', { code: r.code, name })}>Entrar</Btn>
          </div>))}
        <Btn className="w-full bg-sky-400 text-black" onClick={() => { setF(x => ({ ...x, type: 'online', pub: true, humans: 3, names: ['', '', ''] })); setScr('create'); }}>Criar sala pública</Btn>
        <Btn className="w-full bg-slate-700 text-white" onClick={() => setScr('home')}>Voltar</Btn>
      </div>}
      {scr === 'join' && <div className="space-y-3">
        <input className={inp} placeholder="Código" value={code} onChange={e => setCode(e.target.value.toUpperCase())} />
        <input className={inp} placeholder="Seu nome" value={name} maxLength={14} onChange={e => setName(e.target.value)} />
        <Btn className="w-full" onClick={() => em('join', { code, name })}>Entrar na sala</Btn>
        <Btn className="w-full bg-slate-700 text-white" onClick={() => setScr('home')}>Voltar</Btn>
      </div>}
    </main>);

  /* ---------- partida ---------- */
  const can = !g.seats[g.actor]?.bot && (g.local || me === g.actor);
  const M = g.m;
  const valid = [0, 1, 2].filter(i => i !== g.actor && !g.recv.includes(i));
  const lobby = ['lobby', 'starting'].includes(g.phase);
  const inMatch = ['prematch', 'live', 'half', 'matchEnd'].includes(g.phase);
  const tie = g.rank && ['BOM', 'MEDIO', 'RUIM'].every(k => g.rank[0][k] === g.rank[1][k]);
  const link = typeof location !== 'undefined' ? `${location.origin}/?sala=${g.code}` : '';
  const fi = foc ?? (me >= 0 ? me : (g.actor ?? g.starter ?? 0));
  const others = [0, 1, 2].filter(i => i !== fi);
  const tag = i => `${g.seats[i].name || '—'}${g.seats[i].bot ? ' 🤖' : ''}`;
  const board = !lobby && (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-9 h-9 rounded-full bg-green-900 text-white grid place-items-center font-black shrink-0">{(g.seats[fi].name || '?')[0]}</span>
          <b className="text-lg truncate">{tag(fi)}</b>
          {me === fi && <span className="text-[10px] font-bold text-neutral-400">VOCÊ</span>}
        </div>
        <b className="text-green-800 text-sm shrink-0">{ct(g.seats[fi].cards)}</b>
      </div>
      <Pitch2 s={g.seats[fi]} cfg={g.cfg} big onClick={() => setFoc(null)} />
      <div className="grid grid-cols-2 gap-3">
        {others.map(i => (
          <div key={i}>
            <div className="flex justify-between gap-1 text-sm font-bold mb-1"><span className="truncate">{tag(i)}</span><span className="text-green-800 shrink-0">{ct(g.seats[i].cards)}</span></div>
            <Pitch2 s={g.seats[i]} cfg={g.cfg} onClick={() => setFoc(i)} />
          </div>))}
      </div>
    </div>);
  const ok2 = 'rounded-2xl py-4 font-extrabold bg-green-900 text-white';

  return (
    <div className="bg-white text-neutral-900 min-h-screen">
      <main className="max-w-md mx-auto p-4 space-y-4">
        {lobby && <div className="text-center space-y-3 py-6">
          <div className="text-neutral-500">Código da sala</div>
          <div className="text-5xl font-black text-green-700">{g.code}</div>
          <button className="rounded-xl px-4 py-2 bg-neutral-100 font-bold" onClick={() => navigator.clipboard?.writeText(link)}>Copiar link de convite</button>
          <div className="space-y-1">{g.seats.map((s, i) => <div key={i} className={s.claimed ? 'font-bold' : 'text-neutral-400'}>{s.claimed ? `✓ ${s.name}${s.bot ? ' 🤖' : ''}` : 'Aguardando jogador...'}</div>)}</div>
          <div className="font-bold">{g.seats.filter(s => s.claimed && !s.bot).length}/{g.cfg.humans} jogadores {g.phase === 'starting' ? '— começando!' : ''}</div>
        </div>}

        {g.phase === 'roulette' && <>{board}<Wheel g={g} /></>}

        {g.phase === 'turn' && <div className="space-y-4">
          <div className="text-center text-sm font-bold text-neutral-500">Rodada {g.round + 1} de {g.total} — Posição: {g.pos}</div>
          <Ring left={left} />
          <div className="text-center font-black text-lg">{can ? (g.local ? `Vez de ${g.seats[g.actor].name}` : 'Sua vez!') : `Aguardando ${g.seats[g.actor].name} escolher...`}</div>
          {g.turn === 2 && g.msg && <div className="bg-yellow-300 text-black rounded-xl p-2 text-center font-bold">{g.msg}</div>}
          <div className="grid grid-cols-3 gap-3 pt-3">{g.offers.map((p, i) => <PCard key={p.nome} p={p} sel={sel === i} onClick={() => can && setSel(i)} />)}</div>
          {can && sel != null && <div className="grid gap-2">{valid.map(i => <button key={i} className={ok2} onClick={() => { send('pick', { ci: sel, to: i }); setSel(null); }}>Enviar para {g.seats[i].name}</button>)}</div>}
          {board}
        </div>}

        {g.phase === 'summary' && <div className="space-y-4">
          {g.msg && <div className="bg-yellow-300 text-black rounded-xl p-2 text-center font-bold">{g.msg}</div>}
          <div className="text-center bg-neutral-100 rounded-2xl p-4 font-bold">{g.seats.map((s, i) => `${s.name}: ${TL[g.dealt[i]]}`).join(' | ')}</div>
          {board}
        </div>}

        {g.phase === 'count' && <div className="space-y-3">
          <h2 className="text-center text-2xl font-black">{tie ? 'Empate total!' : `🏆 ${g.seats[g.rank[0].i].name} é o campeão!`}</h2>
          {g.rank.map((x, k) => (
            <div key={x.i} className="bg-neutral-100 rounded-2xl p-3 flex justify-between font-bold"><span>{k + 1}º {g.seats[x.i].name}</span><span>{x.BOM}B · {x.MEDIO}M · {x.RUIM}R</span></div>))}
          <p className="text-xs text-center text-neutral-500">Critério: mais BONS, depois mais MÉDIOS, depois menos RUINS.</p>
          <button className={ok2 + ' w-full'} onClick={() => send('rematch')}>Revanche</button>
          {board}
        </div>}

        {M && inMatch && <div className="space-y-3">
          <div className="text-center bg-neutral-100 rounded-2xl p-3">
            <div className="text-sm text-neutral-500">{M.final ? 'FINAL' : `Jogo ${Math.min(g.mi + 1, 6)}/6`} · {M.min}'{g.phase === 'half' ? ' · intervalo' : ''}</div>
            <div className="text-2xl font-black">{g.seats[M.h].name} {M.g[M.h]} x {M.g[M.a]} {g.seats[M.a].name}</div>
          </div>
          {g.phase === 'prematch' && <div className="text-center text-3xl font-black">{left}s</div>}
          {g.phase === 'prematch' && [M.h, M.a].map(i => (g.local || me === i) && !g.seats[i].bot && (
            <div key={i}><div className="font-bold mb-1">Estilo de {g.seats[i].name} {M.style[i] && '✔'}</div>
              <div className="grid grid-cols-2 gap-2">{STY.map(st => <Btn key={st} className={M.style[i] === st ? 'bg-yellow-300 text-black' : 'bg-neutral-200 text-neutral-900'} onClick={() => send('style', { seat: i, style: st })}>{st}</Btn>)}</div></div>))}
          {['live', 'half'].includes(g.phase) && [M.h, M.a].map(i => (g.local || me === i) && !g.seats[i].bot && (
            <div key={i}><div className="text-xs mb-1 text-neutral-500">{g.seats[i].name} · {M.style[i]}</div>
              <div className="grid grid-cols-3 gap-2">{Object.entries(SC).map(([k, v]) => <Btn key={k} className={`!px-1 text-sm ${M.stance[i] === k ? 'bg-green-700 text-white' : 'bg-neutral-200 text-neutral-900'}`} onClick={() => send('stance', { seat: i, stance: k })}>{v}</Btn>)}</div></div>))}
          <div className="bg-neutral-100 rounded-2xl p-3 text-sm space-y-1 h-44 overflow-auto">{M.log.map((l, k) => <div key={k}>{l}</div>)}</div>
          <details className="bg-neutral-50 rounded-2xl p-3 border border-neutral-200"><summary className="font-bold cursor-pointer">Ver campinhos</summary><div className="pt-3">{board}</div></details>
        </div>}

        {g.table && (inMatch || g.phase === 'done') && <div className="bg-neutral-100 rounded-2xl p-3"><Table g={g} /></div>}

        {g.phase === 'done' && <div className="space-y-3">
          <h2 className="text-center text-2xl font-black">🏆 {g.seats[g.champ].name} é o campeão!</h2>
          <button className={ok2 + ' w-full'} onClick={() => send('rematch')}>Revanche</button>
          {board}
        </div>}

        <button className="w-full rounded-2xl py-3 bg-neutral-100 text-neutral-500 text-sm font-bold" onClick={() => { localStorage.removeItem('fut'); location.href = '/'; }}>Sair da partida</button>
      </main>
    </div>);
}
