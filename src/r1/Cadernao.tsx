// O caderno do plano em tela cheia: semana por semana, o que mais cai e os temas por área.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { addDays, today } from '../logic/dates';
import { papel, som } from '../logic/sons';
import type { Area } from '../types';
import { colunaDe, ESPS, FASES, RANKING, semanaDe, type Dia } from './dias';
import { useMarcar } from './Checklist';
import { calmo, dm, diaLongo, ini, MA, Porta, Traco, Troca, ultimaOrigem, useTela, vars } from './mz';
import { Faixa } from './faixas';
import { PlanIcon } from './PlanIcon';
import { checkedOf, specOf, THEMES, type PlanTheme, type ThemeRow } from './plano';

export const ABAS = [['Plano semanal', '#cfe4ff'], ['O que mais cai', '#f8c9f1'], ['Temas por área', '#d9ee76']] as const;
export type Alvo = { fase?: number; dia?: string };

export function Cadernao({ aba: a0, alvo, dias, rows, onTema, onMissao, onClose }: {
  aba: number; alvo?: Alvo; dias: Dia[]; rows: Map<string, ThemeRow>; onTema: (k: string) => void; onMissao: (id: string) => void; onClose: () => void;
}) {
  const [aba, setAba] = useState(a0);
  const [balao, setBalao] = useState<Dia | null>(null);
  const cw = useRef<HTMLDivElement>(null);
  const folhas = useRef<HTMLDivElement>(null);
  const pag = useRef<HTMLDivElement>(null);
  const fecha = () => { som('fecha', 0.9); onClose(); };
  useTela(true, fecha);
  useLayoutEffect(() => {
    som('abre', 0.9);
    som('folha2', 0.6, 1, 0.16);
    const r = ultimaOrigem();
    if (!r || calmo()) return;
    cw.current?.animate([
      { clipPath: `inset(${Math.max(0, r.top)}px ${Math.max(0, window.innerWidth - r.right)}px ${Math.max(0, window.innerHeight - r.bottom)}px ${Math.max(0, r.left)}px round 22px)`, transform: 'rotate(-2deg)' },
      { clipPath: 'inset(0 0 0 0 round 0px)', transform: 'none' },
    ], { duration: 520, easing: 'cubic-bezier(.3,1.1,.4,1)' });
  }, []);
  // a folha antiga vira por cima da nova, presa no espiral
  const vira = (i: number) => {
    if (i === aba) return;
    papel();
    const p = pag.current;
    if (p && folhas.current && !calmo()) {
      const v = p.cloneNode(true) as HTMLElement;
      v.className = 'pag voa';
      folhas.current.append(v);
      v.scrollTop = p.scrollTop;
      v.scrollLeft = p.scrollLeft;
      setTimeout(() => v.remove(), 740);
    }
    setBalao(null);
    setAba(i);
  };
  useLayoutEffect(() => { pag.current?.scrollTo(0, 0); }, [aba]);
  return (
    <Porta>
      <div className="cwz on" ref={cw} role="dialog" aria-modal="true" aria-label="Meu plano">
        <div className="cab">
          <button className="fxz" onClick={fecha} aria-label="Fechar">✕</button>
          {ABAS.map(([n, c], i) => <button key={n} className={aba === i ? 'on' : ''} aria-pressed={aba === i} style={vars({ c })} onClick={() => vira(i)}>{n}</button>)}
        </div>
        <div className="fol" ref={folhas}>
          <i className="esp1" />
          <div className="pag" ref={pag}>
            {aba === 0 && <Semanal dias={dias} alvo={alvo} pag={pag} onDia={(d, icones) => { if (d.t && !icones) return onTema(d.t); som('bolha', 0.6); setBalao(d); }} onLimpa={() => setBalao(null)} />}
            {aba === 1 && <Ranking pag={pag} onTema={onTema} />}
            {aba === 2 && <Temas dias={dias} rows={rows} onTema={onTema} pag={pag} />}
          </div>
        </div>
        {balao && (
          <button key={balao.id} className="bal on" style={vars({ c: balao.c, k: balao.k })} onClick={() => { const d = balao; setBalao(null); if (d.t) onTema(d.t); else if (d.m) onMissao(d.m); }}>
            <span className="cir"><PlanIcon name={balao.ic} size={28} /></span>
            <span><b>{balao.n}</b><small>{diaLongo(balao.d)}. {balao.t ? 'Toque para abrir o tema' : balao.it.join(', ') || balao.s}</small></span>
          </button>
        )}
      </div>
    </Porta>
  );
}

