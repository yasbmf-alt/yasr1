// Virada de ano: separa o que é registro de estudo (vai para o arquivo e sai do app)
// do que fica: simulados (com tudo da correção e dos mapas), preferências, decoração,
// mimos, cartas e a agenda daqui para a frente.
import type { DataSnapshot, Settings } from '../types';

export interface ViradaResumo {
  fica: { simulados: number; temas: number; correcao: number; eventos: number; cartas: number; vales: number };
  sai: { capitulos: number; missoes: number; temas: number; registros: number; flashcards: number; baralhos: number; lembretes: number; macetes: number; erros: number; eventos: number; jogo: number };
}

export function viradaSnapshot(d: DataSnapshot, hoje: string): { next: DataSnapshot; resumo: ViradaResumo } {
  const simIds = new Set(d.simulados.map((s) => s.id));
  // temas que os simulados usam (erros por tema, temas errados e mapas mentais)
  const nomes = new Set(d.simulados.flatMap((s) => s.wrongTopics.map((n) => n.trim().toLowerCase())));
  const usados = new Set(d.simulados.flatMap((s) => (s.errors ?? []).map((g) => g.topicId).filter(Boolean) as string[]));
  const topics = d.topics
    .filter((t) => usados.has(t.id) || nomes.has(t.name.trim().toLowerCase()) || !!t.map || !!t.pdfs?.length)
    // o tema fica, mas o progresso de estudo dele recomeça
    .map((t) => ({ ...t, checks: undefined, nextReviewOverride: null }));
  const sessions = d.sessions.filter((s) => !!s.simuladoId && simIds.has(s.simuladoId));
  // agenda: o que ainda vai acontecer (e o que é dos simulados); blocos de missões saem
  const events = d.events.filter((e) => !e.missionId && (e.date >= hoje || !!e.recurrence || (!!e.simuladoId && simIds.has(e.simuladoId))));
  const settings: Settings = { ...d.settings, r1Plan: undefined, examRuns: [], rewardUsedMissions: [], streakBreakSeen: undefined };
  const next: DataSnapshot = {
    ...d,
    chapters: [], missions: [], topics, sessions, notes: [], events,
    decks: [], cards: [], errnotes: [], macetes: [],
    yasland: [], // Yas Quest (questões, dossiês, revisões, progresso)
    estudo: [], // questões, pontos e caderno de cada tema (ficam no arquivo do ano)
    settings,
  };
  return {
    next,
    resumo: {
      fica: { simulados: d.simulados.length, temas: topics.length, correcao: sessions.length, eventos: events.length, cartas: d.letters.length, vales: d.vouchers.length },
      sai: {
        capitulos: d.chapters.length, missoes: d.missions.length, temas: d.topics.length - topics.length, registros: d.sessions.length - sessions.length,
        flashcards: d.cards.length, baralhos: d.decks.length, lembretes: d.notes.length, macetes: d.macetes.length, erros: d.errnotes.length,
        eventos: d.events.length - events.length, jogo: (d.yasland ?? []).length,
      },
    },
  };
}
