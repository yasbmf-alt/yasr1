// Lê o que ela importa para testar um tema: questões e os pontos do "explicar em 1 minuto".
// Aceita JSON, planilha (CSV) ou o texto copiado de um documento.
import { linhasCSV } from '../logic/cardImport';
import { uid } from '../logic/dates';
import type { Questao } from '../types';

export interface Lido { questoes: Questao[]; pontos: string[]; ignoradas: number; erro?: string }

const sem = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const K = {
  q: ['pergunta', 'enunciado', 'questao', 'question', 'q', 'frente'],
  alt: ['alternativas', 'opcoes', 'options', 'alternatives', 'choices'],
  c: ['resposta', 'gabarito', 'correta', 'certa', 'answer', 'correct'],
  ex: ['comentario', 'explicacao', 'justificativa', 'explanation', 'comment'],
  ponto: ['ponto', 'assunto', 'topico', 'topic'],
};
const LISTA_Q = ['questoes', 'questions', 'perguntas'];
const LISTA_P = ['pontos', 'points', 'topicos', 'itens'];
const pega = (o: Record<string, unknown>, ks: string[]) => { for (const k of Object.keys(o)) if (ks.includes(sem(k))) return o[k]; return undefined; };
const txt = (v: unknown) => (v == null ? '' : String(v).trim());

/** "B", "b)", "Letra B" ou o texto da alternativa viram a posição da certa. -1 = não deu para saber */
export function posicao(r: unknown, alt: string[]): number {
  if (typeof r === 'number') return r >= 0 && r < alt.length ? r : -1;
  const s = txt(r);
  const m = /^(?:(?:letra|alternativa|resposta|gabarito)\s*:?\s*)?\(?([a-h])\)?(?:\s*[).:\-–].*)?$/i.exec(s);
  if (m) { const i = m[1].toLowerCase().charCodeAt(0) - 97; if (i < alt.length) return i; }
  return alt.findIndex((x) => sem(x) === sem(s));
}

function monta(q: string, alt: string[], c: unknown, ex?: string, ponto?: string): Questao | null {
  const a = alt.map((x) => x.replace(/^\s*\(?[a-h][).:]\s+/i, '').trim()).filter(Boolean);
  let i = posicao(c, a);
  if (i < 0) i = posicao(c, alt.map((x) => x.trim()).filter(Boolean));
  if (!q.trim() || a.length < 2 || i < 0) return null;
  return { id: uid(), q: q.trim(), alt: a, c: i, ...(ex ? { ex } : {}), ...(ponto ? { ponto } : {}) };
}

function doObjeto(o: Record<string, unknown>): Questao | null {
  const lista = pega(o, K.alt);
  let alt: string[] = [];
  if (Array.isArray(lista)) alt = lista.map((x) => (x && typeof x === 'object' ? txt((x as Record<string, unknown>).texto ?? (x as Record<string, unknown>).text) : txt(x)));
  else if (lista && typeof lista === 'object') alt = Object.keys(lista).sort().map((k) => txt((lista as Record<string, unknown>)[k]));
  else alt = ['a', 'b', 'c', 'd', 'e', 'f'].map((l) => txt(pega(o, [l]))).filter(Boolean);
  return monta(txt(pega(o, K.q)), alt, pega(o, K.c), txt(pega(o, K.ex)) || undefined, txt(pega(o, K.ponto)) || undefined);
}

function doTexto(t: string): { questoes: Questao[]; ignoradas: number } {
  // cada questão termina na linha do gabarito; o comentário e o assunto vêm logo depois
  const questoes: Questao[] = [];
  let ignoradas = 0;
  let q: string[] = [], alt: string[] = [], c = '', ex = '', ponto = '', onde: 'q' | 'alt' | 'ex' = 'q';
  const fecha = () => {
    if (q.join('').trim() || alt.length) {
      const x = c ? monta(q.join('\n').replace(/^\s*(?:quest[ãa]o\s*)?\d+\s*[).:\-–]\s*/i, ''), alt, c, ex.trim() || undefined, ponto || undefined) : null;
      if (x) questoes.push(x); else ignoradas++;
    }
    q = []; alt = []; c = ''; ex = ''; ponto = ''; onde = 'q';
  };
  for (const linha of t.split(/\r?\n/)) {
    const l = linha.trim();
    const nova = /^(?:quest[ãa]o\s*)?\d+\s*[).:\-–]\s*\S/i.test(l) || /^quest[ãa]o\s*\d+\s*$/i.test(l);
    const a = /^\(?([a-h])[).:]\s*(.+)$/i.exec(l);
    const g = /^(?:gabarito|resposta(?: correta)?|correta)\s*:?\s*(.+)$/i.exec(l);
    const e = /^(?:coment[áa]rio|explica[çc][ãa]o|justificativa)\s*:?\s*(.*)$/i.exec(l);
    const p = /^(?:ponto|assunto|t[óo]pico)\s*:\s*(.+)$/i.exec(l);
    if (!l) { if (onde === 'ex' && c) { fecha(); } continue; }
    if (nova && c) fecha();
    if (g && alt.length) { c = g[1].trim(); onde = 'ex'; }
    else if (e && c) { ex = e[1]; onde = 'ex'; }
    else if (p && c) ponto = p[1].trim();
    else if (a && !c) { alt.push(a[2]); onde = 'alt'; }
    else if (onde === 'q') q.push(/^quest[ãa]o\s*\d+\s*$/i.test(l) ? '' : l);
    else if (onde === 'alt') alt[alt.length - 1] += ` ${l}`;
    else if (ex) ex += `\n${l}`;
    else { fecha(); q.push(l); }
  }
  fecha();
  return { questoes, ignoradas };
}