const desce = (p: HTMLElement | null, e: Element | null | undefined, folga: number, suave = true) => {
  if (!p || !e) return;
  p.scrollTo({ top: p.scrollTop + e.getBoundingClientRect().top - p.getBoundingClientRect().top - folga, left: 0, behavior: suave && !calmo() ? 'smooth' : 'auto' });
};
type Ref = React.RefObject<HTMLDivElement>;

// ── Plano semanal ─────────────────────────────────────────────

const CORP: [string, string, string][] = [['ENARE', '#2f7fc4', '#5fa9e0'], ['PSU-MG', '#d14b88', '#ef7fb0'], ['Revalida', '#47935a', '#7fbb70'], ['ENAMED', '#7a57b8', '#9d7ed8'], ['Santa Casa', '#d9683a', '#f39a63'], ['IPSEMG', '#1f938c', '#4bbcab']];
const corProva = (n: string) => CORP.find(([k]) => n.startsWith(k)) ?? ['', '#2e4a7f', '#5b6fb0'];

function Semanal({ dias, alvo, pag, onDia, onLimpa }: { dias: Dia[]; alvo?: Alvo; pag: Ref; onDia: (d: Dia, icones: boolean) => void; onLimpa: () => void }) {
  const [icones, setIcones] = useState<0 | 1>(0);
  const hoje = semanaDe(today());
  const porCel = useMemo(() => {
    const m = new Map<string, Dia[]>();
    for (const d of dias) { const k = `${semanaDe(d.d)}|${colunaDe(d.d)}`; m.set(k, [...(m.get(k) ?? []), d]); }
    return m;
  }, [dias]);
  useEffect(() => {
    const p = pag.current;
    if (!p) return;
    const e = alvo?.dia ? p.querySelector(`[data-s="${semanaDe(alvo.dia)}"]`) : alvo?.fase != null ? p.querySelector(`[data-fa="${alvo.fase}"]`) : null;
    if (!e) return;
    const id = setTimeout(() => desce(p, e, alvo?.dia ? 120 : 46), 450);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const troca = (v: 0 | 1) => {
    if (v === icones) return;
    som(v ? 'bolhas' : 'folha2', 0.6);
    setIcones(v);
    onLimpa();
    const p = pag.current;
    if (!p) return;
    p.scrollLeft = 0;
    p.querySelectorAll('.ce .cir').forEach((e, z) => { if (z < 40) ini(e, [{ transform: 'scale(.2)' }, {}], { delay: 200 + (z % 6) * 45 + Math.floor(z / 6) * 45, duration: 420 }); });
  };
  return (
    <>
      <div className="fx0">
        <h2 className="tp">Plano de estudo semanal</h2>
        <div className="lt">{FASES.map((f, j) => (
          <button key={f.a} aria-label={`Ir para ${f.n}`} style={{ ...vars({ a: f.c, k: f.k }), flex: Math.max(46, (Date.parse(f.b) - Date.parse(f.a)) / 864e5) }} onClick={() => { som((['folha1', 'folha2', 'folha3'] as const)[j % 3], 0.6, 1.15); desce(pag.current, pag.current?.querySelector(`[data-fa="${j}"]`), 46); }}><PlanIcon name={f.ic} size={23} /></button>
        ))}</div>
        <Troca a="Com os nomes" b="Semana inteira" v={icones} on={troca} />
        <p className="mut" style={{ fontSize: 13 }}><b>Sexta:</b> revisão, 5 questões de cada tema da semana passada e de 4 semanas atrás. <b>Sábado sem prova:</b> 60 questões misturadas. <b>Cadeado:</b> não abrir antes do dia.</p>
      </div>
      <div className={`gr ${icones ? 'mi' : ''}`}>
        <div className="h d" />
        {['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'].map((x) => <div key={x} className="h"><span>{x.slice(0, 3)}<u>{x.slice(3)}</u></span></div>)}
        {FASES.map((f, j) => {
          const semanas: string[] = [];
          for (let s = semanaDe(f.a); s <= f.b; s = addDays(s, 7)) if (s >= f.a || j === 0) semanas.push(s);
          return (
            <React.Fragment key={f.a}>
              <div className="fai" data-fa={j} style={vars({ a: f.c, b: f.c2, k: f.k })}><span>{f.full}</span></div>
              {semanas.map((s) => (
                <React.Fragment key={s}>
                  <div className={`dt0 ${s === hoje ? 'hojes' : ''}`} data-s={s}>{dm(s)}</div>
                  {[0, 1, 2, 3, 4, 5].map((w) => {
                    const l = porCel.get(`${s}|${w}`);
                    if (!l) return <div key={w} className="ce" />;
                    if (l.length === 1 && l[0].a !== 'sim') return <Celula key={w} d={l[0]} onClick={(e) => { ini(e, [{ transform: 'scale(.8)' }, {}], { duration: 320 }); onDia(l[0], !!icones); }} />;
                    return (
                      <div key={w} className="ce varios">{l.map((d) => {
                        const c = corProva(d.n);
                        return d.a === 'sim' ? (
                          <button key={d.id} className="prv" aria-label={d.n} style={vars({ p: c[1], q: c[2] })} onClick={(e) => { ini(e.currentTarget, [{ transform: 'scale(.8)' }, {}], { duration: 320 }); onDia(d, true); }}><Traco n={d.guardada ? 'cadeado' : 'questoes'} s={20} /><span>{d.n}</span></button>
                        ) : <Celula key={d.id} d={d} onClick={() => onDia(d, !!icones)} />;
                      })}</div>
                    );
                  })}
                </React.Fragment>
              ))}
            </React.Fragment>
          );
        })}
      </div>
    </>
  );
}

const Celula = ({ d, onClick }: { d: Dia; onClick: (e: Element) => void }) => (
  <button className={`ce ${d.t || d.w ? '' : 'rev'}`} style={vars({ c: d.c, k: d.k })} aria-label={`${d.n}${d.feito ? ', feito' : ''}`} onClick={(e) => onClick(e.currentTarget)}>
    <span className="cir"><PlanIcon name={d.ic} /></span><span>{d.w ?? d.n}</span>{d.feito && <i className="mini-f">FEITO</i>}
  </button>
);

// ── O que mais cai ────────────────────────────────────────────

type Prova = 'p' | 'i';
const top10 = (x: Prova) => [...THEMES].sort((a, b) => b[x] - a[x] || b.p - a.p).slice(0, 10);
const TOPS = { p: top10('p'), i: top10('i') };
const CORRIDA = [...new Set([...TOPS.p, ...TOPS.i])];

function Ranking({ pag, onTema }: { pag: Ref; onTema: (k: string) => void }) {
  const [por, setPor] = useState<Prova>('p');
  const [largada, setLargada] = useState(!calmo());
  useEffect(() => { const id = setTimeout(() => setLargada(false), 80); return () => clearTimeout(id); }, []);
  const o = TOPS[por];
  const vai = (v: 0 | 1) => {
    setPor(v ? 'i' : 'p');
    [0, 1, 2, 3, 4, 5].forEach((q) => som(q % 2 ? 'carta2' : 'carta1', 0.32, 0.95 + q * 0.06, q * 0.07));
  };
  return (
    <div className="fx0">
      <h2 className="tp">Do que mais cai ao que menos cai</h2>
      <p className="mut" style={{ textAlign: 'center' }}>Questões em 8 provas do PSU-MG e em 8 do INEP (2 ENAMED e 6 Revalida)</p>
      <Troca a="PSU-MG" b="INEP" v={por === 'p' ? 0 : 1} on={vai} />
      <div className="cor">{CORRIDA.map((t) => {
        const i = o.indexOf(t);
        const sp = specOf.get(t.e)!;
        return (
          <button key={t.k} tabIndex={i < 0 ? -1 : 0} onClick={() => onTema(t.k)} style={{ ...vars({ c: sp.c, c2: `${sp.c}77`, k: sp.k }), transform: `translateY(${(i < 0 ? 11 : i) * 53}px)`, opacity: i < 0 ? 0 : 1, visibility: i < 0 ? 'hidden' : undefined }}>
            <span className="bb" style={{ width: largada ? '14%' : `${Math.max(18, (t[por] / o[0][por]) * 100)}%`, transitionDelay: `${Math.max(0, i) * 55}ms` }} />
            <span className="cir"><PlanIcon name={t.ic} size={26} /></span><span className="no">{t.n}</span><em>{t[por]}</em>
          </button>
        );
      })}</div>
      <div className="chs" style={{ marginTop: 20 }}>{MA.map((a) => (
        <button key={a.id} style={vars({ a: a.c, k: a.k })} onClick={() => { som('folha1', 0.6, 1.15); desce(pag.current, pag.current?.querySelector(`[data-s1="${a.id}"]`), 34); }}><PlanIcon name={a.ic} size={24} />{a.n}</button>
      ))}</div>
      <div className="cols">{MA.map((a) => (
        <section key={a.id} data-s1={a.id} style={vars({ a: a.c, b: a.b, k: a.k })}>
          <div className="pil">{a.nn}</div>
          <div className="rkh"><em>PSU</em><em>INEP</em></div>
          {RANKING.filter((t) => t.a === a.id).map((t, i) => (
            <button key={t.k} className="rk" style={vars({ k: specOf.get(t.e)!.k })} onClick={() => onTema(t.k)}>
              <span className="n">{i + 1}º</span><span style={{ color: 'var(--k)' }}><PlanIcon name={t.ic} /></span><span className="g">{t.n}</span><em>{t.p}</em><em>{t.i}</em>
            </button>
          ))}
        </section>
      ))}</div>
    </div>
  );
}

// ── Temas por área ────────────────────────────────────────────

let ultimaArea: Area = 'go';

function Temas({ dias, rows, onTema, pag }: { dias: Dia[]; rows: Map<string, ThemeRow>; onTema: (k: string) => void; pag: Ref }) {
  const [area, setArea] = useState<Area>(ultimaArea);
  const a = MA.find((x) => x.id === area)!;
  const dia = useMemo(() => new Map(dias.filter((d) => d.t).map((d) => [d.t!, d.d])), [dias]);
  const abas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = abas.current?.querySelector<HTMLElement>('.on');
    if (on && abas.current) abas.current.scrollLeft = on.offsetLeft - 60;
  }, [area]);
  return (
    <div className="fx0">
      <div className="chs" ref={abas}>{MA.map((x, i) => (
        <button key={x.id} className={x.id === area ? 'on' : ''} aria-pressed={x.id === area} style={vars({ a: x.c, k: x.k })} onClick={() => { som((['folha1', 'folha2', 'folha3'] as const)[i % 3], 0.7); ultimaArea = x.id; setArea(x.id); pag.current?.scrollTo(0, 0); }}>
          <PlanIcon name={x.ic} size={24} />{x.n} {THEMES.filter((t) => t.a === x.id).length}
        </button>
      ))}</div>
      <div key={area} className="ban" style={vars({ a: a.c, b: a.b, k: a.k })}>
        {area !== 'pediatria' && <h2 style={area === 'go' ? { left: 0, right: 0, textAlign: 'center' } : undefined}>{a.nn}</h2>}
        <Faixa area={area} />
      </div>
      {ESPS.filter((e) => e.a === area).map((e) => {
        const l = RANKING.filter((t) => t.e === e.n);
        if (!l.length) return null;
        return (
          <React.Fragment key={e.n}>
            <div className="ep" style={vars({ k: e.k, c: e.c })}><span className="cir"><PlanIcon name={e.ic} size={24} /></span><span>{e.n}</span><em>PSU</em><em>INEP</em><em>Dia</em></div>
            {l.map((t, i) => <LinhaTema key={t.k} t={t} pos={i + 1} dia={dia.get(t.k)} row={rows.get(t.k)} onTema={onTema} />)}
          </React.Fragment>
        );
      })}
      <p className="mut" style={{ marginTop: 16, fontSize: 13 }}>Estrela rosa: prioritário na Medway. Toque no tema para abrir a ficha.</p>
    </div>
  );
}

