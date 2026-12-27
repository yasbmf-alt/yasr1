// Aba R1: o Plano 2027 como jornada. Carta do dia, próximo chefão (prova), mapa do
// ano, álbum de figurinhas dos 140 temas, territórios por área e medalhas.
import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../data/store';
import { ConfirmButton, Modal, useUI } from '../components/ui';
import { Icon } from '../components/Icon';
import type { Area } from '../types';
import { addDays, diffDays, fmtRange, today } from '../logic/dates';
import { missionProgress } from '../logic/progress';
import { play } from '../logic/sound';
import { Checklist, MedwayButton } from './Checklist';
import { PlanIcon } from './PlanIcon';
import { BookPdfs } from '../components/BookPdfs';
import {
  buildPlan, dayChip, DAYS, newTopic, PHASES, planRows, planSummary, planToRemove, PLAN_VERSION, PROVAS, R1_AREAS, SPECIALTIES, specOf, themeByKey, themeDate, TOTAL_INEP, TOTAL_PSU,
  topicOfTheme, type PlanTheme, type ThemeRow,
} from './plano';

const pc = (n: number) => `${Math.round(n * 100)}%`;
const share = (n: number, total: number) => `${((n / total) * 100).toFixed(1).replace('.', ',')}%`;

// figurinha rara: os temas que mais caem (os ~20% do topo no PSU)
const RARE_MIN = [...themeByKey.values()].map((t) => t.p).sort((a, b) => b - a)[Math.floor(themeByKey.size * 0.2)] ?? 99;
const isRare = (t: PlanTheme) => t.p >= RARE_MIN && t.p > 0;
// figurinha colada = checklist completo + pelo menos 80% de acerto em 10 questões ou mais
export const MIN_Q = 10;
export const MIN_ACC = 0.8;
export const isGot = (r: ThemeRow) => r.pct === 1 && r.questions >= MIN_Q && r.correct / r.questions >= MIN_ACC;
const needs = (r: ThemeRow) =>
  r.pct < 1 ? `faltam ${r.t.it.length - r.done} itens do checklist`
    : r.questions < MIN_Q ? `faça ${MIN_Q - r.questions} questões${r.questions ? ' a mais' : ''} para colar`
      : `acerto em ${pc(r.correct / r.questions)}: chegue a 80% para colar`;
// pontos: 10 por item marcado; tema raro vale o dobro
const ptsOf = (r: ThemeRow) => r.done * (isRare(r.t) ? 20 : 10);
const MAX_PTS = [...themeByKey.values()].reduce((a, t) => a + t.it.length * (isRare(t) ? 20 : 10), 0);
const LEVELS: [number, string][] = [
  [0, 'Interna curiosa'], [0.04, 'Interna afiada'], [0.12, 'Doutora de plantão'], [0.25, 'Caçadora de questões'],
  [0.42, 'Residente em formação'], [0.6, 'Quase R1'], [0.8, 'Lenda da prova'], [0.97, 'R1 Otorrino'],
];
const levelOf = (pts: number) => {
  const f = pts / MAX_PTS;
  let i = 0;
  while (i + 1 < LEVELS.length && f >= LEVELS[i + 1][0]) i++;
  const next = LEVELS[i + 1];
  return { n: i + 1, name: LEVELS[i][1], from: Math.round(LEVELS[i][0] * MAX_PTS), to: next ? Math.round(next[0] * MAX_PTS) : MAX_PTS, next: next?.[1] };
};
const PHASE_ART = ['🏖️', '🌸', '🩺', '🌴', '🔁', '🧸', '🏆'];
const PHASE_SHORT = ['Férias', 'Internato GO', 'Clínica + Pedi', 'Férias de julho', 'Revisão geral', 'Pediatria', 'Reta final'];
const short = (k: string) => `${Number(k.slice(8))}/${Number(k.slice(5, 7))}`;

