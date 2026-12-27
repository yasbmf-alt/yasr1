// Plano 2027 (rumo à R1 Otorrino): temas, incidência, calendário e a montagem
// automática da trilha. Os dados ficam em plano.json; aqui só entra a lógica.
import raw from './plano.json';
import type { Activity, ActivityType, Area, Chapter, Collection, DataSnapshot, Mission, Topic } from '../types';
import { addDays, diffDays, fromKey } from '../logic/dates';
import { missionProgress } from '../logic/progress';

export interface PlanTheme {
  k: string; // identificador do tema
  n: string; // nome
  a: Area;
  e: string; // especialidade
  p: number; // questões no PSU-MG (8 provas)
  i: number; // questões no INEP (2 ENAMED + 6 Revalida)
  m: number; // 1 = prioritário na Medway
  it: string[]; // o que cai (checklist)
  ic: string; // ícone
  md?: string; // link da aula na Medway (busca pelo tema)
}
export interface PlanSpecialty { n: string; a: Area; c: string; k: string; ic: string }
interface PlanDay { d: string; t?: string; rv?: string[]; e?: string[]; n?: string; it?: string[] }

const P = raw as unknown as { temas: PlanTheme[]; esp: PlanSpecialty[]; dias: PlanDay[]; fases: [string, string, string][]; provas: [string, string, number][] };

export const PLAN_VERSION = '2027';
export const THEMES = P.temas;
export const SPECIALTIES = P.esp;
export const PHASES = P.fases;
export const PROVAS = P.provas;
export const DAYS = P.dias;
export const themeByKey = new Map(THEMES.map((t) => [t.k, t]));
export const specOf = new Map(SPECIALTIES.map((s) => [s.n, s]));
export const TOTAL_PSU = THEMES.reduce((a, t) => a + t.p, 0);
export const TOTAL_INEP = THEMES.reduce((a, t) => a + t.i, 0);
export const themeDate = new Map(P.dias.filter((x) => x.t).map((x) => [x.t as string, x.d]));

export const R1_AREAS: { id: Area; label: string; short: string; c: string; c2: string; ink: string }[] = [
  { id: 'go', label: 'Ginecologia e Obstetrícia', short: 'GO', c: '#EBE1F6', c2: '#FAE1EC', ink: '#6F4C9B' },
  { id: 'cirurgia', label: 'Cirurgia', short: 'Cirurgia', c: '#DAEEFA', c2: '#E3E7F9', ink: '#2F6C9E' },
  { id: 'preventiva', label: 'Saúde Coletiva', short: 'Coletiva', c: '#E2ECD8', c2: '#F2F4DA', ink: '#4C7338' },
  { id: 'clinica', label: 'Clínica Médica', short: 'Clínica', c: '#FCE1E3', c2: '#FDE8DB', ink: '#B0434E' },
  { id: 'pediatria', label: 'Pediatria', short: 'Pediatria', c: '#FFF4CC', c2: '#FDEBD6', ink: '#A8622B' },
];

export const topicOfTheme = (topics: Topic[], k: string) => topics.find((t) => t.r1 === k);

/** itens do checklist já marcados (ignora marcações de itens que não existem mais) */
export const checkedOf = (theme: PlanTheme, topic: Topic | undefined) => theme.it.filter((x) => topic?.checks?.includes(x));

// ── Montagem da trilha ─────────────────────────────────────────

export type PlanDoc = { col: Collection; doc: { id: string } & Record<string, unknown> };

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const FIRST = '2026-12-28';
const LAST = '2027-11-29';
const isFree = (mon: string) => mon < '2027-01-25' || (mon >= '2027-07-05' && mon <= '2027-07-26'); // férias: sábado livre

const act = (mid: string, key: string, type: ActivityType, label: string, extra: Partial<Activity> = {}): Activity => ({
  id: `${mid}-${key}`, type, label, plannedMinutes: null, plannedQuestions: null, required: true,
  done: false, doneAt: null, sessionId: null, scheduledDate: null, ...extra,
});

const phaseName = (t: string) =>
  t.startsWith('Férias de julho') ? 'Férias de julho' : t.startsWith('Reta final') ? 'Reta final' : t.includes('revisão geral') ? 'Clínica e revisão' : t.split(',')[0].split(':')[0];

