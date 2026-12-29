// Missão R1: a capa com a estrada do ano, os três cadernos do plano e o ano inteiro no calendário.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../data/store';
import { ConfirmButton, useUI } from '../components/ui';
import { diffDays, today, weekStart, addDays } from '../logic/dates';
import { nota, pn } from '../logic/musica';
import { missionProgress } from '../logic/progress';
import { festa, som } from '../logic/sons';
import { Cadernao, type Alvo } from './Cadernao';
import { Caderno } from './Caderno';
import { diasDoPlano, FASES, FIM, INICIO, type Dia, type Grupo } from './dias';
import { Ficha } from './Ficha';
import { Anel, calmo, confete, diaLongo, dm, ini, MA, MES, mexe, pct, Traco, vars } from './mz';
import { PlanIcon } from './PlanIcon';
import { Sexta, useSextas } from './Testar';
import { buildPlan, planRows, planToRemove, PLAN_VERSION, THEMES } from './plano';

export default function R1Page() {
  const { data } = useStore();
  const ui = useUI();
  const lista = useMemo(() => planRows(data), [data]);
  const rows = useMemo(() => new Map(lista.map((r) => [r.t.k, r])), [lista]);
  const dias = useMemo(() => diasDoPlano(data, rows), [data, rows]);
  const [ficha, setFicha] = useState<string | null>(null);
  const [cad, setCad] = useState<{ aba: number; alvo?: Alvo } | null>(null);
  const [pdf, setPdf] = useState<string | null>(null);
  const [sexta, setSexta] = useState(false);
  const nSexta = useSextas().reduce((a, e) => a + e.sexta!.length, 0);
  const feitos = lista.filter((r) => r.pct === 1).length;
  const t = today();
  const semana = Math.max(1, Math.min(49, Math.floor(diffDays(t, INICIO) / 7) + 1));
  const fase = FASES.find((f) => f.a <= t && f.b >= t);
  const cads = useRef<HTMLDivElement>(null);
  useEffect(() => { cads.current?.querySelectorAll('.cd').forEach((b, i) => ini(b, [{ transform: 'rotateX(-70deg)', opacity: 0 }, {}], { delay: 200 + i * 110, duration: 650 })); }, []);

  return (
    <>
      <div className="mz pgr">
        <Capa onFase={(f) => setCad({ aba: 0, alvo: { fase: f } })} />
        <div>
          <section className="box pln">
            <div className="plz">
              <div className="an"><Anel p={feitos / THEMES.length} />{pct(feitos / THEMES.length)}%</div>
              <div>
                <h2>Seu plano do ano</h2>
                <span className="mut">{feitos} de {THEMES.length} temas, semana {semana} de 49</span><br />
                {fase && <span className="fas" style={{ color: fase.k, background: fase.c }}><PlanIcon name={fase.ic} size={19} />{fase.n}, até {dm(fase.b)}</span>}
              </div>
            </div>
            <div className="cad" ref={cads}>
              {([['Plano semanal', '#cfe4ff', '#2e4a7f', '#a9c9ef'], ['O que mais cai', '#f8c9f1', '#8a2763', '#e6a6dc'], ['Temas por área', '#d9ee76', '#4b5c0e', '#b9d04f']] as const).map(([n, c, k, k2], i) => (
                <button key={n} className="cd" style={vars({ c, k, k2 })} onClick={() => setCad({ aba: i, alvo: i ? undefined : { dia: t } })}><i className="esp0" /><span className="i"><CapaCaderno i={i} /></span><b>{n}</b></button>
              ))}
            </div>
            {nSexta > 0 && (
              <button className="sxb" onClick={() => { som('folha1', 0.7); setSexta(true); }}><span className="cir"><Traco n="lapis" s={22} /></span><span><b>{nSexta > 1 ? `${nSexta} pontos` : '1 ponto'} para a sexta</b><small>o que você errou nos testes</small></span></button>
            )}
          </section>
          <Calendario dias={dias} onDia={(d) => (d.t ? setFicha(d.t) : setCad({ aba: 0, alvo: { dia: d.d } }))} />
        </div>
      </div>
      <PlanSettings />
      {cad && <Cadernao aba={cad.aba} alvo={cad.alvo} dias={dias} rows={rows} onTema={setFicha} onMissao={(id) => { setCad(null); ui.openMission(id); }} onClose={() => setCad(null)} />}
      {sexta && <Sexta onClose={() => setSexta(false)} onTema={setFicha} />}
      {ficha && <Ficha key={ficha} k={ficha} row={rows.get(ficha)!} dia={dias.find((d) => d.t === ficha)} onClose={() => setFicha(null)} onCaderno={(k) => { setFicha(null); setPdf(k); }} />}
      <Caderno k={pdf} onClose={() => setPdf(null)} />
    </>
  );
}

