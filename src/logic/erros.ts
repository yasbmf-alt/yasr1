// "Erro vira revisão": cada leva de questões erradas volta em 1, 7 e 30 dias.
// Vem das questões registradas (sessões com acertos) e dos erros dos simulados.
import type { DataSnapshot } from '../types';
import { addDays } from './dates';

export const ROUNDS = [1, 7, 30] as const;
export const ROUND_LABEL = ['refazer amanhã', 'refazer em 7 dias', 'refazer em 30 dias'];

export interface ErrItem {
  id: string; // origem (sessão ou simulado+tema)
  topicId: string | null;
  label: string; // nome do tema
  wrong: number;
  from: string; // dia em que errou
  source: string; // "questões" ou nome do simulado
  round: number; // índice em ROUNDS da rodada pendente
  due: string;
}

const key = (id: string, round: number) => `${id}:${ROUNDS[round]}`;

/** rodadas que já venceram e não foram feitas (só a mais recente de cada leva) */
export function dueErrors(d: DataSnapshot, today: string): ErrItem[] {
  const done = d.settings.errDone ?? {};
  const name = (id: string | null | undefined) => d.topics.find((t) => t.id === id)?.name ?? null;
  const base: Omit<ErrItem, 'round' | 'due'>[] = [];
  for (const s of d.sessions) {
    if (s.questions == null || s.correct == null || s.questions - s.correct <= 0) continue;
    if (s.type === 'correcao') continue;
    base.push({ id: `s:${s.id}`, topicId: s.topicId || null, label: name(s.topicId) ?? 'Questões', wrong: s.questions - s.correct, from: s.date, source: s.source ?? 'questões' });
  }
  for (const sim of d.simulados) {
    const by = new Map<string, { topicId: string | null; label: string; n: number }>();
    for (const g of sim.errors ?? []) {
      const k = g.topicId ?? g.subject ?? g.area ?? '?';
      const cur = by.get(k) ?? { topicId: g.topicId ?? null, label: name(g.topicId) ?? g.subject ?? String(g.area ?? 'Erros'), n: 0 };
      cur.n += g.items?.length || g.count || 1;
      by.set(k, cur);
    }
    for (const [k, v] of by) base.push({ id: `m:${sim.id}:${k}`, topicId: v.topicId, label: v.label, wrong: v.n, from: sim.date, source: sim.name });
  }
  const out: ErrItem[] = [];
  for (const b of base) {
    // a rodada mais recente que já venceu; se ela (ou uma depois) foi feita, nada pendente
    let r = -1;
    ROUNDS.forEach((n, i) => { if (addDays(b.from, n) <= today) r = i; });
    if (r < 0) continue;
    if (ROUNDS.some((_, i) => i >= r && done[key(b.id, i)])) continue;
    if (addDays(b.from, ROUNDS[r]) < addDays(today, -21)) continue; // passou faz tempo: não acumula
    out.push({ ...b, round: r, due: addDays(b.from, ROUNDS[r]) });
  }
  return out.sort((a, b) => a.due.localeCompare(b.due) || b.wrong - a.wrong);
}

/** marca a rodada (e as anteriores) como feita */
export function markErr(done: Record<string, string>, it: ErrItem, today: string) {
  const next = { ...done };
  for (let i = 0; i <= it.round; i++) next[key(it.id, i)] = today;
  return next;
}