/** cadastro de um tema do plano que ainda não existe no app */
export const newTopic = (t: PlanTheme): Topic => ({
  id: `r1t-${t.k}`, name: t.n, area: t.a, specialty: t.e, priority: t.p >= 7 ? 'alta' : t.p >= 4 ? 'media' : 'baixa',
  nextReviewOverride: null, coverAssetId: null, createdAt: new Date().toISOString(), r1: t.k,
});

/**
 * Tudo que falta para o plano estar na trilha. Só acrescenta: nunca muda nem apaga
 * missão, registro ou capítulo que já existe. Os ids são fixos, então rodar de novo
 * (ou em outro aparelho) não duplica nada.
 */
export function buildPlan(d: DataSnapshot): PlanDoc[] {
  const out: PlanDoc[] = [];
  const add = (col: Collection, doc: object) => out.push({ col, doc: doc as PlanDoc['doc'] });

  // temas: usa o que já existe com o mesmo nome (soma o histórico) ou cria
  const topicId = new Map<string, string>();
  for (const t of THEMES) {
    const linked = topicOfTheme(d.topics, t.k);
    const same = linked ?? d.topics.find((x) => !x.r1 && norm(x.name) === norm(t.n));
    if (same) {
      topicId.set(t.k, same.id);
      if (!linked) add('topics', { ...same, r1: t.k });
    } else {
      const nt = newTopic(t);
      topicId.set(t.k, nt.id);
      add('topics', nt);
    }
  }

  const days = new Map(P.dias.map((x) => [x.d, x]));
  const exams = new Map(P.provas.map(([date, name, locked]) => [date, { name, locked: !!locked }]));
  const themesOfWeek = (mon: string) => [0, 1, 2, 3, 4].map((i) => days.get(addDays(mon, i))?.t).filter(Boolean) as string[];
  const have = new Set(d.missions.map((m) => m.id));
  let number = d.chapters.reduce((a, c) => Math.max(a, c.number), 0);
  const phaseWeek = new Map<string, number>();

  for (let mon = FIRST; mon <= LAST; mon = addDays(mon, 7)) {
    const phase = phaseName(PHASES.find(([a, b]) => a <= mon && b >= mon)?.[2] ?? 'Plano 2027');
    const nth = (phaseWeek.get(phase) ?? 0) + 1;
    phaseWeek.set(phase, nth);
    const mid = addDays(mon, 2);
    // semana que já tem capítulo: as missões entram nele
    const exists = d.chapters.find((c) => c.id === `r1c-${mon}`) ?? d.chapters.find((c) => c.kind !== 'prova' && c.startDate <= mid && c.endDate >= mid);
    const chapter: Chapter = exists ?? { id: `r1c-${mon}`, number: ++number, title: `${phase} · semana ${nth}`, startDate: mon, endDate: addDays(mon, 6) };
    if (!exists) add('chapters', chapter);
    const inside = d.missions.filter((m) => m.chapterId === chapter.id);
    let order = inside.reduce((a, m) => Math.max(a, m.order), -1);
    const put = (date: string, m: Pick<Mission, 'topicId' | 'kind' | 'label' | 'activities'> & Partial<Mission>) => {
      const id = `r1m-${date}`;
      if (have.has(id)) return;
      add('missions', { id, chapterId: chapter.id, order: ++order, scheduledDate: date, notes: '', coverAssetId: null, plan: 'r1', ...m });
    };
    const review = (id: string, keys: string[], questions: number | null): Activity[] =>
      keys.map((k) => act(id, k, 'revisao', themeByKey.get(k)!.n, { topicId: topicId.get(k)!, plannedQuestions: questions }));

    for (let i = 0; i < 5; i++) {
      const date = addDays(mon, i);
      const id = `r1m-${date}`;
      const x = days.get(date);
      if (x?.t) {
        const tid = topicId.get(x.t)!;
        if (inside.some((m) => m.topicId === tid)) continue; // ela já tinha criado essa missão na semana
        put(date, {
          topicId: tid, kind: 'medway', label: themeByKey.get(x.t)!.n,
          activities: [act(id, 'teoria', 'videoaula', 'Teoria'), act(id, 'questoes', 'questoes', 'Questões'), act(id, 'flashcards', 'flashcards', 'Flashcards')],
        });
      } else if (x?.rv) {
        put(date, { topicId: '', kind: 'revisao', label: `Revisar ${x.e!.join(', ')}`, activities: review(id, x.rv, null) });
      } else if (x?.n) {
        if (x.n === 'Folga' || x.n === 'Descanso') continue;
        put(date, { topicId: '', kind: 'revisao', label: x.n, activities: (x.it?.length ? x.it : ['Refazer os erros']).map((l, n) => act(id, `t${n}`, 'revisao', l)) });
      } else if (i === 4) {
        // sexta: 5 questões de cada tema da semana passada e de 4 semanas atrás
        const keys = [...themesOfWeek(addDays(mon, -7)), ...themesOfWeek(addDays(mon, -28))];
        put(date, {
          topicId: '', kind: 'revisao', label: 'Revisão da semana',
          activities: keys.length ? review(id, keys, 5) : [act(id, 't0', 'revisao', 'Refazer os erros da semana')],
        });
      }
    }
    const sat = addDays(mon, 5);
    const exam = exams.get(sat);
    if (exam)
      put(sat, {
        topicId: '', kind: 'simulado', simTask: 'fazer', simuladoId: null, label: exam.name,
        notes: exam.locked ? 'Prova guardada: não abrir antes deste dia.' : '',
        activities: [act(`r1m-${sat}`, 'fazer', 'outro', 'Fazer o simulado')],
      });
    else if (!isFree(mon) && sat <= '2027-11-28')
      put(sat, { topicId: '', kind: 'revisao', label: '60 questões misturadas', activities: [act(`r1m-${sat}`, 't0', 'questoes', '60 questões misturadas', { plannedQuestions: 60 })] });
  }
  return out;
}

