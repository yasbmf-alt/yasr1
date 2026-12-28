// Início dos simulados: o próximo, os números, a montanha da evolução e os ingressos.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../data/store';
import cerebro from '../../assets/mz/cerebro.webp';
import { occurrences } from '../../logic/agenda';
import { addDays, diffDays, fmtMinutes, fromKey, today } from '../../logic/dates';
import { som } from '../../logic/sons';
import { areaMz, calmo, conta, DIA, dm, ini, MES, pct, vars } from '../../r1/mz';
import { PlanIcon } from '../../r1/PlanIcon';
import { BIG_AREAS, type BigArea, type Simulado } from '../../types';

const CORES: [string, string][] = [['#cfe4ff', '#2e4a7f'], ['#f8c9f1', '#8a2763'], ['#e9d8ff', '#5a3d99'], ['#fff0a8', '#735511'], ['#ffd9cf', '#9c4a32']];
const MONTES = ['#cfc3f5', '#f6c3dd', '#c3d9fb', '#fbd0bd', '#c5ead0'];
const ONDE: Record<number, number[]> = { 1: [188], 2: [118, 262], 3: [72, 188, 304], 4: [52, 142, 232, 322], 5: [44, 118, 193, 268, 331] };
const val = (c?: number | null, t?: number | null) => (t && c != null ? c / t : null);
const errosDe = (s: Simulado) => s.errors?.reduce((a, g) => a + (g.items?.length ?? 0), 0) ?? s.wrongTopics.length;
const areasDe = (s: Simulado) => BIG_AREAS.map((a) => ({ a, v: val(s.areas?.[a]?.correct, s.areas?.[a]?.total) })).filter((x): x is { a: BigArea; v: number } => x.v != null);

export function SimHome({ list, meta, onNew, onCorr, onDiag }: { list: Simulado[]; meta: number; onNew: () => void; onCorr: (id: string) => void; onDiag: () => void }) {
  const { data } = useStore();
  const t = today();
  const [aberto, setAberto] = useState<string | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const ps = list.map((s) => val(s.correct, s.total)).filter((x): x is number => x != null);
  const media = ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : null;
  const corrigidos = list.filter((s) => s.correctionDoneAt).length;
  const next = useMemo(() => {
    const ev = occurrences(data.events.filter((e) => e.type === 'simulado'), t, addDays(t, 90)).map((o) => ({ date: o.date, name: o.ev.title || 'Simulado' }));
    const ms = data.missions.filter((m) => m.kind === 'simulado' && m.scheduledDate && m.scheduledDate >= t).map((m) => ({ date: m.scheduledDate!, name: m.label }));
    return [...ev, ...ms].sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
  }, [data.events, data.missions, t]);
  const falta = next ? diffDays(next.date, t) : 0;
  const ult = [...list].reverse().find((s) => areasDe(s).length);

  useEffect(() => {
    const r = raiz.current;
    if (!r || calmo()) return;
    r.querySelectorAll('.kp b').forEach((b, i) => {
      ini(b.parentElement, [{ transform: 'scale(.6)', opacity: 0 }, {}], { delay: i * 70 });
      const m = /^(\d+)(.*)$/.exec(b.textContent ?? '');
      if (m) conta(b, Number(m[1]), m[2]);
    });
    r.querySelectorAll('.tk').forEach((x, i) => { if (i < 6) ini(x, [{ transform: 'translateX(110%) rotate(6deg)' }, {}], { delay: 250 + i * 90, duration: 600 }); });
    r.querySelectorAll('.ar1 u i').forEach((b, i) => ini(b, [{ width: 0 }, {}], { delay: 300 + i * 110, duration: 900 }));
  }, []);
  const toca = (id: string, abrir = false) => {
    som('rasga', 0.6, 1.1);
    const vai = aberto === id && !abrir ? null : id;
    if (vai) som('neve', 0.7, 1, 0.55);
    setAberto(vai);
  };

  return (
    <div className="mz smh" ref={raiz}>
      <div className="duas">
        <div>
          <div className="px">
            {next ? (
              <>
                <div><h2>{next.name}</h2><p>{DIA[fromKey(next.date).getDay()]}, {falta === 0 ? 'é hoje' : falta === 1 ? 'é amanhã' : `daqui a ${falta} dias`}</p></div>
                <div className="fdt"><u>{MES[Number(next.date.slice(5, 7)) - 1].toUpperCase()}</u><b>{next.date.slice(8)}</b>{falta > 1 ? `faltam ${falta} dias` : falta === 1 ? 'falta 1 dia' : 'boa prova'}</div>
              </>
            ) : <div><h2>Nada agendado</h2><p>Toque em Agendar para marcar o próximo.</p></div>}
          </div>
          {list.length > 0 && (
            <div className="kp">
              <div style={vars({ c: 'linear-gradient(160deg,#eef8bd,#d9ee76)' })}><b>{list.length}</b>{list.length === 1 ? 'feito' : 'feitos'}</div>
              <div style={vars({ c: '#ffe3dc' })}><b>{media == null ? '—' : `${pct(media)}%`}</b>média</div>
              <div style={vars({ c: '#fff3b0' })}><b>{ps.length ? `${pct(Math.max(...ps))}%` : '—'}</b>melhor</div>
              <div style={vars({ c: '#e9d8ff' })}><b>{corrigidos}/{list.length}</b>corrigidos</div>
            </div>
          )}
          <Montanhas list={list} meta={meta} aberto={aberto} onSobe={(id) => toca(id, true)} />
          {ult && (
            <section className="box">
              <h2>Por área</h2>
              {areasDe(ult).map(({ a, v }) => {
                const z = areaMz(a);
                return <div key={a} className="ar1" style={vars({ a: z.c, k: z.k, p: z.cp })}><span className="cir"><PlanIcon name={z.ic} size={27} /></span><div><p>{z.n}<span>{pct(v)}%</span></p><u><i style={{ width: `${pct(v)}%` }} /></u></div></div>;
              })}
            </section>
          )}
        </div>
        <div>
          <h2 className="smt">Meus simulados</h2>
          {!list.length && <button className="tkv" onClick={onNew}><b>Seu primeiro ingresso</b><span>Registre um simulado e ele aparece aqui, com a nota e a correção.</span></button>}
          {[...list].reverse().map((s, i) => <Ingresso key={s.id} s={s} n={list.length - i} cor={CORES[i % CORES.length]} on={aberto === s.id} onToca={() => toca(s.id)} onCorr={() => onCorr(s.id)} />)}
          {list.length > 0 && (
            <button className="box dgn" onClick={onDiag}><h2>O que seus erros estão dizendo</h2><p>Meu diagnóstico</p><img src={cerebro} width="112" alt="" /></button>
          )}
        </div>
      </div>
    </div>
  );
}