function LinhaTema({ t, pos, dia, row, onTema }: { t: PlanTheme; pos: number; dia?: string; row?: ThemeRow; onTema: (k: string) => void }) {
  const { marca, cupom } = useMarcar(t);
  const on = new Set(checkedOf(t, row?.topic));
  const sp = specOf.get(t.e)!;
  return (
    <>
      <div className="tm" style={vars({ c: sp.c, k: sp.k })}>
        <button onClick={() => onTema(t.k)}>
          <span className="o">{pos}º</span><span style={{ color: 'var(--k)' }}><PlanIcon name={t.ic} size={25} /></span>
          <span className="g">{t.n}{t.m ? <svg viewBox="0 0 20 20" fill="#f08fbf" role="img" aria-label="Prioritário na Medway"><path d="m10 1 2.700 5.800 6.300.8-4.600 4.300 1.200 6.300L10 15.100l-5.600 3.100 1.200-6.300L1 7.600l6.300-.8z" /></svg> : null}</span>
          <em>{t.p}</em><em>{t.i}</em><em>{dia ? dm(dia) : ''}</em>
        </button>
        <div className="ci">{t.it.map((x) => <button key={x} role="checkbox" aria-checked={on.has(x)} className={on.has(x) ? 'ok' : ''} onClick={() => marca(x)}><i>✓</i>{x}</button>)}</div>
      </div>
      {cupom}
    </>
  );
}