function CapaCaderno({ i }: { i: number }) {
  if (i === 0) return <svg viewBox="0 0 90 78" aria-hidden="true">{[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={6 + c * 20} y={8 + r * 17} width="17" height="13" rx="4.5" fill={['#ee9fcf', '#93c4f0', '#a2d29d', '#fff', '#f59a9c', '#f4d26c'][(r * 5 + c * 2) % 6]} />))}</svg>;
  if (i === 1) return <svg viewBox="0 0 90 78" aria-hidden="true">{([[78, '#fff'], [60, '#fff3b0'], [44, '#cfe4ff'], [30, '#d9ee76']] as const).map(([w, c], j) => <g key={c}><rect x="6" y={8 + j * 17} width={w} height="13" rx="6.5" fill={c} /><circle cx="12.5" cy={14.5 + j * 17} r="4" fill="#8a2763" opacity=".35" /></g>)}</svg>;
  return <span className="bolas">{MA.map((a) => <span key={a.id} style={{ color: a.k }}><PlanIcon name={a.ic} size={22} /></span>)}</span>;
}

// ── Capa: título que toca, luzes e a estrada do ano ───────────

const FRASES = [
  'tudo vai dar certo', 'já deu certo', 'eu sou capaz de gabaritar a prova', 'um dia de cada vez, eu consigo',
  'sou feliz, alegre e forte', 'tenho amor e muita sorte aonde quer que eu vá', 'a vaga já tem o meu nome', 'Otorrino, me espera',
  'eu já sei mais do que ontem', 'eu termino o que começo', 'mais de 90 acertos: é para mim', 'um tema por vez e eu chego lá',
  'errar hoje é acertar no dia da prova', 'eu confio em mim', 'o que é meu já está a caminho', 'eu estudo com calma',
];
const CHEGOU = FRASES.indexOf('Otorrino, me espera'); // no fim da estrada
const LUZES: [string, Record<string, string>][] = [
  ['width:190px;height:190px;left:-50px;top:-50px', { t: '9s', x: '90px', y: '70px' }],
  ['width:120px;height:120px;left:64%;top:20px', { l: 'rgba(255,243,176,.75)', t: '12s', x: '-80px' }],
  ['width:250px;height:250px;left:50%;top:120px', { l: 'rgba(207,228,255,.5)', t: '14s', x: '-110px' }],
  ['width:80px;height:80px;left:18%;top:170px', { l: 'rgba(248,201,241,.95)', t: '7s', x: '60px' }],
  ['width:46px;height:46px;left:78%;top:230px', { l: 'rgba(255,243,176,.95)', t: '8s', y: '-90px' }],
];
const css = (s: string) => Object.fromEntries(s.split(';').map((x) => x.split(':'))) as React.CSSProperties;