function Ingresso({ s, n, cor, on, onToca, onCorr }: { s: Simulado; n: number; cor: [string, string]; on: boolean; onToca: () => void; onCorr: () => void }) {
  const v = val(s.correct, s.total);
  const feito = !!s.correctionDoneAt;
  const erros = errosDe(s);
  const areas = areasDe(s);
  const barras = useRef<HTMLDivElement>(null);
  useEffect(() => { if (on) barras.current?.querySelectorAll('i').forEach((b, q) => conta(b, pct(areas[q].v))); }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={`tk ${on ? 'on' : ''}`} style={vars({ c: cor[0], k: cor[1] })}>
      <div className="fr" role="button" tabIndex={0} aria-expanded={on} aria-label={`${s.name}, ${v == null ? 'sem nota' : `${pct(v)}%`}`} onClick={onToca} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onToca(); } }}>
        <span className="es1">Nº {n}<b>{v == null ? '—' : `${pct(v)}%`}</b>{s.correct ?? '—'} de {s.total ?? '—'}<i className="cb" /></span>
        <span className="co">
          <h3>{s.name}</h3>
          <dl><div><dt>data</dt><dd>{dm(s.date)}</dd></div><div><dt>questões</dt><dd>{s.total ?? '—'}</dd></div>{s.minutes ? <div><dt>tempo</dt><dd>{fmtMinutes(s.minutes)}</dd></div> : null}</dl>
          <span className="pe">{feito ? <><span>{on ? 'Fechar análise' : 'Ver análise'}</span><span className="car">CORRIGIDO</span></> : <button className="cor1" onClick={(e) => { e.stopPropagation(); onCorr(); }}>{erros ? `Corrigir ${erros} ${erros === 1 ? 'erro' : 'erros'}` : 'Abrir correção'}</button>}</span>
        </span>
      </div>
      <div className="anl" aria-hidden={!on}><div>
        {areas.length ? <div ref={barras}>{areas.map(({ a, v: x }, q) => <span key={a}><i style={{ ...vars({ c: areaMz(a).cp }), height: on ? 28 + pct(x) * 0.8 : 0, transitionDelay: `${q * 70}ms` }}>{pct(x)}</i>{areaMz(a).n}</span>)}</div> : <p className="mut san">Sem notas por área neste simulado.</p>}
        <button className="rvc" tabIndex={on ? 0 : -1} onClick={onCorr}>{feito ? 'Rever a correção' : 'Ir para a correção'}</button>
      </div></div>
    </div>
  );
}