export default function R1Page() {
  const { data } = useStore();
  const rows = useMemo(() => planRows(data), [data]);
  const byKey = useMemo(() => new Map(rows.map((r) => [r.t.k, r])), [rows]);
  const sum = planSummary(rows);
  const pts = rows.reduce((a, r) => a + ptsOf(r), 0);
  const lv = levelOf(pts);
  const t = today();
  const boss = PROVAS.find(([d]) => d >= t);
  const [sheet, setSheet] = useState<string | null>(null);
  const [caderno, setCaderno] = useState<string | null>(null);

  return (
    <div className="page page-r1 r1x">
      <header className="r1x-hero">
        <p className="r1x-ey">Projeto Yas R1 · 2027</p>
        <h1>Rumo à R1<br />de Otorrino</h1>
        <p className="r1x-sub">{boss ? `${diffDays(boss[0], t)} dias até o próximo chefão ✨` : 'a jornada do ano ✨'}</p>
        <svg className="r1x-mtn" viewBox="0 0 170 120" aria-hidden="true">
          <path d="M0 120 L55 40 L80 70 L115 15 L170 120Z" fill="#f8c9f1" opacity=".35" />
          <path d="M20 120 L70 60 L95 88 L125 45 L170 120Z" fill="#cfe4ff" opacity=".45" />
          <path d="M115 15 l0-14 l14 6 l-14 6" fill="#d9ee76" />
          <path d="M28 118 C60 100 70 95 85 88 S110 60 115 22" stroke="#fff" strokeWidth="3" strokeDasharray="4 6" fill="none" />
          <circle cx={28 + 87 * Math.min(1, pts / MAX_PTS)} cy={118 - 96 * Math.min(1, pts / MAX_PTS)} r="6" fill="#f38cb8" stroke="#fff" strokeWidth="2" />
        </svg>
        <div className="r1x-lvl">
          <motion.div className="r1x-badge" key={lv.n} initial={{ scale: 0.4, rotate: -30 }} animate={{ scale: 1, rotate: -6 }}>{lv.n}</motion.div>
          <div className="r1x-xp">
            <b>{lv.name}</b>
            <div className="r1x-bar"><i style={{ width: `${Math.min(100, ((pts - lv.from) / Math.max(1, lv.to - lv.from)) * 100)}%` }} /></div>
            <small>{pts} pontos{lv.next ? ` · faltam ${lv.to - pts} para ${lv.next}` : ' · nível máximo!'}</small>
          </div>
        </div>
        <div className="r1x-stats">
          <div><b>{rows.filter(isGot).length}</b>figurinhas</div>
          <div><b>{pc(sum.psuPct)}</b>do PSU</div>
          <div><b>{sum.accuracy == null ? '—' : pc(sum.accuracy)}</b>acertos</div>
        </div>
      </header>

      <TodayCard byKey={byKey} onOpen={setSheet} onCaderno={setCaderno} />
      {boss && <Boss date={boss[0]} name={boss[1]} />}
      <YearMap />
      <Album rows={rows} onOpen={setSheet} />
      <Territories rows={rows} />
      <Medals rows={rows} />
      <details className="r1x-more">
        <summary>🔥 Ranking completo do que mais cai</summary>
        <Ranking rows={rows} />
      </details>
      <PlanSettings />

      <ThemeSheet k={sheet} row={sheet ? byKey.get(sheet) : undefined} onClose={() => setSheet(null)} onCaderno={(k) => { setSheet(null); setCaderno(k); }} />
      <Caderno k={caderno} onClose={() => setCaderno(null)} />
    </div>
  );
}

/** o tema (da biblioteca) ligado a um tema do plano; cria se ainda não existe */
function useEnsureTopic() {
  const { snapshot, saveTopic } = useStore();
  return (k: string) => {
    const th = themeByKey.get(k)!;
    const cur = topicOfTheme(snapshot().topics, k);
    if (cur) return cur;
    const tp = newTopic(th);
    saveTopic(tp);
    return tp;
  };
}

