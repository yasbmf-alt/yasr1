// O planner da Minha Trilha: o cartão "Agora", o relógio das horas, o ticket das
// questões, o atalho do simulado e o caderno (Dia, Semana e Mês), que é o mesmo
// caderno da aba Agenda.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useDragControls } from 'framer-motion';
import { useStore } from '../data/store';
import { useUI, Modal } from '../components/ui';
import { Icon } from '../components/Icon';
import { EventEditor, type EventDraft } from '../components/EventEditor';
import { DEFAULT_GOAL, dayStudyMinutes, fmtHM } from '../components/HoursJar';
import { PlanIcon } from '../r1/PlanIcon';
import { Caderno } from '../r1/R1Page';
import { isRare } from '../r1/R1Page';
import { checkedOf, topicOfTheme } from '../r1/plano';
import { duration, eventLook, eventTitle, occurrences, toMin } from '../logic/agenda';
import { addDays, diffDays, fmtRange, fromKey, MESES_LONGOS, today, toKey, uid, weekStart } from '../logic/dates';
import { missionProgress } from '../logic/progress';
import { play } from '../logic/sound';
import { burst } from '../logic/fx';
import type { DayMark, Mission, Session } from '../types';
import { COVERS, TAB_SETS, coverOf, inkOn, tabsOf } from './colors';
import { cardLook, dayInfo, moveMission, nextFreeDay, stepLabel, weekDays, weekdayOf, type DayInfo } from './day';

const DOW_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// ── Ações comuns ──────────────────────────────────────────────

function useDayMark() {
  const { snapshot, saveSettings } = useStore();
  return (date: string, p: Partial<DayMark>) => {
    const all = { ...(snapshot().settings.dayMarks ?? {}) };
    const next = { ...(all[date] ?? {}), ...p };
    (Object.keys(next) as (keyof DayMark)[]).forEach((k) => { if (next[k] === undefined || next[k] === false || next[k] === '') delete next[k]; });
    if (Object.keys(next).length) all[date] = next;
    else delete all[date];
    saveSettings({ dayMarks: all });
  };
}

function useMove() {
  const { snapshot, saveMission } = useStore();
  const ui = useUI();
  return (m: Mission, to: string) => {
    if (m.scheduledDate === to) return;
    saveMission(moveMission(snapshot(), m, to));
    play('drop');
    ui.toast(`${m.label} foi para ${weekdayOf(to).toLowerCase()}, ${fromKey(to).getDate()} 💌`);
  };
}

/** a missão "de agora": o tema de hoje que ainda não acabou; senão o próximo */
function useNow() {
  const { data } = useStore();
  const t = today();
  return useMemo(() => {
    const open = (m: Mission) => !missionProgress(m).complete;
    const todays = data.missions.filter((m) => m.scheduledDate === t && open(m));
    const pick = todays.find((m) => m.kind === 'medway') ?? todays[0];
    if (pick) return { m: pick, when: 'hoje' as const };
    const next = data.missions
      .filter((m) => m.scheduledDate && m.scheduledDate > t && open(m) && m.kind !== 'simulado')
      .sort((a, b) => a.scheduledDate!.localeCompare(b.scheduledDate!) || a.order - b.order)[0];
    return next ? { m: next, when: 'depois' as const } : null;
  }, [data.missions, t]);
}

// ── Página ────────────────────────────────────────────────────

export function Planner({ onOpen }: { onOpen: (missionId: string) => void }) {
  return (
    <div className="pl">
      <div className="pl-bento">
        <NowCard onOpen={onOpen} />
        <HoursClock />
        <QuestionTicket />
      </div>
      <SimPill />
      <Notebook onOpen={onOpen} />
    </div>
  );
}

// ── Agora ─────────────────────────────────────────────────────