function Montanhas({ list, meta, aberto, onSobe }: { list: Simulado[]; meta: number; aberto: string | null; onSobe: (id: string) => void }) {
  const ult = list.map((s) => ({ s, v: val(s.correct, s.total) })).filter((x): x is { s: Simulado; v: number } => x.v != null).slice(-5);
  const X = ONDE[ult.length] ?? [];
  const V = ult.map((x) => pct(x.v));
  const lo = Math.min(...V, pct(meta) - 13), hi = Math.max(...V, pct(meta));
  const y = (v: number) => 222 - ((v - lo) / Math.max(1, hi - lo)) * 126;
  const ibx = ult.findIndex((x) => x.s.id === aberto);
  const ib = ibx < 0 ? ult.length - 1 : ibx;
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const s = svg.current;
    if (!s || calmo()) return;
    s.querySelectorAll('.mt').forEach((m, i) => ini(m, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { delay: 120 + i * 130, duration: 700 }));
    const b = s.querySelector<SVGGElement>('.band');
    b?.animate([{ transform: 'translate(331px,-60px) rotate(40deg)' }, { transform: b.style.transform }], { duration: 600, delay: 900, fill: 'backwards', easing: 'cubic-bezier(.4,1.5,.5,1)' });
    const id = setTimeout(() => som('neve', 0.7), 1250);
    return () => clearTimeout(id);
  }, []);
  if (!ult.length) return null;
  return (
    <div className="mon">
      <svg ref={svg} viewBox="0 0 375 330" width="100%" role="img" aria-label={`Notas dos últimos simulados: ${V.join(', ')}. Meta ${pct(meta)}%`}>
        <defs><radialGradient id="mz-sol"><stop stopColor="#fff6c4" /><stop offset="1" stopColor="#fff6c4" stopOpacity="0" /></radialGradient></defs>
        <circle cx="300" cy="105" r="115" fill="url(#mz-sol)" />
        <g fill="#fff" opacity=".6"><circle cx="66" cy="112" r="15" /><circle cx="142" cy="82" r="22" /><circle cx="196" cy="110" r="9" /></g>
        <path d={`M0 ${y(pct(meta))}h375`} stroke="#fff" strokeWidth="3" strokeDasharray="7 7" />
        <text x="14" y={y(pct(meta)) - 8} fontFamily="Figtree" fontWeight="800" fontSize="13.5" fill="#55507a">meta {pct(meta)}%</text>
        {ult.map(({ s }, i) => {
          const t = y(V[i]), x = X[i], w = (62 + i * 4) * (ult.length < 4 ? 1.35 : 1);
          return (
            <g key={s.id} className={`mt ${i === ib ? 'on' : ''}`} role="button" aria-label={`${s.name}, ${V[i]}%`} onClick={() => onSobe(s.id)}>
              <path d={`M${x - w} 332C${x - w * 0.5} 320 ${x - 32} ${t} ${x} ${t}S${x + w * 0.5} 320 ${x + w} 332z`} fill={MONTES[i]} stroke="#fff" strokeWidth="3" />
              <path d={`M${x - 20} ${t + 21}Q${x - 11} ${t} ${x} ${t}t20 21q-6 8-12 0-8 11-16 0-6 7-12 0z`} fill="#fff" />
              <text x={x} y={t + 58} textAnchor="middle" fontFamily="Bricolage Grotesque" fontWeight="800" fontSize="24" fill="#1d2541">{V[i]}</text>
            </g>
          );
        })}
        <g className="band" style={{ transform: `translate(${X[ib]}px,${y(V[ib])}px)` }}><path d="M0 3v-50" stroke="#2e4a7f" strokeWidth="4" strokeLinecap="round" /><path d="M2-46q12-6 20 0t18-1l-6 10 5 10q-10 5-18 0t-19 1z" fill="#f38cb8" /></g>
      </svg>
      <h2>Minha evolução</h2>
    </div>
  );
}