function Caderno({ k, onClose }: { k: string | null; onClose: () => void }) {
  const { data } = useStore();
  const ensure = useEnsureTopic();
  const [id, setId] = useState<string | null>(null);
  React.useEffect(() => { setId(k ? ensure(k).id : null); }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  const topic = id ? data.topics.find((x) => x.id === id) : undefined;
  return (
    <Modal open={!!k} onClose={onClose} title={k ? `📒 ${themeByKey.get(k)!.n}` : ''}>
      {topic && <BookPdfs topic={topic} />}
    </Modal>
  );
}

// ── Carta do dia ──────────────────────────────────────────────

function TodayCard({ byKey, onOpen, onCaderno }: { byKey: Map<string, ThemeRow>; onOpen: (k: string) => void; onCaderno: (k: string) => void }) {
  const { data } = useStore();
  const ui = useUI();
  const t = today();
  const day = DAYS.find((d) => d.d === t);
  // hoje sem tema novo (revisão, folga, fim de semana): mostra o próximo
  const next = DAYS.find((d) => d.d >= t && d.t);
  const k = day?.t ?? next?.t;
  if (!k) return null;
  const th = themeByKey.get(k)!;
  const sp = specOf.get(th.e)!;
  const r = byKey.get(k);
  const isToday = day?.t === k;
  const mission = data.missions.find((m) => m.id === `r1m-${isToday ? t : next!.d}`);
  const label = isToday ? `CARTA DO DIA · ${dayChip(t).toUpperCase()}` : `PRÓXIMA CARTA · ${dayChip(next!.d).toUpperCase()}`;
  return (
    <section className="r1x-today" style={{ ['--c' as string]: sp.c, ['--k' as string]: sp.k }}>
      <span className="r1x-tag">{label}</span>
      {!isToday && day && (day.n || day.e) && <p className="r1x-hoje">Hoje: {day.n ?? `revisar ${day.e!.join(', ')}`} 💛</p>}
      <button className="r1x-th" onClick={() => onOpen(k)}>
        <span className="r1x-tic"><PlanIcon name={th.ic} size={34} /></span>
        <span>
          <b>{th.n}</b>
          <span className="r1x-chips"><span>{th.e}</span><span className="hot">cai {th.p} no PSU</span>{isRare(th) && <span className="rare">★ rara</span>}</span>
        </span>
      </button>
      <Checklist theme={th} />
      <div className="r1x-go">
        {mission ? <button className="btn btn-primary" onClick={() => ui.openMission(mission.id)}>▶ Estudar agora</button> : <button className="btn btn-primary" onClick={() => onOpen(k)}>Ver o tema</button>}
        <MedwayButton theme={th} />
        <button className="btn btn-secondary" onClick={() => onCaderno(k)}>📒 Caderno{(r?.topic?.pdfs?.length ?? 0) > 0 ? ` · ${r!.topic!.pdfs!.length}` : ''}</button>
      </div>
      <p className="r1x-pts">+{isRare(th) ? 20 : 10} pontos por item · figurinha ao completar!</p>
    </section>
  );
}

function Boss({ date, name }: { date: string; name: string }) {
  const t = today();
  const n = diffDays(date, t);
  const phase = PHASES.find(([a, b]) => a <= date && b >= date)?.[2];
  return (
    <section className="r1x-boss">
      <div className="r1x-cd"><b>{n}</b><small>{n === 1 ? 'dia' : 'dias'}</small></div>
      <div>
        <b>👑 Próximo chefão: {name}</b>
        <p>{n === 0 ? 'é hoje! você consegue 💪' : `simulado em ${short(date)}${phase ? ` · ${phase.toLowerCase()}` : ''}`}</p>
      </div>
    </section>
  );
}

// ── Mapa do ano ───────────────────────────────────────────────

function YearMap() {
  const t = today();
  const [open, setOpen] = useState(false);
  const cur = Math.max(0, PHASES.findIndex(([a, b]) => a <= t && b >= t));
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = box.current?.querySelector<HTMLElement>('.is-here');
    if (el && box.current) box.current.scrollLeft = el.offsetLeft - 16;
  }, []);
  const [a, b] = PHASES[cur];
  const weeks = Math.max(1, Math.ceil((diffDays(b, a) + 1) / 7));
  const wk = Math.max(1, Math.min(weeks, Math.floor(diffDays(t, a) / 7) + 1));
  return (
    <section className="r1x-sec">
      <h2 className="r1x-h">🗺️ Mapa do ano <small>fase {cur + 1} de {PHASES.length}</small></h2>
      <div className="r1x-isles" ref={box}>
        {PHASES.map(([s, e, n], i) => (
          <div key={s} className={`r1x-isle ${i === cur ? 'is-here' : ''} ${e < t ? 'is-past' : ''}`} title={n}>
            {i === cur && <em>você está aqui</em>}
            <span className="e">{PHASE_ART[i] ?? '⭐'}</span>
            <b>{PHASE_SHORT[i] ?? n}</b>
            <small>{short(s)} – {short(e)}</small>
            {e < t && <span className="ok">✓</span>}
          </div>
        ))}
      </div>
      <div className="r1x-dots">
        {Array.from({ length: weeks }, (_, i) => <i key={i} className={i + 1 < wk ? 'on' : i + 1 === wk ? 'now' : ''} />)}
        <span>semana {wk} de {weeks} · {PHASES[cur][2]}</span>
      </div>
      <button className="btn btn-quiet btn-sm" onClick={() => { play('pop'); setOpen(!open); }}>{open ? 'Esconder as semanas' : 'Ver as semanas do plano'}</button>
      {open && <Weeks />}
    </section>
  );
}