function NowCard({ onOpen }: { onOpen: (id: string) => void }) {
  const { data, snapshot } = useStore();
  const now = useNow();
  const move = useMove();
  const [caderno, setCaderno] = useState<string | null>(null);
  if (!now) {
    return (
      <section className="pl-now is-empty">
        <small>AGORA</small>
        <b>Nada marcado por aqui 🌷</b>
        <span className="s">Os temas do plano aparecem aqui no dia deles.</span>
      </section>
    );
  }
  const { m, when } = now;
  const look = cardLook(m, data.topics);
  const topic = m.topicId ? data.topics.find((x) => x.id === m.topicId) : undefined;
  const th = look.theme;
  const checked = th ? checkedOf(th, topic).length : m.activities.filter((a) => a.done).length;
  const total = th ? th.it.length : m.activities.length;
  const url = topic?.aulaUrl || th?.md;
  const d = m.scheduledDate!;
  const label = when === 'hoje' ? `AGORA · ${weekdayOf(d).toUpperCase()} ${fromKey(d).getDate()}` : `PRÓXIMO · ${weekdayOf(d).toUpperCase()} ${fromKey(d).getDate()}`;
  const pdfs = topic?.pdfs?.length ?? 0;
  return (
    <section className="pl-now" style={{ ['--c' as string]: look.c, ['--k' as string]: look.k }}>
      <small>{label}</small>
      <button className="pl-now-row" onClick={() => onOpen(m.id)}>
        <span className="pl-blob">{look.icon ? <PlanIcon name={look.icon} size={34} /> : <span className="emo">{look.emoji}</span>}</span>
        <span className="pl-now-txt">
          <b>{look.title}</b>
          <span className="s">{look.chip} · {m.activities.map((a) => stepLabel(a.type, a.label).replace(/^\S+ /, '')).join(' + ')}</span>
        </span>
      </button>
      {total > 0 && (
        <div className="pl-dots" aria-label={`${checked} de ${total}`}>
          {Array.from({ length: Math.min(total, 12) }, (_, i) => <i key={i} className={i < Math.round((checked / total) * Math.min(total, 12)) ? 'on' : ''} />)}
        </div>
      )}
      <div className="pl-acts">
        {url ? (
          <a className="pl-med" href={url} target="_blank" rel="noopener noreferrer" onClick={() => play('pop')}>▶ Aula Medway</a>
        ) : (
          <button className="pl-med" onClick={() => onOpen(m.id)}>Abrir o tema</button>
        )}
        {th && (
          <button className="pl-cad" onClick={() => setCaderno(th.k)} aria-label="Cadernos do tema">
            📒{pdfs > 0 && <em>{pdfs}</em>}
          </button>
        )}
      </div>
      {when === 'hoje' && m.kind === 'medway' && (
        <button className="pl-nodeu" onClick={() => move(m, nextFreeDay(snapshot(), today()))}>não deu hoje → passar para o próximo dia livre</button>
      )}
      <Caderno k={caderno} onClose={() => setCaderno(null)} />
    </section>
  );
}

// ── Relógio das horas ─────────────────────────────────────────

function quickSession(p: Partial<Session>): Session {
  return {
    id: uid(), date: today(), topicId: '', missionId: null, activityId: null, type: 'outro', minutes: null,
    questions: null, correct: null, errorTopics: [], notes: '', createdAt: new Date().toISOString(), ...p,
  };
}

function HoursClock() {
  const { data, saveSession } = useStore();
  const ui = useUI();
  const now = useNow();
  const goal = data.settings.dailyGoalMinutes ?? DEFAULT_GOAL;
  const min = dayStudyMinutes(data.sessions, data.simulados, today());
  const p = Math.min(1, min / goal);
  const R = 46;
  const C = 2 * Math.PI * R;
  const add = (n: number, el: HTMLElement) => {
    const topicId = now?.when === 'hoje' ? now.m.topicId : '';
    saveSession(quickSession({ minutes: n, topicId, notes: 'registrado no relógio do planner' }));
    play('pop');
    burst(el, 'brilho', 8);
    ui.toast(`+${fmtHM(n)} de estudo ⏱️`);
  };
  return (
    <section className="pl-clock" aria-label="Horas de estudo hoje">
      <svg viewBox="0 0 110 110" className="pl-ring" aria-hidden="true">
        <circle cx="55" cy="55" r={R} fill="none" stroke="var(--azul-claro)" strokeWidth="12" />
        <motion.circle
          cx="55" cy="55" r={R} fill="none" stroke="var(--azul)" strokeWidth="12" strokeLinecap="round"
          strokeDasharray={`${C} ${C}`} transform="rotate(-90 55 55)"
          initial={false} animate={{ strokeDashoffset: C * (1 - p) }} transition={{ duration: 0.8, ease: 'easeOut' }}
        />
        {p > 0 && <circle cx={55 + R * Math.sin(2 * Math.PI * p)} cy={55 - R * Math.cos(2 * Math.PI * p)} r="9" fill="var(--lima)" stroke="#fff" strokeWidth="3" />}
      </svg>
      <div className="pl-clock-in"><b>{min ? fmtHM(min) : '0h'}</b><span>de {fmtHM(goal)}</span></div>
      <div className="pl-pills">
        <button onClick={(e) => add(30, e.currentTarget)}>+30</button>
        <button className="b" onClick={(e) => add(60, e.currentTarget)}>+1h</button>
      </div>
    </section>
  );
}

// ── Ticket das questões ───────────────────────────────────────

