// Os dias do Plano 2027 prontos para o calendário e para os cadernos da Missão R1.
import { addDays, fromKey, weekStart } from '../logic/dates';
import { missionProgress } from '../logic/progress';
import type { DataSnapshot, Mission } from '../types';
import { DAYS, PHASES, PROVAS, SPECIALTIES, specOf, themeByKey, THEMES, topicOfTheme, type ThemeRow } from './plano';

export type Grupo = 'go' | 'clinica' | 'cirurgia' | 'pediatria' | 'preventiva' | 'geral' | 'rev' | 'sim' | 'folga';
export interface Dia {
  id: string; // dia previsto no plano (não muda se ela mover)
  d: string; // dia em que está agora
  n: string; // nome completo
  w?: string; // nome curto (revisões)
  s: string; // especialidade ou tipo
  t?: string; // tema
  c: string; k: string; ic: string;
  it: string[];
  a: Grupo;
  guardada?: boolean;
  feito?: boolean;
  m?: string; // missão na trilha
}

const eLista = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : l[0] ?? '');
const BASE: Dia[] = [
  ...DAYS.map((x): Dia => {
    const b = { id: x.d, d: x.d };
    if (x.t) {
      const t = themeByKey.get(x.t)!, sp = specOf.get(t.e)!;
      return { ...b, t: x.t, n: t.n, s: t.e, c: sp.c, k: sp.k, ic: t.ic, it: [], a: t.a as Grupo };
    }
    if (x.e) {
      const sp = specOf.get(x.e[0])!;
      return { ...b, n: `Revisar ${eLista(x.e)}`, w: x.e.join(', '), s: 'Revisão', c: sp.c, k: sp.k, ic: sp.ic, it: (x.rv ?? []).map((k) => themeByKey.get(k)?.n ?? '').filter(Boolean), a: 'rev' };
    }
    const f = x.n === 'Folga' || x.n === 'Descanso';
    return { ...b, n: x.n ?? 'Revisão', s: f ? 'Dia livre' : 'Revisão', c: f ? '#fff3b0' : '#efe6fb', k: f ? '#735511' : '#7a5fb0', ic: f ? 'l:sun' : 'l:heart', it: (x.it ?? []).filter(Boolean), a: f ? 'folga' : 'rev' };
  }),
  ...PROVAS.map(([d, n, g]): Dia => ({ id: d, d, n, s: g ? 'Prova guardada, só abrir no dia' : 'Prova antiga', c: '#cfe4ff', k: '#2e4a7f', ic: 'h:health-worker-form', it: [], a: 'sim', guardada: !!g })),
];

/** o plano como está na trilha: se ela mudou a missão de dia, o caderno acompanha */
export function diasDoPlano(data: DataSnapshot, rows: Map<string, ThemeRow>): Dia[] {
  const ms = new Map(data.missions.map((m) => [m.id, m]));
  const porTema = new Map<string, Mission>();
  for (const m of data.missions) if (m.topicId && m.plan !== 'r1') porTema.set(m.topicId, m);
  return BASE.map((x) => {
    let m = ms.get(`r1m-${x.id}`);
    if (!m && x.t) { const tp = topicOfTheme(data.topics, x.t); m = tp && porTema.get(tp.id); }
    const d = m?.plan === 'r1' && m.scheduledDate ? m.scheduledDate : x.d;
    return { ...x, d, m: m?.id, feito: (x.t ? rows.get(x.t)?.pct === 1 : false) || (!!m && missionProgress(m).complete) };
  }).sort((a, b) => a.d.localeCompare(b.d));
}

export interface Fase { a: string; b: string; n: string; full: string; c: string; c2: string; k: string; ic: string }
const CUR = ['Férias', 'Internato de GO', 'Internato de Clínica', 'Férias de julho', 'Clínica e revisão', 'Internato de Pediatria', 'Reta final'];
const COR = [['#cfeee6', '#e2f5df', '#1f7a68'], ['#e6dbf7', '#fadfe9', '#6a4a9c'], ['#fbdcdd', '#fde6d8', '#a83c4d'], ['#cfeee6', '#e2f5df', '#1f7a68'], ['#fbdcdd', '#fde6d8', '#a83c4d'], ['#fdf0c0', '#fde6cf', '#96551f'], ['#e2d8f6', '#f8dce9', '#6a4a9c']];
const ICO = ['l:sun', 'f:pregnant', 'f:heart-organ', 'l:balloon', 'f:stomach', 'l:rabbit', 'l:rocket'];
export const FASES: Fase[] = PHASES.map(([a, b, full], i) => ({ a, b, full, n: CUR[i], c: COR[i][0], c2: COR[i][1], k: COR[i][2], ic: ICO[i] }));

export const INICIO = PHASES[0][0];
export const FIM = PHASES[PHASES.length - 1][1];
export const RANKING = [...THEMES].sort((a, b) => b.p - a.p || b.i - a.i);
export const RANK = new Map(RANKING.map((t, i) => [t.k, i + 1]));
export const ESPS = SPECIALTIES;
export const semanaDe = (d: string) => weekStart(d);
export const colunaDe = (d: string) => Math.min(5, (fromKey(d).getDay() + 6) % 7);
export { addDays };