const limpaPonto = (s: string) => s.replace(/^\s*(?:[-•*–]|\d+\s*[).])\s*/, '').trim();

export function leImportacao(texto: string, alvo: 'questoes' | 'pontos'): Lido {
  const t = (/```(?:json|csv|text)?\s*\n([\s\S]*?)```/.exec(texto)?.[1] ?? texto).replace(/^\uFEFF/, '').trim(); // resposta copiada do chat vem dentro de ```
  const nada: Lido = { questoes: [], pontos: [], ignoradas: 0 };
  if (!t) return { ...nada, erro: 'O conteúdo está vazio.' };
  if (/^[[{]/.test(t)) {
    try {
      const j = JSON.parse(t) as unknown;
      const o = (Array.isArray(j) ? {} : j) as Record<string, unknown>;
      const lq = Array.isArray(j) ? j : pega(o, LISTA_Q);
      const lp = Array.isArray(j) ? j : pega(o, LISTA_P);
      const obj = (Array.isArray(lq) ? lq : []).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x));
      const lidas = obj.map(doObjeto);
      const questoes = lidas.filter((x): x is Questao => !!x);
      const pontos = (Array.isArray(lp) ? lp : []).filter((x): x is string => typeof x === 'string').map(limpaPonto).filter(Boolean);
      const r = { questoes, pontos, ignoradas: lidas.length - questoes.length };
      if (!questoes.length && !pontos.length) return { ...r, erro: 'Li o arquivo, mas não achei questões completas nem pontos nele. Confira se cada questão tem pergunta, alternativas e resposta.' };
      return r;
    } catch {
      if (/^[[{]\s*["{[\]]/.test(t)) return { ...nada, erro: 'Esse JSON está incompleto ou com alguma vírgula fora do lugar.' };
    }
  }
  if (alvo === 'pontos') return { ...nada, pontos: [...new Set(t.split(/\r?\n/).map(limpaPonto).filter(Boolean))] };
  // planilha: precisa do cabeçalho com pergunta e resposta
  const linhas = linhasCSV(t);
  const cab = (linhas[0] ?? []).map(sem);
  if (cab.some((h) => K.q.includes(h)) && cab.some((h) => K.c.includes(h))) {
    const lidas = linhas.slice(1).map((r) => doObjeto(Object.fromEntries(cab.map((h, i) => [h, r[i] ?? '']))));
    const questoes = lidas.filter((x): x is Questao => !!x);
    return { questoes, pontos: [], ignoradas: lidas.length - questoes.length, ...(questoes.length ? {} : { erro: 'Achei o cabeçalho, mas nenhuma linha com pergunta, alternativas e resposta.' }) };
  }
  const r = doTexto(t);
  return { ...nada, ...r, ...(r.questoes.length ? {} : { erro: 'Não achei questões completas. Cada uma precisa da pergunta, das alternativas A), B)... e de uma linha "Gabarito: B".' }) };
}

/** pedido pronto para colar no Claude junto com o material dela */
export const pedido = (tema: string, alvo: 'questoes' | 'pontos') =>
  alvo === 'questoes'
    ? `Com base no material que vou enviar, monte questões de residência sobre "${tema}". Responda só com um JSON neste formato, sem nenhum texto em volta:\n{"questoes":[{"pergunta":"...","alternativas":["...","...","...","..."],"resposta":"B","comentario":"por que a B é a certa e o erro das outras","ponto":"assunto em poucas palavras"}]}`
    : `Com base no material que vou enviar, liste de 6 a 10 pontos que não podem faltar numa explicação de 1 minuto sobre "${tema}". Responda só com os pontos, um por linha, cada um com até 5 palavras.`;

export const EXEMPLO = {
  questoes: '1) Escreva aqui a pergunta\nA) primeira opção\nB) segunda opção\nC) terceira opção\nD) quarta opção\nGabarito: B\nComentário: por que é a B\nAssunto: nome do ponto',
  pontos: 'Primeiro ponto\nSegundo ponto\nTerceiro ponto',
};