/** o que dá para tirar da trilha sem perder nada: missões do plano sem nada feito e capítulos que ficariam vazios */
export function planToRemove(d: DataSnapshot) {
  const missions = d.missions.filter((m) => m.plan === 'r1' && !missionProgress(m).started);
  const gone = new Set(missions.map((m) => m.id));
  const chapters = d.chapters.filter((c) => c.id.startsWith('r1c-') && !d.missions.some((m) => m.chapterId === c.id && !gone.has(m.id)));
  return { missions, chapters };
}

// ── Números da aba R1 ──────────────────────────────────────────

export interface ThemeRow { t: PlanTheme; topic?: Topic; done: number; pct: number; questions: number; correct: number }

export function planRows(d: DataSnapshot): ThemeRow[] {
  const byKey = new Map(d.topics.filter((t) => t.r1).map((t) => [t.r1 as string, t]));
  const q = new Map<string, { q: number; c: number }>();
  for (const s of d.sessions) {
    if (!s.questions || s.type === 'flashcards') continue;
    const x = q.get(s.topicId) ?? { q: 0, c: 0 };
    x.q += s.questions;
    x.c += s.correct ?? 0;
    q.set(s.topicId, x);
  }
  return THEMES.map((t) => {
    const topic = byKey.get(t.k);
    const done = checkedOf(t, topic).length;
    const s = topic ? q.get(topic.id) : undefined;
    return { t, topic, done, pct: t.it.length ? done / t.it.length : 0, questions: s?.q ?? 0, correct: s?.c ?? 0 };
  });
}

export function planSummary(rows: ThemeRow[]) {
  const items = rows.reduce((a, r) => a + r.t.it.length, 0);
  const done = rows.reduce((a, r) => a + r.done, 0);
  const psu = rows.reduce((a, r) => a + r.t.p, 0);
  const questions = rows.reduce((a, r) => a + r.questions, 0);
  const correct = rows.reduce((a, r) => a + r.correct, 0);
  return {
    items, done, pct: items ? done / items : 0,
    themes: rows.length, themesDone: rows.filter((r) => r.pct === 1).length,
    // quanto da prova do PSU-MG os itens marcados já cobrem (peso = questões do tema)
    psuPct: psu ? rows.reduce((a, r) => a + r.t.p * r.pct, 0) / psu : 0,
    questions, accuracy: questions ? correct / questions : null,
  };
}

export const planWeek = (date: string) => Math.floor(diffDays(date, FIRST) / 7);
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const dayChip = (k: string) => `${WD[fromKey(k).getDay()]} ${k.slice(8)}/${k.slice(5, 7)}`;