function Capa({ onFase }: { onFase: (i: number) => void }) {
  const { data } = useStore();
  const [f, setF] = useState(() => Math.floor(Math.random() * FRASES.length)); // cada visita começa em uma
  const topo = useRef<HTMLDivElement>(null);
  const t = today();
  const plano = data.missions.filter((m) => m.plan === 'r1');
  const ws = weekStart(t);
  const daSemana = plano.filter((m) => m.scheduledDate && m.scheduledDate >= ws && m.scheduledDate <= addDays(ws, 6));
  const ok = (l: typeof plano) => l.filter((m) => missionProgress(m).complete).length;
  // a frase troca sozinha; tocar nela recomeça a contagem
  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) setF((x) => (x + 1) % FRASES.length); }, 9000);
    return () => clearInterval(id);
  }, [f]);
  // de vez em quando, uma estrela cadente
  useEffect(() => {
    const id = setInterval(() => {
      if (calmo() || document.hidden || document.body.style.overflow === 'hidden') return;
      const e = document.createElement('i');
      e.className = 'cad0';
      e.style.cssText = `left:${20 + Math.random() * 50}%;top:${10 + Math.random() * 70}px`;
      topo.current?.append(e);
      setTimeout(() => e.remove(), 1300);
    }, 5200);
    return () => clearInterval(id);
  }, []);
  const outra = () => setF((x) => (x + 1) % FRASES.length);
  return (
    <div className="top" ref={topo}>
      {LUZES.map(([s, v]) => <span key={s} className="luz" style={{ ...css(s), ...vars(v) }} />)}
      <h1 className="tit" aria-label="Missão R1">{[...'MissãoR1'].map((c, i) => (
        <button key={i} tabIndex={-1} aria-hidden="true" className={i > 5 ? 'r' : ''} style={vars({ i })} onClick={(e) => {
          nota(pn(i), 0.7, 0.15);
          mexe(e.currentTarget, 'nt');
          if (i === 7) { outra(); festa(); confete(window.innerWidth / 2, 130); }
        }}>{c}</button>
      ))}</h1>
      <button className="fra" onClick={() => { som('bolha', 0.5); outra(); }} aria-label={`${FRASES[f]}. Tocar para outra frase`}><span key={f} className={FRASES[f].length > 33 ? 'fra-longa' : ''}>{FRASES[f]}</span></button>
      <Estrada onFase={onFase} onFim={() => setF(CHEGOU)} />
      <div className="tres">
        <span><b>{ok(plano)}/{plano.length}</b>missões</span>
        <span><b>{ok(daSemana)}/{daSemana.length}</b>nesta semana</span>
        <span><b>{Math.max(0, diffDays(FIM, t))}</b>dias até lá</span>
      </div>
    </div>
  );
}

const W = 1560;
const xDe = (d: string) => 56 + (diffDays(d, INICIO) / 343) * (W - 170);
const yDe = (x: number) => 128 - 34 * Math.sin(x / 150 + 0.1);
const PONTOS = Array.from({ length: 60 }, (_, i) => 56 + (i * (W - 170)) / 59);
const faseDe = (d: string) => Math.max(0, FASES.reduce((a, f, i) => (f.a <= d ? i : a), 0));
const NOTAS = [0, 2, 4, 5, 7, 5, 4, 2, 1, 3, 5, 6, 8, 6, 5, 3];