// ── Álbum de figurinhas ───────────────────────────────────────

function Album({ rows, onOpen }: { rows: ThemeRow[]; onOpen: (k: string) => void }) {
  const [spec, setSpec] = useState(() => SPECIALTIES[0].n);
  const sp = SPECIALTIES.find((x) => x.n === spec)!;
  const list = rows.filter((r) => r.t.e === spec).sort((a, b) => b.t.p - a.t.p || a.t.n.localeCompare(b.t.n, 'pt-BR'));
  const got = rows.filter(isGot).length;
  const gotHere = list.filter(isGot).length;
  return (
    <section className="r1x-album" style={{ ['--c' as string]: sp.c, ['--k' as string]: sp.k }}>
      <div className="r1x-alb-h"><h2 className="r1x-h">📖 Álbum da R1</h2><small>{got} de {rows.length} figurinhas</small></div>
      <div className="r1x-pages" role="tablist" aria-label="Páginas do álbum">
        {SPECIALTIES.map((x) => {
          const mine = rows.filter((r) => r.t.e === x.n);
          const full = mine.length > 0 && mine.every(isGot);
          return (
            <button key={x.n} role="tab" aria-selected={x.n === spec} className={x.n === spec ? 'is-on' : ''} style={{ ['--k' as string]: x.k, ['--c' as string]: x.c }} onClick={() => { play('page'); setSpec(x.n); }}>
              {x.n}{full ? ' 🏅' : ''}
            </button>
          );
        })}
      </div>
      <div className="r1x-alb-p"><span className="pg">pág. {spec}</span><small>{gotHere}/{list.length} · ★ cai muito · cola com 80% de acerto</small></div>
      <AnimatePresence mode="wait">
        <motion.div key={spec} className="r1x-grid" initial={{ rotateY: -60, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} exit={{ rotateY: 60, opacity: 0 }} transition={{ duration: 0.25 }}>
          {list.map((r, i) => {
            const full = isGot(r);
            const silver = !full && r.pct === 1; // checklist feito, falta o acerto
            const rare = isRare(r.t);
            return (
              <button key={r.t.k} className={`r1x-stk ${full ? 'is-got' : silver ? 'is-silver' : r.done ? 'is-half' : ''} ${rare ? 'is-rare' : ''}`} onClick={() => { play('pop'); onOpen(r.t.k); }} aria-label={`${r.t.n}${full ? ', colada' : `, ${needs(r)}`}`} title={full ? 'colada!' : needs(r)}>
                <span className="n">{i + 1}</span>
                {rare && <i>★</i>}
                {full || r.done ? <PlanIcon name={r.t.ic} size={30} /> : <b>?</b>}
                <small>{r.t.n}</small>
                {!full && !silver && r.done > 0 && <span className="mini"><i style={{ width: pc(r.pct) }} /></span>}
                {silver && <span className="acc">{r.questions ? pc(r.correct / r.questions) : '0 q'}</span>}
              </button>
            );
          })}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

function ThemeSheet({ k, row, onClose, onCaderno }: { k: string | null; row?: ThemeRow; onClose: () => void; onCaderno: (k: string) => void }) {
  const th = k ? themeByKey.get(k) : undefined;
  const sp = th ? specOf.get(th.e) : undefined;
  return (
    <Modal open={!!th} onClose={onClose} title={th?.n ?? ''}>
      {th && sp && (
        <div className="r1x-sheet" style={{ ['--c' as string]: sp.c, ['--k' as string]: sp.k }}>
          <div className="r1x-sheet-h">
            <span className="r1x-tic"><PlanIcon name={th.ic} size={34} /></span>
            <div className="r1x-chips">
              <span>{th.e}</span>
              <span className="hot">PSU {th.p} · {share(th.p, TOTAL_PSU)}</span>
              <span>INEP {th.i}</span>
              {isRare(th) && <span className="rare">★ rara</span>}
              {th.m ? <span>prioritário Medway</span> : null}
            </div>
          </div>
          {row && <p className={`r1x-need ${isGot(row) ? 'is-ok' : ''}`}>{isGot(row) ? '🎴 Figurinha colada!' : `🎴 ${needs(row)}`}{row.questions > 0 ? ` · ${row.correct}/${row.questions} certas` : ''}</p>}
          <MedwayButton theme={th} />
          <Checklist theme={th} />
          {row && <ThemeLinks r={row} />}
          <button className="btn btn-secondary" onClick={() => onCaderno(th.k)}>📒 Cadernos deste tema{(row?.topic?.pdfs?.length ?? 0) > 0 ? ` · ${row!.topic!.pdfs!.length}` : ''}</button>
        </div>
      )}
    </Modal>
  );
}

// ── Territórios e medalhas ────────────────────────────────────

function Territories({ rows }: { rows: ThemeRow[] }) {
  return (
    <section className="r1x-card">
      <h2 className="r1x-h">🌷 Seus territórios</h2>
      <div className="r1x-areas">
        {R1_AREAS.map((a) => {
          const p = planSummary(rows.filter((r) => r.t.a === a.id));
          return (
            <div key={a.id} className="r1x-ar" style={{ ['--c' as string]: a.c, ['--k' as string]: a.ink, ['--p' as string]: Math.round(p.pct * 100) }}>
              <div className="ring"><span>{pc(p.pct)}</span></div>
              <b>{a.short}</b>
              <small>{p.themesDone}/{p.themes}</small>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Medals({ rows }: { rows: ThemeRow[] }) {
  const s = planSummary(rows);
  const full = rows.filter(isGot);
  const specFull = SPECIALTIES.filter((x) => { const m = rows.filter((r) => r.t.e === x.n); return m.length && m.every(isGot); }).length;
  const area = (a: Area) => planSummary(rows.filter((r) => r.t.a === a)).pct;
  const list: [string, string, boolean][] = [
    ['🌱', 'Primeiro item', s.done > 0],
    ['🎴', 'Primeira figurinha', full.length >= 1],
    ['⭐', 'Primeira rara', full.some((r) => isRare(r.t))],
    ['📒', '10 figurinhas', full.length >= 10],
    ['🏅', 'Página completa', specFull >= 1],
    ['🌟', '10 raras', full.filter((r) => isRare(r.t)).length >= 10],
    ['📚', '50 figurinhas', full.length >= 50],
    ['🤰', 'GO pela metade', area('go') >= 0.5],
    ['🔪', 'Cirurgia pela metade', area('cirurgia') >= 0.5],
    ['🩺', 'Clínica pela metade', area('clinica') >= 0.5],
    ['🧸', 'Pediatria pela metade', area('pediatria') >= 0.5],
    ['🏘️', 'Coletiva pela metade', area('preventiva') >= 0.5],
    ['💯', 'Metade do PSU', s.psuPct >= 0.5],
    ['👑', 'Álbum completo', full.length === rows.length && rows.length > 0],
  ];
  const n = list.filter((x) => x[2]).length;
  return (
    <section className="r1x-card">
      <h2 className="r1x-h">🏅 Medalhas <small>{n} de {list.length}</small></h2>
      <div className="r1x-med">
        {list.sort((a, b) => Number(b[2]) - Number(a[2])).map(([e, l, on]) => <div key={l} className={`r1x-md ${on ? 'is-on' : ''}`}><span>{e}</span>{l}</div>)}
      </div>
    </section>
  );
}

// ── Ranking ───────────────────────────────────────────────────

function Ranking({ rows }: { rows: ThemeRow[] }) {
  const [area, setArea] = useState<Area | 'todas'>('todas');
  const [by, setBy] = useState<'p' | 'i'>('p');
  const [open, setOpen] = useState<string | null>(null);
  const other = by === 'p' ? 'i' : 'p';
  const list = rows.filter((r) => area === 'todas' || r.t.a === area).sort((a, b) => b.t[by] - a.t[by] || b.t[other] - a.t[other] || a.t.n.localeCompare(b.t.n, 'pt-BR'));
  const max = Math.max(1, list[0]?.t[by] ?? 1);
  const total = by === 'p' ? TOTAL_PSU : TOTAL_INEP;
  return (
    <section className="r1-sec">
      <div className="r1-filters">
        <div className="r1-chips">
          <button className={`r1-chip ${area === 'todas' ? 'is-on' : ''}`} onClick={() => setArea('todas')}>Todas</button>
          {R1_AREAS.map((a) => <button key={a.id} className={`r1-chip ${area === a.id ? 'is-on' : ''}`} style={{ ['--c' as string]: a.c, ['--c2' as string]: a.c2, ['--k' as string]: a.ink }} onClick={() => setArea(a.id)}>{a.short}</button>)}
        </div>
        <div className="seg" role="group" aria-label="Ordenar por">
          <button className={by === 'p' ? 'is-on' : ''} onClick={() => setBy('p')}>PSU-MG</button>
          <button className={by === 'i' ? 'is-on' : ''} onClick={() => setBy('i')}>INEP</button>
        </div>
      </div>
      <p className="r1-note">8 provas do PSU-MG e 8 do INEP (2 ENAMED e 6 Revalida). Toque no tema para abrir o checklist.</p>
      <ol className="r1-rank">
        {list.map((r, n) => {
          const sp = specOf.get(r.t.e)!;
          return (
            <li key={r.t.k} style={{ ['--c' as string]: sp.c, ['--k' as string]: sp.k }}>
              <button className="r1-row" aria-expanded={open === r.t.k} onClick={() => setOpen(open === r.t.k ? null : r.t.k)}>
                <span className="r1-pos">{n + 1}º</span>
                <span className="r1-disc"><PlanIcon name={r.t.ic} /></span>
                <span className="r1-main">
                  <strong>{r.t.n}</strong>
                  <span className="r1-bar"><i style={{ width: `${(r.t[by] / max) * 100}%` }} /></span>
                  <small>{r.t.e} · {share(r.t[by], total)} da prova{r.done ? ` · ${r.done}/${r.t.it.length} feitos` : ''}</small>
                </span>
                <span className="r1-num"><b>{r.t[by]}</b><small>{by === 'p' ? 'PSU' : 'INEP'}</small></span>
                <span className="r1-num r1-num2"><b>{r.t[other]}</b><small>{by === 'p' ? 'INEP' : 'PSU'}</small></span>
              </button>
              {open === r.t.k && <div className="r1-open"><Checklist theme={r.t} /><ThemeLinks r={r} /></div>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function ThemeLinks({ r }: { r: ThemeRow }) {
  const { data } = useStore();
  const ui = useUI();
  const mission = r.topic && data.missions.find((m) => m.topicId === r.topic!.id && m.plan === 'r1');
  const date = mission?.scheduledDate ?? themeDate.get(r.t.k);
  return (
    <div className="r1-links">
      {date && <span className="r1-day"><Icon name="agenda" size={14} /> {dayChip(date)}</span>}
      {r.questions > 0 && <span className="r1-day">{pc(r.correct / r.questions)} de acertos em {r.questions}</span>}
      {mission && <button className="btn btn-quiet btn-sm" onClick={() => ui.openMission(mission.id)}>Abrir missão</button>}
      {r.topic && <button className="btn btn-quiet btn-sm" onClick={() => ui.openTopic(r.topic!.id)}>Ficha do tema</button>}
    </div>
  );
}

// ── Plano semanal ─────────────────────────────────────────────

function Weeks() {
  const { data } = useStore();
  const ui = useUI();
  const [all, setAll] = useState(false);
  const t = today();
  const weeks = useMemo(() => {
    const m = new Map<string, typeof data.missions>();
    const plan = data.missions.filter((x) => x.plan === 'r1' && x.scheduledDate);
    // tema que ela já tinha posto na semana por conta própria: aparece no dia previsto
    const dates = new Set(plan.map((x) => x.scheduledDate));
    if (plan.length)
      for (const [k, d] of themeDate) {
        const tp = dates.has(d) ? undefined : topicOfTheme(data.topics, k);
        const own = tp && data.missions.find((x) => x.topicId === tp.id && data.chapters.some((c) => c.id === x.chapterId && c.startDate <= d && c.endDate >= d));
        if (own) plan.push({ ...own, scheduledDate: d });
      }
    for (const x of plan) {
      if (!x.scheduledDate) continue;
      const off = (new Date(`${x.scheduledDate}T12:00:00`).getDay() + 6) % 7;
      const mon = addDays(x.scheduledDate, -off);
      m.set(mon, [...(m.get(mon) ?? []), x]);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([mon, ms]) => ({ mon, ms: ms.sort((a, b) => a.scheduledDate!.localeCompare(b.scheduledDate!)) }));
  }, [data.missions, data.topics, data.chapters]);
  const upcoming = weeks.filter((w) => addDays(w.mon, 6) >= t);
  const shown = all ? weeks : upcoming.slice(0, 6);
  let last = '';
  if (!weeks.length) return <p className="r1-note">O plano não está na trilha. Dá para montar de novo ali embaixo.</p>;
  return (
    <section className="r1-sec">
      {shown.map((w) => {
        const phase = PHASES.find(([a, b]) => a <= w.mon && b >= w.mon)?.[2] ?? '';
        const head = phase !== last;
        last = phase;
        return (
          <React.Fragment key={w.mon}>
            {head && <h2 className="r1-phase">{phase}</h2>}
            <div className={`r1-week ${w.mon <= t && addDays(w.mon, 6) >= t ? 'is-now' : ''}`}>
              <strong>{fmtRange(w.mon, addDays(w.mon, 6))}</strong>
              <ul>
                {w.ms.map((m) => {
                  const p = missionProgress(m);
                  return (
                    <li key={m.id}>
                      <button className={p.complete ? 'is-done' : ''} onClick={() => ui.openMission(m.id)}>
                        <span className="r1-wd">{dayChip(m.scheduledDate!)}</span>
                        <span className="r1-wl">{m.kind === 'simulado' ? '📝 ' : m.kind === 'revisao' ? '🔁 ' : ''}{m.label}</span>
                        {p.complete ? <Icon name="check" size={16} /> : p.started ? <small>{p.done}/{p.total}</small> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </React.Fragment>
        );
      })}
      <button className="btn btn-secondary r1-more" onClick={() => setAll(!all)}>{all ? 'Mostrar só as próximas' : `Ver as ${weeks.length} semanas`}</button>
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

/** a carta do dia, com a ficha e os cadernos, para usar na página Hoje */
export function HojeCard() {
  const { data } = useStore();
  const rows = useMemo(() => planRows(data), [data]);
  const byKey = useMemo(() => new Map(rows.map((r) => [r.t.k, r])), [rows]);
  const [sheet, setSheet] = useState<string | null>(null);
  const [caderno, setCaderno] = useState<string | null>(null);
  return (
    <>
      <TodayCard byKey={byKey} onOpen={setSheet} onCaderno={setCaderno} />
      <ThemeSheet k={sheet} row={sheet ? byKey.get(sheet) : undefined} onClose={() => setSheet(null)} onCaderno={(k) => { setSheet(null); setCaderno(k); }} />
      <Caderno k={caderno} onClose={() => setCaderno(null)} />
    </>
  );
}