function QuestionTicket() {
  const { data, saveSession } = useStore();
  const ui = useUI();
  const now = useNow();
  const [ask, setAsk] = useState<number | null>(null);
  const [right, setRight] = useState('');
  const t = today();
  const todays = data.sessions.filter((s) => s.date === t && s.questions && s.type !== 'flashcards');
  const q = todays.reduce((a, s) => a + (s.questions ?? 0), 0);
  const c = todays.reduce((a, s) => a + (s.correct ?? 0), 0);
  const target = useMemo(() => {
    const m = now?.when === 'hoje' ? now.m : null;
    return m?.activities.find((a) => a.type === 'questoes')?.plannedQuestions ?? 60;
  }, [now]);
  const save = () => {
    if (ask == null) return;
    const n = Math.max(0, Math.min(ask, Number(right) || 0));
    const topicId = now?.when === 'hoje' ? now.m.topicId : '';
    saveSession(quickSession({ type: 'questoes', questions: ask, correct: n, topicId, notes: 'registrado no ticket do planner' }));
    play('paper');
    ui.toast(`${ask} questões, ${n} certas ✍️`);
    setAsk(null);
    setRight('');
  };
  return (
    <section className="pl-ticket" aria-label="Questões de hoje">
      <small>QUESTÕES HOJE</small>
      <b>{q}<u> / {target}</u></b>
      <span className="acc">{q ? `${Math.round((c / q) * 100)}% de acerto` : 'destaque um pedacinho ↓'}</span>
      <div className="pl-perf">
        {[10, 20, 30].map((n) => (
          <motion.button key={n} whileTap={{ y: 6, rotate: n === 20 ? 0 : n === 10 ? -6 : 6 }} onClick={() => { play('paper'); setAsk(n); }}>+{n}</motion.button>
        ))}
      </div>
      <Modal open={ask != null} onClose={() => setAsk(null)} title={`✍️ ${ask ?? ''} questões`}>
        <form className="pl-ask" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <label>Quantas você acertou?
            <input type="number" inputMode="numeric" min={0} max={ask ?? 0} value={right} onChange={(e) => setRight(e.target.value)} autoFocus />
          </label>
          <div className="pl-ask-quick">
            {ask != null && [0.5, 0.7, 0.8, 0.9, 1].map((f) => (
              <button type="button" key={f} onClick={() => setRight(String(Math.round(ask * f)))}>{Math.round(ask * f)}</button>
            ))}
          </div>
          <button className="btn btn-primary" type="submit">Registrar</button>
        </form>
      </Modal>
    </section>
  );
}

// ── Simulado ──────────────────────────────────────────────────

function SimPill() {
  const { data } = useStore();
  const ui = useUI();
  const t = today();
  const next = useMemo(() => {
    for (let i = 0; i < 21; i++) {
      const k = addDays(t, i);
      if (dayInfo(data, k).simulado) return k;
    }
    return null;
  }, [data, t]);
  const dow = next ? fromKey(next).getDay() : 1;
  const when = !next ? null : next === t ? 'hoje' : next === addDays(t, 1) ? 'amanhã' : `${dow === 0 || dow === 6 ? 'no' : 'na'} ${weekdayOf(next).toLowerCase()} ${fromKey(next).getDate()}`;
  return (
    <button className="pl-sim" onClick={() => { play('pop'); ui.go('simulados'); }}>
      <i>📝</i>fazer simulado {when && <small>· próximo {when}</small>} <span aria-hidden="true">→</span>
    </button>
  );
}

// ── Caderno ───────────────────────────────────────────────────

type View = 'dia' | 'semana' | 'mes';