/** arrastar a estrada toca: cada semana é uma nota, e você caminha junto */
function Estrada({ onFase, onFim }: { onFase: (i: number) => void; onFim: () => void }) {
  const rol = useRef<HTMLDivElement>(null);
  const voce = useRef<SVGGElement>(null);
  const est = useRef({ n: -1, f: -1, fim: false, mudo: true });
  /** onde a bolinha está para cada rolagem; nas pontas ela acelera para alcançar o primeiro e o último dia */
  const lugar = (s: number, R: HTMLElement) => {
    const cw = R.clientWidth, max = R.scrollWidth - cw;
    if (max < 2) return xDe(today());
    const sobra = xDe(FIM) - (max + cw * 0.42 + 44);
    return Math.max(56, Math.min(xDe(FIM), s + Math.min(1, s / 120) * cw * 0.42 + 44 + (1 - Math.min(1, Math.max(0, max - s) / 120)) * sobra));
  };
  const pinta = () => {
    const R = rol.current, v = voce.current;
    if (!R || !v) return;
    const hoje = today(), xh = xDe(hoje);
    let x = lugar(R.scrollLeft, R);
    if (Math.abs(x - xh) < 3) x = xh; // a rolagem anda de pixel em pixel: encaixa no dia de hoje
    const D = R.querySelectorAll('.dt');
    let n = 0;
    PONTOS.forEach((p, i) => { const a = p <= x + 1; D[i]?.classList.toggle('ac', a); if (a) n = i; });
    const e = est.current;
    if (n !== e.n) { if (!e.mudo) nota(pn(NOTAS[n % 16]), 0.5, 0.09); e.n = n; }
    const d = addDays(INICIO, Math.round(((x - 56) / (W - 170)) * 343));
    const f = faseDe(d);
    v.setAttribute('transform', `translate(${x} ${yDe(x)})`);
    v.querySelector('.quem')!.textContent = d === hoje ? 'Você, hoje' : 'Você em';
    v.querySelector('.qdo')!.textContent = `${Number(d.slice(8))} de ${MES[Number(d.slice(5, 7)) - 1].slice(0, 3).toLowerCase()}`;
    if (f !== e.f) {
      // trocou de fase: a bolinha muda de cor e de desenho, e a data da troca acende
      v.style.setProperty('--c', FASES[f].c);
      v.style.setProperty('--k', FASES[f].k);
      v.querySelectorAll('.icf').forEach((g, i) => g.classList.toggle('on', i === f));
      R.querySelectorAll('.troca').forEach((g, i) => g.classList.toggle('on', i === f));
      if (!e.mudo) {
        som('bolhona', 0.6, 0.9 + f * 0.05);
        ini(v.querySelector('.bola'), [{ transform: 'scale(1.7)' }, {}], { duration: 420 });
        ini(R.querySelectorAll('.troca')[f], [{ transform: 'translateY(-9px) scale(1.25)' }, {}], { duration: 420 });
      }
      e.f = f;
    }
    if (R.scrollLeft + R.clientWidth > R.scrollWidth - 12 && !e.fim && !e.mudo) { e.fim = true; festa(); confete(window.innerWidth * 0.7, 230); onFim(); }
    if (R.scrollLeft < R.scrollWidth * 0.7) e.fim = false;
  };
  useEffect(() => {
    // começa onde ela está hoje
    const R = rol.current;
    if (!R) return;
    const alvo = Math.max(56, Math.min(xDe(FIM), xDe(today())));
    let a = 0, b = R.scrollWidth - R.clientWidth;
    for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (lugar(m, R) < alvo) a = m; else b = m; }
    R.scrollLeft = b < 1 ? 0 : b;
    pinta();
    const id = setTimeout(() => { est.current.mudo = false; }, 600);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ex = W - 52;
  return (
    <div className="rol" ref={rol} onScroll={pinta}>
      <svg width={W} height="246" viewBox={`0 0 ${W} 246`} role="img" aria-label="A estrada do ano, de hoje até a prova">
        {PONTOS.map((x) => <circle key={x} className="dt" cx={x} cy={yDe(x)} r="4" style={vars({ c: FASES[faseDe(addDays(INICIO, Math.round(((x - 56) / (W - 170)) * 343)))].c })} />)}
        {FASES.map((f) => {
          const x = xDe(f.a), y = yDe(x);
          return (
            <g key={`t${f.a}`} className="troca" style={vars({ c: f.c, k: f.k })}>
              {y < 146 && <path d={`M${x} ${y + 9}V165`} />}
              <rect x={x - 4} y="167" width="46" height="19" rx="9.5" /><text x={x + 19} y="180.5" textAnchor="middle">{dm(f.a)}</text>
            </g>
          );
        })}
        {FASES.map((f, i) => {
          const x = xDe(f.a), w = xDe(f.b) - x;
          return (
            <g key={f.a} style={{ cursor: 'pointer' }} role="button" aria-label={`Abrir ${f.n} no plano`} onClick={() => onFase(i)}>
              <rect x={x - 4} y="190" width={w + 2} height="42" rx="21" fill={f.c} />
              <svg x={x + 5} y="199" width="24" height="24" style={{ color: f.k }}><PlanIcon name={f.ic} size={24} /></svg>
              <text x={x + 34} y="216" className="tx" fontSize="14.5" fill="#1d2541">{w > 150 ? f.n : f.n.replace('Férias de julho', 'Férias').replace('Reta final', 'Final')}</text>
            </g>
          );
        })}
        <g transform={`translate(${ex} ${yDe(ex)})`}><circle r="30" fill="#fff3b0" /><svg x="-19" y="-19" width="38" height="38" style={{ color: '#735511' }}><PlanIcon name="h:ear-nose-throat" size={38} /></svg></g>
        <text x={ex} y={yDe(ex) + 53} textAnchor="middle" className="tx" fontSize="16" fill="#fff">Otorrino</text>
        <g className="i-voce" ref={voce}>
          <g className="bola"><circle r="15" />{FASES.map((f) => <svg key={f.a} className="icf" x="-10" y="-10" width="20" height="20"><PlanIcon name={f.ic} size={20} /></svg>)}</g>
          <rect x="-42" y="-65" width="84" height="40" rx="17" fill="#fff" /><path d="M-6 -26h12l-6 7z" fill="#fff" />
          <text className="quem" y="-49" textAnchor="middle">Você, hoje</text><text className="qdo" y="-33" textAnchor="middle" />
        </g>
      </svg>
    </div>
  );
}

// ── O plano no calendário ─────────────────────────────────────

const FILTROS: [Grupo, string, string][] = [...MA.map((a) => [a.id as Grupo, a.n, a.cp] as [Grupo, string, string]), ['rev', 'Revisão', '#cbb7ee'], ['sim', 'Prova antiga', '#2e4a7f']];
const TOM: Partial<Record<Grupo, number>> = { go: 1.3, clinica: 0.95, cirurgia: 1.1, pediatria: 1.45, preventiva: 1, rev: 0.85, sim: 0.7 };

function Calendario({ dias, onDia }: { dias: Dia[]; onDia: (d: Dia) => void }) {
  const t = today();
  const porDia = useMemo(() => { const m = new Map<string, Dia>(); for (const d of dias) if (!m.has(d.d)) m.set(d.d, d); return m; }, [dias]);
  const [sel, setSel] = useState<Dia | undefined>(() => dias.find((d) => d.d >= t) ?? dias[dias.length - 1]);
  const [fil, setFil] = useState<Grupo | null>(null);
  const mos = useRef<HTMLDivElement>(null);
  const faixa = useRef<HTMLButtonElement>(null);
  const segura = useRef(false);
  const dia = sel ? porDia.get(sel.d) ?? sel : undefined;
  // passar o dedo pelo ano: cada dia faz um tique no tom da área
  const vai = (e: React.PointerEvent) => {
    const k = (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-d]') as HTMLElement | null)?.dataset.d;
    const d = k ? porDia.get(k) : undefined;
    if (!d || d.d === dia?.d) return;
    setSel(d);
    som('tique', 0.8, TOM[d.a] ?? 0.8);
    ini(faixa.current?.querySelector('.cir'), [{ transform: 'scale(.6)' }, {}], { duration: 260 });
  };
  useEffect(() => {
    const solta = () => { segura.current = false; };
    window.addEventListener('pointerup', solta);
    window.addEventListener('pointercancel', solta);
    return () => { window.removeEventListener('pointerup', solta); window.removeEventListener('pointercancel', solta); };
  }, []);
  // na primeira vez que aparece, o ano se pinta em onda
  useEffect(() => {
    const g = mos.current;
    if (!g || calmo() || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([x]) => {
      if (!x.isIntersecting) return;
      io.disconnect();
      const o = g.getBoundingClientRect();
      g.querySelectorAll('button').forEach((b) => { const q = b.getBoundingClientRect(); ini(b, [{ transform: 'scale(0)' }, {}], { delay: (q.left - o.left + (q.top - o.top) * 0.7) * 1.1, duration: 380 }); });
    }, { threshold: 0.15 });
    io.observe(g);
    return () => io.disconnect();
  }, []);
  return (
    <section className="box">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}><h2>O plano no calendário</h2><b className="mut">2027</b></div>
      {dia && (
        <button className="hoj" ref={faixa} style={vars({ c: dia.c, k: dia.k })} onClick={() => onDia(dia)}>
          <span className="cir"><PlanIcon name={dia.ic} size={28} /></span>
          <span><b>{dia.n}</b><small>{dia.d === t ? 'hoje, ' : ''}{diaLongo(dia.d)}</small></span>
        </button>
      )}
      <div className={`mos ${fil ? 'fil' : ''}`} ref={mos} onPointerDown={(e) => { segura.current = true; (e.target as Element).releasePointerCapture?.(e.pointerId); vai(e); }} onPointerMove={(e) => { if (segura.current) vai(e); }}>
        {MES.map((m, i) => {
          const mm = String(i + 1).padStart(2, '0');
          const n = new Date(2027, i + 1, 0).getDate();
          const vazio = (new Date(2027, i, 1).getDay() + 6) % 7;
          return (
            <div key={m} className="moz"><b>{m[0].toUpperCase() + m.slice(1)}</b><div className="cg">
              {Array.from({ length: vazio }, (_, j) => <i key={`v${j}`} className="e" />)}
              {Array.from({ length: n }, (_, j) => {
                const k = `2027-${mm}-${String(j + 1).padStart(2, '0')}`;
                const d = porDia.get(k);
                if (!d) return <i key={k} className={k === t ? 'hoje' : ''} />;
                return <button key={k} data-d={k} aria-label={`${j + 1} de ${m}, ${d.n}${d.feito ? ', feito' : ''}`} className={`${d.a === fil ? 'v' : ''} ${d.d === dia?.d ? 'hjz' : ''}`} style={vars({ c: FILTROS.find((f) => f[0] === d.a)?.[2] ?? '#eadfe9' })} onClick={() => setSel(d)}>{d.feito ? '♥' : ''}</button>;
              })}
            </div></div>
          );
        })}
      </div>
      <div className="lg">{FILTROS.map(([id, n, c]) => <button key={id} aria-pressed={fil === id} className={fil === id ? 'on' : ''} style={vars({ c })} onClick={() => { som('bolha', 0.55); setFil(fil === id ? null : id); }}><i />{n}</button>)}</div>
    </section>
  );
}

