// O que acontece em cada dia do caderno: temas do plano (missões), compromissos
// da agenda e as marcações dela (dia de revisão, de simulado, corrido, recadinho).
import type { AgendaEvent, DataSnapshot, DayMark, Mission, Topic } from '../types';
import { duration, occurrences, type Occurrence } from '../logic/agenda';
import { addDays, fromKey, weekStart } from '../logic/dates';
import { missionProgress } from '../logic/progress';
import { specOf, themeByKey, THEMES, type PlanTheme } from '../r1/plano';

export const BUSY_TYPES = new Set(['plantao', 'internato', 'fixa', 'pessoal']);
export const CORRIDO_MIN = 6 * 60; // 6h de compromissos = dia corrido

export interface DayInfo {
  date: string;
  missions: Mission[];
  events: Occurrence[]; // compromissos (sem os que são horário de uma missão)
  missionTime: Map<string, string>; // missão → hora marcada na agenda
  busyMin: number;
  corrido: boolean;
  simulado: boolean;
  revisao: boolean;
  mark: DayMark;
}

export function dayInfo(d: DataSnapshot, date: string, occs?: Occurrence[]): DayInfo {
  const all = (occs ?? occurrences(d.events, date, date)).filter((o) => o.date === date);
  const missions = d.missions.filter((m) => m.scheduledDate === date).sort((a, b) => kindRank(a) - kindRank(b) || a.order - b.order);
  const ids = new Set(missions.map((m) => m.id));
  const missionTime = new Map<string, string>();
  const events: Occurrence[] = [];
  for (const o of all) {
    if (o.ev.missionId && ids.has(o.ev.missionId)) {
      if (!missionTime.has(o.ev.missionId)) missionTime.set(o.ev.missionId, o.ev.start);
    } else events.push(o);
  }
  events.sort((a, b) => a.ev.start.localeCompare(b.ev.start));
  const busyMin = events.reduce((a, o) => a + (BUSY_TYPES.has(o.ev.type) ? duration(o.ev) : 0), 0);
  const mark = d.settings.dayMarks?.[date] ?? {};
  return {
    date, missions, events, missionTime, busyMin, mark,
    corrido: !!mark.corrido || busyMin >= CORRIDO_MIN,
    simulado: mark.kind === 'simulado' || missions.some((m) => m.kind === 'simulado') || events.some((o) => o.ev.type === 'simulado'),
    revisao: mark.kind === 'revisao',
  };
}

const kindRank = (m: Mission) => (m.kind === 'medway' ? 0 : m.kind === 'internato' ? 1 : m.kind === 'simulado' ? 2 : 3);

export const weekDays = (anyDay: string) => {
  const ws = weekStart(anyDay);
  return Array.from({ length: 7 }, (_, i) => addDays(ws, i));
};

export const WEEKDAY_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const weekdayOf = (k: string) => WEEKDAY_LONG[fromKey(k).getDay()];

// ── Cara do tema no card ──────────────────────────────────────

export interface CardLook {
  theme?: PlanTheme;
  num?: number;
  icon?: string; // ícone do plano
  emoji?: string; // quando não é tema do plano
  title: string;
  chip: string;
  chipIcon?: string;
  c: string; // cor clara
  k: string; // cor forte
}

const THEME_NUM = new Map(THEMES.map((t, i) => [t.k, i + 1]));

export function cardLook(m: Mission, topics: Topic[]): CardLook {
  const topic = m.topicId ? topics.find((t) => t.id === m.topicId) : undefined;
  const theme = topic?.r1 ? themeByKey.get(topic.r1) : undefined;
  if (theme) {
    const sp = specOf.get(theme.e);
    return { theme, num: THEME_NUM.get(theme.k), icon: theme.ic, title: m.label || theme.n, chip: theme.e, chipIcon: sp?.ic, c: sp?.c ?? 'var(--rosa)', k: sp?.k ?? 'var(--rosa-ink)' };
  }
  if (m.kind === 'simulado') return { emoji: '📝', title: m.label, chip: 'Simulado', c: 'var(--manteiga)', k: 'var(--manteiga-ink)' };
  if (m.kind === 'revisao') return { emoji: '🔁', title: m.label, chip: 'Revisão', c: 'var(--azul-claro)', k: 'var(--azul-ink)' };
  if (m.kind === 'internato') return { emoji: '🏥', title: m.label || topic?.name || 'Internato', chip: 'Internato', c: 'var(--pessego)', k: 'var(--pessego-ink)' };
  return { emoji: '📚', title: m.label || topic?.name || 'Missão', chip: topic?.specialty || 'Estudo', c: 'var(--rosa)', k: 'var(--rosa-ink)' };
}

export const stepLabel = (type: string, label: string) =>
  type === 'videoaula' ? '▶ aula' : type === 'questoes' ? '✍️ questões' : type === 'flashcards' ? '🃏 flash' : type === 'revisao' ? `🔁 ${label}` : label;

/** próximo dia (a partir de amanhã) sem tema do plano e que não esteja corrido */
export function nextFreeDay(d: DataSnapshot, from: string, skip?: string): string {
  for (let i = 1; i < 60; i++) {
    const k = addDays(from, i);
    if (k === skip) continue;
    const dow = fromKey(k).getDay();
    if (dow === 0) continue; // domingo fica livre
    const info = dayInfo(d, k);
    if (info.corrido || info.simulado) continue;
    if (info.missions.some((m) => m.kind === 'medway' && !missionProgress(m).complete)) continue;
    return k;
  }
  return addDays(from, 1);
}

/** muda a missão de dia (e de capítulo, se cair em outra semana) */
export function moveMission(d: DataSnapshot, m: Mission, to: string): Mission {
  const ch = d.chapters.find((c) => c.kind !== 'prova' && c.startDate <= to && c.endDate >= to);
  return {
    ...m,
    scheduledDate: to,
    chapterId: ch?.id ?? m.chapterId,
    activities: m.activities.map((a) => (a.scheduledDate && !a.done ? { ...a, scheduledDate: to } : a)),
  };
}

export const eventsBetween = (events: AgendaEvent[], a: string, b: string) => occurrences(events, a, b);