export function Notebook({ onOpen, agenda }: { onOpen: (id: string) => void; agenda?: boolean }) {
  const { data, saveSettings } = useStore();
  const view: View = data.settings.plannerView ?? 'semana';
  const [cursor, setCursor] = useState(today());
  const [dir, setDir] = useState(1);
  const [editing, setEditing] = useState<EventDraft | null>(null);
  const [occ, setOcc] = useState<string | null>(null);
  const setView = (v: View) => { play('page'); saveSettings({ plannerView: v }); };
  const shift = (n: number) => {
    play('page');
    setDir(n);
    if (view === 'semana') setCursor(addDays(weekStart(cursor), 7 * n));
    else if (view === 'dia') setCursor(addDays(cursor, n));
    else { const d = fromKey(cursor); setCursor(toKey(new Date(d.getFullYear(), d.getMonth() + n, 1))); }
  };
  const goDay = (d: string) => { setCursor(d); saveSettings({ plannerView: 'dia' }); play('page'); };
  const newEvent = (date: string, start = '08:00') => {
    const [h, mm] = start.split(':').map(Number);
    setOcc(null);
    setEditing({ date, start, end: `${String(Math.min(23, h + 1)).padStart(2, '0')}:${String(mm).padStart(2, '0')}`, type: 'pessoal' });
  };
  const editEvent = (id: string, date: string) => { setOcc(date); setEditing({ id, date }); };
  const pageKey = view === 'semana' ? weekStart(cursor) : view === 'dia' ? cursor : cursor.slice(0, 7);
  const tabs: [View, string][] = [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']];
  const cover = coverOf(data.settings.plannerCover);
  const tset = tabsOf(data.settings.plannerTabs);
  const [paint, setPaint] = useState(false);
  const vars = {
    ['--nb-cover' as string]: cover.hex,
    ['--nb-t1' as string]: tset.c[0], ['--nb-i1' as string]: inkOn(tset.c[0]),
    ['--nb-t2' as string]: tset.c[1], ['--nb-i2' as string]: inkOn(tset.c[1]),
    ['--nb-t3' as string]: tset.c[2], ['--nb-i3' as string]: inkOn(tset.c[2]),
  };
  return (
    <div className={`nb ${cover.id === 'branco' ? 'nb-white' : ''} ${agenda ? 'nb-agenda' : ''}`} style={vars}>
      <div className="nb-tabs" role="tablist" aria-label="Ver o caderno por">
        {tabs.map(([v, l]) => (
          <button key={v} role="tab" aria-selected={view === v} className={`nb-tab t-${v} ${view === v ? 'is-on' : ''}`} onClick={() => setView(v)}>{l}</button>
        ))}
        <button className="nb-tab t-capa" onClick={() => { play('pop'); setPaint(true); }} aria-label="Cores do caderno" title="Cores do caderno">🎨</button>
      </div>
      <PaintSheet open={paint} onClose={() => setPaint(false)} />
      <div className="nb-cover">
        <div className="nb-spiral" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>
        <div className="nb-page-wrap">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div
              key={`${view}-${pageKey}`}
              className="nb-page"
              custom={dir}
              variants={{
                in: (d: number) => ({ rotateY: d > 0 ? 70 : -40, opacity: 0 }),
                on: { rotateY: 0, opacity: 1 },
                out: (d: number) => ({ rotateY: d > 0 ? -70 : 40, opacity: 0 }),
              }}
              initial="in" animate="on" exit="out"
              transition={{ duration: 0.32, ease: [0.3, 0.7, 0.2, 1] }}
              style={{ transformOrigin: 'left center' }}
            >
              {view === 'semana' && <WeekPage cursor={cursor} onShift={shift} onToday={() => setCursor(today())} onOpen={onOpen} onNewEvent={newEvent} onEditEvent={editEvent} onDay={goDay} />}
              {view === 'dia' && <DayPage day={cursor} onShift={shift} onToday={() => setCursor(today())} onOpen={onOpen} onNewEvent={newEvent} onEditEvent={editEvent} />}
              {view === 'mes' && <MonthPage cursor={cursor} onShift={shift} onToday={() => setCursor(today())} onDay={goDay} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      <EventEditor draft={editing} occurrence={occ} onClose={() => setEditing(null)} />
    </div>
  );
}

function PaintSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, saveSettings } = useStore();
  const cover = coverOf(data.settings.plannerCover);
  const tset = tabsOf(data.settings.plannerTabs);
  return (
    <Modal open={open} onClose={onClose} title="🎨 Cores do caderno">
      <div className="paint">
        <h4>Capa <small>{cover.name}</small></h4>
        <div className="paint-covers">
          {COVERS.map((c) => (
            <button key={c.id} className={c.id === cover.id ? 'is-on' : ''} style={{ background: c.hex }} onClick={() => { play('pop'); saveSettings({ plannerCover: c.id }); }} aria-label={c.name} title={c.name}>
              {c.id === cover.id && <span style={{ color: inkOn(c.hex) }}>✓</span>}
            </button>
          ))}
        </div>
        <h4>Abas <small>{tset.name}</small></h4>
        <div className="paint-tabs">
          {TAB_SETS.map((t) => (
            <button key={t.id} className={t.id === tset.id ? 'is-on' : ''} onClick={() => { play('pop'); saveSettings({ plannerTabs: t.id }); }}>
              <span className="paint-trio">{t.c.map((h, i) => <i key={i} style={{ background: h }} />)}</span>
              {t.name}
            </button>
          ))}
        </div>
        <button className="btn btn-primary" onClick={onClose}>Pronto</button>
      </div>
    </Modal>
  );
}

function PageHead({ title, sub, onShift, onToday, isNow }: { title: string; sub?: string; onShift: (n: number) => void; onToday: () => void; isNow: boolean }) {
  return (
    <div className="nb-head">
      <div><b>{title}</b>{sub && <span>{sub}</span>}</div>
      <div className="nb-arr">
        {!isNow && <button className="nb-today" onClick={onToday}>hoje</button>}
        <button onClick={() => onShift(-1)} aria-label="Anterior">‹</button>
        <button onClick={() => onShift(1)} aria-label="Próximo">›</button>
      </div>
    </div>
  );
}