function PlanSettings() {
  const { data, snapshot, saveMany, saveSettings, deleteMission, deleteChapter } = useStore();
  const ui = useUI();
  const inTrail = data.missions.some((m) => m.plan === 'r1');
  return (
    <details className="r1-cfg">
      <summary>Plano na trilha</summary>
      <p className="muted small">{inTrail ? 'As missões do plano estão na sua trilha. Você pode editar, mover ou apagar cada uma normalmente.' : 'As missões do plano não estão na trilha agora.'}</p>
      <div className="btn-row">
        <button className="btn btn-quiet btn-sm" onClick={() => {
          const docs = buildPlan(snapshot());
          saveMany(docs);
          saveSettings({ r1Plan: PLAN_VERSION });
          const n = docs.filter((x) => x.col === 'missions').length;
          ui.toast(n ? `${n} ${n === 1 ? 'missão voltou' : 'missões voltaram'} para a trilha ✨` : 'Não falta nenhuma missão do plano.', 'diva');
        }}>Repor missões que faltam</button>
        {inTrail && (
          <ConfirmButton className="btn btn-quiet btn-sm" label="Tirar o plano da trilha" question="Tirar as missões do plano que você ainda não começou? O checklist e os registros ficam." confirmLabel="Tirar" onConfirm={() => {
            const { missions, chapters } = planToRemove(snapshot());
            missions.forEach((m) => deleteMission(m.id));
            chapters.forEach((c) => deleteChapter(c.id));
            ui.toast('Plano fora da trilha. O checklist continua aqui.');
          }} />
        )}
      </div>
    </details>
  );
}

