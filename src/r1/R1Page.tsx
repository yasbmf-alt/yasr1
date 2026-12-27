// Aba R1: o Plano 2027 vivo. Ranking do que mais cai, checklist por área e o
// plano semanal, com as porcentagens calculadas do que já foi feito.
import React, { useMemo, useState } from 'react';
import { useStore } from '../data/store';
import { ConfirmButton, ProgressRing, useUI } from '../components/ui';
import { Icon } from '../components/Icon';
import type { Area } from '../types';
import { addDays, fmtRange, today } from '../logic/dates';
import { missionProgress } from '../logic/progress';
import { play } from '../logic/sound';
import { Checklist } from './Checklist';
import { PlanIcon } from './PlanIcon';
import {
  buildPlan, dayChip, PHASES, planRows, planSummary, planToRemove, PLAN_VERSION, R1_AREAS, SPECIALTIES, specOf, themeDate, TOTAL_INEP, TOTAL_PSU,
  topicOfTheme, type ThemeRow,
} from './plano';

type Tab = 'ranking' | 'temas' | 'semanas';
const KEY = 'yasr1-r1-tab';
const readTab = (): Tab => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'temas' || v === 'semanas' ? v : 'ranking';
  } catch {
    return 'ranking';
  }
};
const pc = (n: number) => `${Math.round(n * 100)}%`;
const share = (n: number, total: number) => `${((n / total) * 100).toFixed(1).replace('.', ',')}%`;
const areaInfo = (a: Area) => R1_AREAS.find((x) => x.id === a) ?? R1_AREAS[0];

export default function R1Page() {
  const { data } = useStore();
  const [tab, setTab] = useState<Tab>(readTab);
  const [area, setArea] = useState<Area>('go');
  const rows = useMemo(() => planRows(data), [data]);
  const sum = planSummary(rows);
  const pick = (t: Tab) => {
    play('pop');
    setTab(t);
    try { localStorage.setItem(KEY, t); } catch { /* sem armazenamento */ }
  };

  return (
    <div className="page page-r1">
      <header className="r1-hero">
        <div className="r1-hero-txt">
          <p className="eyebrow">Plano 2027</p>
          <h1 className="h1">Projeto Yas R1</h1>
          <p>Rumo à R1 de Otorrino</p>
        </div>
        <ProgressRing pct={sum.psuPct} size={104} stroke={10} color="#8E6BB8" track="rgba(255,255,255,.85)">
          <span className="r1-ring"><b>{pc(sum.psuPct)}</b><small>do PSU</small></span>
        </ProgressRing>
      </header>

      <div className="r1-stats">
        <Stat v={pc(sum.pct)} l="do checklist" s={`${sum.done} de ${sum.items} itens`} />
        <Stat v={`${sum.themesDone}`} l="temas completos" s={`de ${sum.themes}`} />
        <Stat v={sum.accuracy == null ? '—' : pc(sum.accuracy)} l="de acertos" s={sum.questions ? `em ${sum.questions} questões` : 'nenhuma questão ainda'} />
      </div>
      <p className="r1-note">“do PSU” é quanto da prova os itens marcados já cobrem, pelo peso de cada tema.</p>

      <div className="seg seg-tabs r1-tabs" role="tablist" aria-label="Partes do plano">
        {([['ranking', 'Ranking'], ['temas', 'Temas'], ['semanas', 'Semanas']] as const).map(([id, l]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'is-on' : ''} onClick={() => pick(id)}>{l}</button>
        ))}
      </div>

      {tab === 'ranking' && <Ranking rows={rows} />}
      {tab === 'temas' && <Themes rows={rows} area={area} setArea={setArea} />}
      {tab === 'semanas' && <Weeks />}
      <PlanSettings />
    </div>
  );
}

function Stat({ v, l, s }: { v: string; l: string; s: string }) {
  return <div className="r1-stat"><b>{v}</b><span>{l}</span><small>{s}</small></div>;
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

// ── Temas por área ────────────────────────────────────────────

function Themes({ rows, area, setArea }: { rows: ThemeRow[]; area: Area; setArea: (a: Area) => void }) {
  const info = areaInfo(area);
  const mine = rows.filter((r) => r.t.a === area);
  const s = planSummary(mine);
  return (
    <section className="r1-sec">
      <div className="r1-areas">
        {R1_AREAS.map((a) => {
          const p = planSummary(rows.filter((r) => r.t.a === a.id));
          return (
            <button key={a.id} className={`r1-area ${area === a.id ? 'is-on' : ''}`} aria-pressed={area === a.id} style={{ ['--c' as string]: a.c, ['--c2' as string]: a.c2, ['--k' as string]: a.ink }} onClick={() => { play('pop'); setArea(a.id); }}>
              <strong>{a.label}</strong>
              <span>{pc(p.pct)}</span>
              <span className="r1-bar"><i style={{ width: pc(p.pct) }} /></span>
            </button>
          );
        })}
      </div>
      <header className="r1-band" style={{ ['--c' as string]: info.c, ['--c2' as string]: info.c2, ['--k' as string]: info.ink }}>
        <h2>{info.label}</h2>
        <p>{s.done} de {s.items} itens · {s.themesDone} de {s.themes} temas completos</p>
      </header>
      {SPECIALTIES.filter((x) => x.a === area).map((sp) => {
        const list = mine.filter((r) => r.t.e === sp.n);
        const p = planSummary(list);
        return (
          <section key={sp.n} className="r1-spec" style={{ ['--c' as string]: sp.c, ['--k' as string]: sp.k }}>
            <header>
              <span className="r1-disc"><PlanIcon name={sp.ic} /></span>
              <h3>{sp.n}</h3>
              <span className="r1-pct">{pc(p.pct)}</span>
            </header>
            {list.map((r, n) => (
              <article key={r.t.k} className={`r1-theme ${r.pct === 1 ? 'is-full' : ''}`}>
                <div className="r1-theme-h">
                  <span className="r1-pos">{n + 1}º</span>
                  <PlanIcon name={r.t.ic} />
                  <strong>{r.t.n}{r.t.m ? <i title="Prioritário na Medway"> ★</i> : null}</strong>
                  <span className="r1-tag">PSU <b>{r.t.p}</b></span>
                  <span className="r1-tag">INEP <b>{r.t.i}</b></span>
                  <span className="r1-pct">{pc(r.pct)}</span>
                </div>
                <Checklist theme={r.t} />
                <ThemeLinks r={r} />
              </article>
            ))}
          </section>
        );
      })}
      <p className="r1-note">★ prioritário na Medway</p>
    </section>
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