// ── Semana ────────────────────────────────────────────────────

interface PageProps {
  onOpen: (id: string) => void;
  onNewEvent: (date: string, start?: string) => void;
  onEditEvent: (id: string, date: string) => void;
}

function WeekPage({ cursor, onShift, onToday, onOpen, onNewEvent, onEditEvent, onDay }: PageProps & { cursor: string; onShift: (n: number) => void; onToday: () => void; onDay: (d: string) => void }) {
  const { data } = useStore();
  const days = weekDays(cursor);
  const t = today();
  const occs = useMemo(() => occurrences(data.events, days[0], days[6]), [data.events, days[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  const infos = days.map((d) => dayInfo(data, d, occs));
  const themes = infos.reduce((a, x) => a + x.missions.filter((m) => m.kind === 'medway').length, 0);
  const comps = infos.reduce((a, x) => a + x.events.length, 0);
  const [drop, setDrop] = useState<string | null>(null);
  const move = useMove();
  return (
    <>
      <PageHead title={fmtRange(days[0], days[6])} sub={`${themes} ${themes === 1 ? 'tema' : 'temas'} · ${comps} ${comps === 1 ? 'compromisso' : 'compromissos'}`} onShift={onShift} onToday={onToday} isNow={days.includes(t)} />
      <div className="nb-days">
        {infos.map((info) => (
          <DayBlock
            key={info.date}
            info={info}
            dropping={drop === info.date}
            onOpen={onOpen}
            onNewEvent={onNewEvent}
            onEditEvent={onEditEvent}
            onTitle={() => onDay(info.date)}
            drag={{
              over: setDrop,
              drop: (m, to) => { setDrop(null); if (to) move(m, to); },
            }}
          />
        ))}
      </div>
      <p className="nb-tip">segure o ⠿ de um tema e arraste para outro dia</p>
    </>
  );
}

function DayBlock({ info, dropping, onOpen, onNewEvent, onEditEvent, onTitle, drag }: PageProps & {
  info: DayInfo; dropping: boolean; onTitle: () => void;
  drag: { over: (d: string | null) => void; drop: (m: Mission, to: string | null) => void };
}) {
  const t = today();
  const isToday = info.date === t;
  const [menu, setMenu] = useState(false);
  const dn = fromKey(info.date).getDate();
  return (
    <div className={`nb-day ${isToday ? 'is-today' : ''} ${info.corrido ? 'is-corrido' : ''} ${info.revisao ? 'is-revisao' : ''} ${dropping ? 'is-drop' : ''}`} data-day={info.date}>
      <div className="nb-dh">
        <button className="nb-dh-t" onClick={onTitle}><b>{dn}</b><span>{weekdayOf(info.date)}</span></button>
        {isToday && <em className="hj">hoje</em>}
        {info.simulado && <em className="tag sim">📝 simulado</em>}
        {info.revisao && <em className="tag rev">🔁 dia de revisão</em>}
        <button className="nb-plus" onClick={() => setMenu(true)} aria-label={`Adicionar no dia ${dn}`}>+</button>
      </div>
      {info.mark.note && <p className="nb-recado">{info.mark.note}</p>}
      {info.corrido && <CorridoTag min={info.busyMin} />}
      {info.missions.map((m) => (
        <ThemeCard key={m.id} m={m} time={info.missionTime.get(m.id)} isToday={isToday} onOpen={() => onOpen(m.id)} drag={drag} />
      ))}
      {info.revisao && <RevisionChips day={info.date} />}
      {info.events.map((o) => <EventChip key={`${o.ev.id}-${o.date}`} o={o} onClick={() => onEditEvent(o.ev.id, o.date)} />)}
      <button className="nb-task" onClick={() => onNewEvent(info.date)}>+ compromisso ou tarefinha</button>
      <DayMenu open={menu} info={info} onClose={() => setMenu(false)} onNewEvent={() => { setMenu(false); onNewEvent(info.date); }} />
    </div>
  );
}

function CorridoTag({ min }: { min: number }) {
  return (
    <span className="nb-corrido">
      <i aria-hidden="true">🏃‍♀️</i>
      <b>dia corrido</b>
      {min > 0 && <small>{fmtHM(min)} de compromissos</small>}
    </span>
  );
}

function EventChip({ o, onClick }: { o: { ev: import('../types').AgendaEvent; date: string }; onClick: () => void }) {
  const { data } = useStore();
  const ty = eventLook(o.ev);
  return (
    <button className="nb-ev" style={{ ['--c' as string]: ty.color, ['--k' as string]: ty.ink }} onClick={onClick}>
      <span>{o.ev.start}</span>{eventTitle(o.ev, data) || ty.label}
    </button>
  );
}

function RevisionChips({ day }: { day: string }) {
  const { data } = useStore();
  const ui = useUI();
  // temas estudados nos últimos 14 dias, os de pior acerto primeiro
  const list = useMemo(() => {
    const from = addDays(day, -14);
    const by = new Map<string, { q: number; c: number }>();
    for (const s of data.sessions) {
      if (!s.topicId || s.date < from || s.date > day) continue;
      const x = by.get(s.topicId) ?? { q: 0, c: 0 };
      x.q += s.questions ?? 0;
      x.c += s.correct ?? 0;
      by.set(s.topicId, x);
    }
    return [...by.entries()]
      .map(([id, x]) => ({ topic: data.topics.find((t) => t.id === id), acc: x.q ? x.c / x.q : null }))
      .filter((x) => x.topic)
      .sort((a, b) => (a.acc ?? 1) - (b.acc ?? 1))
      .slice(0, 6);
  }, [data.sessions, data.topics, day]);
  if (!list.length) return <p className="nb-rev-empty">Os temas das últimas duas semanas aparecem aqui para revisar.</p>;
  return (
    <div className="nb-rev">
      {list.map(({ topic, acc }) => (
        <button key={topic!.id} onClick={() => ui.openTopic(topic!.id)}>{topic!.name}{acc != null && <small>{Math.round(acc * 100)}%</small>}</button>
      ))}
    </div>
  );
}

function DayMenu({ open, info, onClose, onNewEvent }: { open: boolean; info: DayInfo; onClose: () => void; onNewEvent: () => void }) {
  const mark = useDayMark();
  const [note, setNote] = useState(info.mark.note ?? '');
  useEffect(() => { if (open) setNote(info.mark.note ?? ''); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const d = info.date;
  const toggle = (p: Partial<DayMark>) => { mark(d, p); play('check'); };
  return (
    <Modal open={open} onClose={onClose} title={`${weekdayOf(d)}, ${fromKey(d).getDate()} de ${MESES_LONGOS[fromKey(d).getMonth()]}`}>
      <div className="nb-menu">
        <button className="nb-menu-big" onClick={onNewEvent}>📅 Novo compromisso ou tarefinha</button>
        <button className={info.mark.kind === 'revisao' ? 'on' : ''} onClick={() => toggle({ kind: info.mark.kind === 'revisao' ? undefined : 'revisao' })}>🔁 Dia de revisão</button>
        <button className={info.mark.kind === 'simulado' ? 'on' : ''} onClick={() => toggle({ kind: info.mark.kind === 'simulado' ? undefined : 'simulado', simDone: undefined })}>📝 Dia de simulado</button>
        <button className={info.mark.corrido ? 'on' : ''} onClick={() => toggle({ corrido: !info.mark.corrido })}>🏃‍♀️ Dia corrido</button>
        <label className="nb-menu-note">💌 Recadinho do dia
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => mark(d, { note: note.trim() || undefined })} placeholder="ex.: hoje é dia de pegar leve 💛" maxLength={140} />
        </label>
      </div>
    </Modal>
  );
}

// ── Card do tema ──────────────────────────────────────────────

function ThemeCard({ m, time, isToday, onOpen, drag, compact }: {
  m: Mission; time?: string; isToday: boolean; onOpen: () => void; compact?: boolean;
  drag?: { over: (d: string | null) => void; drop: (m: Mission, to: string | null) => void };
}) {
  const { data } = useStore();
  const look = cardLook(m, data.topics);
  const prog = missionProgress(m);
  const done = prog.complete;
  const controls = useDragControls();
  const dragging = useRef(false);
  // carimbo: anima só quando a missão acaba de ficar pronta
  const was = useRef(done);
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    if (done && !was.current) { setFresh(true); play('sticker'); }
    was.current = done;
  }, [done]);
  const past = !!m.scheduledDate && m.scheduledDate < today();
  const badge = done ? null : isToday ? `HOJE${time ? ` · ${time.replace(':00', 'h')}` : ''}` : past ? 'PENDENTE' : `AGENDADO${time ? ` ${time.replace(':00', 'h')}` : ''}`;
  const self = useRef<HTMLDivElement>(null);
  // o dia embaixo do dedo (sem contar o próprio dia de onde o card saiu)
  const dayAt = (x: number, y: number) =>
    (document.elementsFromPoint(x, y).find((el) => (el as HTMLElement).dataset?.day && !el.contains(self.current)) as HTMLElement | undefined)?.dataset.day ?? null;
  return (
    <motion.div
      ref={self}
      className={`ptc ${isToday ? 'is-today' : ''} ${done ? 'is-done' : ''} ${compact ? 'is-compact' : ''}`}
      style={{ ['--c' as string]: look.c, ['--k' as string]: look.k }}
      drag={!!drag}
      dragControls={controls}
      dragListener={false}
      dragSnapToOrigin
      dragElastic={0.2}
      whileDrag={{ scale: 1.04, rotate: -2, zIndex: 30, boxShadow: '0 18px 30px -12px rgba(29,37,65,.45)' }}
      onDragStart={() => { dragging.current = true; play('paper'); }}
      onDrag={(e) => {
        const p = e as PointerEvent;
        drag?.over(dayAt(p.clientX, p.clientY));
        // perto da borda da tela, a página rola sozinha
        if (p.clientY < 90) window.scrollBy(0, -14);
        else if (p.clientY > window.innerHeight - 90) window.scrollBy(0, 14);
      }}
      onDragEnd={(e) => {
        const p = e as PointerEvent;
        const to = dayAt(p.clientX, p.clientY);
        drag?.drop(m, to);
        setTimeout(() => { dragging.current = false; }, 50);
      }}
    >
      <button className="ptc-hit" onClick={() => { if (!dragging.current) { play('pop'); onOpen(); } }} aria-label={`Abrir ${look.title}`} />
      <div className="ptc-top">
        {look.num && <span className="ptc-num">#{look.num}</span>}
        {look.theme && isRare(look.theme) && <span className="ptc-star">★ rara</span>}
        {badge && <span className="ptc-bd">{badge}</span>}
        {drag && !done && (
          <span className="ptc-grip" onPointerDown={(e) => { e.stopPropagation(); controls.start(e); }} aria-label="Arrastar para outro dia" role="button">⠿</span>
        )}
      </div>
      <b>{look.title}</b>
      <span className="chip">{look.chipIcon && <PlanIcon name={look.chipIcon} size={13} />} {look.chip}</span>
      <span className="art" aria-hidden="true">{look.icon ? <PlanIcon name={look.icon} size={compact ? 52 : 72} /> : <span className="emo">{look.emoji}</span>}</span>
      {!compact && (
        <div className="steps">
          {m.activities.slice(0, 4).map((a) => <i key={a.id} className={a.done ? 'on' : ''}>{stepLabel(a.type, a.label)}</i>)}
        </div>
      )}
      <AnimatePresence>
        {done && (
          <motion.span
            className="ptc-stamp"
            initial={fresh ? { scale: 2.6, opacity: 0, rotate: -30 } : false}
            animate={{ scale: 1, opacity: 1, rotate: -12 }}
            transition={{ type: 'spring', stiffness: 380, damping: 16 }}
          >FEITO ✓</motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ── Dia (linha do tempo) ──────────────────────────────────────

const H0 = 6;
const H1 = 24;
const PX = 46; // px por hora

function DayPage({ day, onShift, onToday, onOpen, onNewEvent, onEditEvent }: PageProps & { day: string; onShift: (n: number) => void; onToday: () => void }) {
  const { data } = useStore();
  const info = dayInfo(data, day);
  const t = today();
  const [nowMin, setNowMin] = useState(() => new Date().getHours() * 60 + new Date().getMinutes());
  useEffect(() => {
    const id = setInterval(() => setNowMin(new Date().getHours() * 60 + new Date().getMinutes()), 60000);
    return () => clearInterval(id);
  }, []);
  const timed = info.missions.filter((m) => info.missionTime.has(m.id));
  const loose = info.missions.filter((m) => !info.missionTime.has(m.id));
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const first = [...info.events.map((o) => toMin(o.ev.start)), ...[...info.missionTime.values()].map(toMin)].sort((a, b) => a - b)[0];
    const at = Math.min(day === t ? nowMin - 90 : 8 * 60, first != null ? first - 20 : Infinity);
    el.scrollTop = Math.max(0, ((at / 60) - H0) * PX);
  }, [day]); // eslint-disable-line react-hooks/exhaustive-deps
  const y = (hhmm: string) => ((toMin(hhmm) / 60) - H0) * PX;
  return (
    <>
      <PageHead
        title={`${fromKey(day).getDate()} de ${MESES_LONGOS[fromKey(day).getMonth()]}`}
        sub={`${weekdayOf(day)}${day === t ? ' · hoje' : ''}${info.corrido ? ' · dia corrido' : ''}`}
        onShift={onShift} onToday={onToday} isNow={day === t}
      />
      {info.mark.note && <p className="nb-recado">{info.mark.note}</p>}
      {loose.length > 0 && (
        <div className="nb-loose">
          {loose.map((m) => <ThemeCard key={m.id} m={m} isToday={day === t} onOpen={() => onOpen(m.id)} />)}
        </div>
      )}
      {info.corrido && <CorridoTag min={info.busyMin} />}
      <div className="nb-tl" ref={scroller}>
        <div className="nb-tl-in" style={{ height: (H1 - H0) * PX }}>
          {Array.from({ length: H1 - H0 }, (_, i) => (
            <button key={i} className="nb-hour" style={{ top: i * PX, height: PX }} onClick={() => onNewEvent(day, `${String(H0 + i).padStart(2, '0')}:00`)} aria-label={`Novo compromisso às ${H0 + i}h`}>
              <span>{String(H0 + i).padStart(2, '0')}h</span>
            </button>
          ))}
          {info.events.map((o) => {
            const ty = eventLook(o.ev);
            const top = Math.max(0, y(o.ev.start));
            const h = Math.max(26, (duration(o.ev) / 60) * PX - 3);
            return (
              <button key={`${o.ev.id}`} className="nb-tl-ev" style={{ top, height: h, ['--c' as string]: ty.color, ['--k' as string]: ty.ink }} onClick={() => onEditEvent(o.ev.id, o.date)}>
                <span>{o.ev.start}–{o.ev.end}</span><b>{eventTitle(o.ev, data) || ty.label}</b>
              </button>
            );
          })}
          {timed.map((m) => {
            const look = cardLook(m, data.topics);
            const start = info.missionTime.get(m.id)!;
            return (
              <button key={m.id} className={`nb-tl-ev is-theme ${missionProgress(m).complete ? 'is-done' : ''}`} style={{ top: Math.max(0, y(start)), height: PX * 1.4, ['--c' as string]: look.c, ['--k' as string]: look.k }} onClick={() => onOpen(m.id)}>
                <span>{start}</span><b>{look.title}</b>
                {look.icon && <i className="art"><PlanIcon name={look.icon} size={40} /></i>}
              </button>
            );
          })}
          {day === t && nowMin >= H0 * 60 && <div className="nb-now" style={{ top: ((nowMin / 60) - H0) * PX }}><i /></div>}
        </div>
      </div>
    </>
  );
}

// ── Mês (mapa de calor) ───────────────────────────────────────

function MonthPage({ cursor, onShift, onToday, onDay }: { cursor: string; onShift: (n: number) => void; onToday: () => void; onDay: (d: string) => void }) {
  const { data } = useStore();
  const d0 = fromKey(cursor);
  const first = toKey(new Date(d0.getFullYear(), d0.getMonth(), 1));
  const last = toKey(new Date(d0.getFullYear(), d0.getMonth() + 1, 0));
  const start = weekStart(first);
  const n = Math.ceil((diffDays(last, start) + 1) / 7) * 7;
  const t = today();
  const goal = data.settings.dailyGoalMinutes ?? DEFAULT_GOAL;
  const occs = useMemo(() => occurrences(data.events, start, addDays(start, n)), [data.events, start, n]);
  const cells = Array.from({ length: n }, (_, i) => addDays(start, i));
  const total = cells.filter((c) => c >= first && c <= last).reduce((a, c) => a + dayStudyMinutes(data.sessions, data.simulados, c), 0);
  return (
    <>
      <PageHead title={`${MESES_LONGOS[d0.getMonth()]} ${d0.getFullYear()}`} sub={total ? `${fmtHM(total)} estudadas no mês` : 'o mês pinta conforme você estuda'} onShift={onShift} onToday={onToday} isNow={t >= first && t <= last} />
      <div className="nb-month">
        {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((w, i) => <span key={i} className="nb-mw">{w}</span>)}
        {cells.map((c) => {
          const out = c < first || c > last;
          const min = dayStudyMinutes(data.sessions, data.simulados, c);
          const lv = min <= 0 ? 0 : min < goal * 0.25 ? 1 : min < goal * 0.5 ? 2 : min < goal ? 3 : 4;
          const info = dayInfo(data, c, occs);
          const dots = info.missions.slice(0, 3).map((m) => cardLook(m, data.topics));
          return (
            <button key={c} className={`nb-mc lv${lv} ${out ? 'is-out' : ''} ${c === t ? 'is-today' : ''} ${info.corrido ? 'is-corrido' : ''}`} onClick={() => onDay(c)} title={min ? `${fmtHM(min)} de estudo` : undefined}>
              <b>{fromKey(c).getDate()}</b>
              {info.simulado && <i className="nb-mc-sim">📝</i>}
              {info.revisao && <i className="nb-mc-sim">🔁</i>}
              <span className="nb-mc-dots">{dots.map((x, i) => <i key={i} style={{ background: x.k }} />)}</span>
            </button>
          );
        })}
      </div>
      <div className="nb-legend"><span>menos</span>{[0, 1, 2, 3, 4].map((l) => <i key={l} className={`lv${l}`} />)}<span>meta do dia</span></div>
    </>
  );
}

export { ThemeCard };
export const usePlannerNow = useNow;
export const topicOf = topicOfTheme;
