// Peças do visual novo (Missão R1, flashcards, simulados): cores, movimento e telas.
// As classes ficam em src/mz.css, sempre dentro de .mz, para não mexer no resto do app.
import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { fromKey } from '../logic/dates';
import type { Area } from '../types';
import { som, type Som } from '../logic/sons';

export type CSS = React.CSSProperties;
export const vars = (o: Record<string, string | number>): CSS => Object.fromEntries(Object.entries(o).map(([k, v]) => [`--${k}`, v])) as CSS;

export interface MzArea { id: Area; n: string; nn: string; ic: string; c: string; b: string; k: string; cp: string }
export const MA: MzArea[] = [
  { id: 'go', n: 'GO', nn: 'Ginecologia e Obstetrícia', ic: 'f:female-reproductive-system', c: '#eadff7', b: '#fadfe9', k: '#6a4a9c', cp: '#ee9fcf' },
  { id: 'clinica', n: 'Clínica', nn: 'Clínica Médica', ic: 'f:heart-organ', c: '#fcdfe1', b: '#fde8da', k: '#a83c4d', cp: '#f59a9c' },
  { id: 'cirurgia', n: 'Cirurgia', nn: 'Cirurgia', ic: 'f:general-surgery', c: '#d8eefa', b: '#e3e6fa', k: '#2b6a9c', cp: '#93c4f0' },
  { id: 'preventiva', n: 'Preventiva', nn: 'Saúde Coletiva', ic: 'casa', c: '#dfecd8', b: '#f1f4d9', k: '#3f6a33', cp: '#a2d29d' },
  { id: 'pediatria', n: 'Pediatria', nn: 'Pediatria', ic: 'l:rabbit', c: '#fdf0c4', b: '#dcecff', k: '#8f5a2f', cp: '#f4d26c' },
];
export const MGERAL: MzArea = { id: 'geral', n: 'Geral', nn: 'Outros temas', ic: 'l:heart', c: '#ffe3dc', b: '#fff3b0', k: '#9c4a32', cp: '#ffaeb1' };
export const areaMz = (id: Area) => MA.find((a) => a.id === id) ?? MGERAL;

export const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const diaLongo = (k: string) => `${DIA[fromKey(k).getDay()]}, ${Number(k.slice(8))} de ${MES[Number(k.slice(5, 7)) - 1]}`;
export const dm = (k: string) => `${k.slice(8, 10)}/${k.slice(5, 7)}`;
export const pct = (v: number) => Math.round(v * 100);

// ── Movimento ─────────────────────────────────────────────────
export const calmo = () => document.documentElement.classList.contains('reduce-motion');

/** entrada elástica; nada acontece com movimento reduzido */
export function ini(e: Element | null | undefined, k: Keyframe[], o: KeyframeAnimationOptions = {}) {
  if (!e || calmo()) return;
  return e.animate(k, { easing: 'cubic-bezier(.3,1.4,.5,1)', duration: 500, fill: 'backwards', ...o });
}
/** repete uma animação de classe a cada toque */
export function mexe(e: Element | null | undefined, c: string) {
  if (!e || calmo()) return;
  e.classList.remove(c);
  e.getBoundingClientRect();
  e.classList.add(c);
}
export function conta(e: Element, ate: number, suf = '') {
  if (calmo()) { e.textContent = ate + suf; return; }
  const t0 = performance.now();
  const f = (t: number) => {
    const p = Math.min(1, Math.max(0, (t - t0) / 750));
    e.textContent = Math.round(ate * (1 - Math.pow(1 - p, 3))) + suf;
    if (p < 1) requestAnimationFrame(f);
  };
  f(t0);
}
export function confete(x = window.innerWidth / 2, y = window.innerHeight / 2) {
  if (calmo()) return;
  for (let i = 0; i < 44; i++) {
    const e = document.createElement('i');
    e.className = 'mz-cf';
    e.style.cssText = `left:${x}px;top:${y}px;background:${['#f8c9f1', '#d9ee76', '#cfe4ff', '#fff3b0', '#b79ae6', '#f38cb8'][i % 6]}`;
    document.body.append(e);
    const a = Math.random() * 6.3;
    const d = 80 + Math.random() * 180;
    e.animate(
      [{ transform: 'none' }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 120}px) rotate(300deg)`, offset: 0.45 }, { transform: `translate(${Math.cos(a) * d * 1.2}px,${window.innerHeight * 0.7}px) rotate(900deg)`, opacity: 0 }],
      { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.5,1)' },
    ).onfinish = () => e.remove();
  }
}

// de onde veio o último toque: a ficha cresce a partir dali
let origem: DOMRect | null = null;
if (typeof document !== 'undefined')
  document.addEventListener('click', (e) => {
    const b = (e.target as Element | null)?.closest?.('button');
    origem = b ? b.getBoundingClientRect() : null;
  }, true);
export const ultimaOrigem = () => origem;

/** jeito de cada órgão se mexer, e o som que faz ao toque */
export const vida = (k: string) =>
  /heart-organ|cardiogram|l:heart|blood-pressure/.test(k) ? 'bate' : /lung|respir|asthma|pneum|tb|wind/.test(k) ? 'resp'
    : /pregnant|baby|fetus|footprints|obstet|milk/.test(k) ? 'nana' : /eye|brain|neuro|mental|head/.test(k) ? 'pisca'
      : /drop|blood-bag|intraven|kidney|nephro/.test(k) ? 'pinga' : 'danca';
const SOM_VIDA: Record<string, [Som, number, number?]> = {
  bate: ['coracao', 0.8], resp: ['respira', 0.5], nana: ['coracao', 0.55, 1.75], pisca: ['brilho', 0.45], pinga: ['gotas', 0.6], danca: ['bolhas', 0.45],
};
export const somVida = (k: string) => som(...SOM_VIDA[vida(k)]);

// ── Telas por cima ────────────────────────────────────────────
let abertas = 0;
const pilha: symbol[] = [];
/** trava a rolagem do fundo e fecha com Esc (só a tela de cima) */
export function useTela(aberta: boolean, fechar: () => void) {
  const f = React.useRef(fechar);
  f.current = fechar;
  useEffect(() => {
    if (!aberta) return;
    const eu = Symbol();
    pilha.push(eu);
    if (!abertas++) document.body.style.overflow = 'hidden';
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && pilha[pilha.length - 1] === eu) f.current(); };
    window.addEventListener('keydown', k);
    return () => {
      pilha.splice(pilha.indexOf(eu), 1);
      if (!--abertas) document.body.style.overflow = '';
      window.removeEventListener('keydown', k);
    };
  }, [aberta]);
}
export const Porta = ({ children }: { children: React.ReactNode }) => createPortal(<div className="mz">{children}</div>, document.body);

export function Anel({ p, r = 34, w = 9, c = '#f38cb8', f = '#f3e6f0' }: { p: number; r?: number; w?: number; c?: string; f?: string }) {
  const l = 2 * Math.PI * r;
  const s = 2 * (r + w / 2);
  return (
    <svg viewBox={`0 0 ${s} ${s}`} aria-hidden="true">
      <circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke={f} strokeWidth={w} />
      {p > 0 && <circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeDasharray={`${Math.min(1, p) * l} ${l}`} />}
    </svg>
  );
}

const TRACO: Record<string, React.ReactNode> = {
  fone: <><path d="M4 15v-2.5a8 8 0 0 1 16 0V15" /><rect x="3" y="14" width="4.5" height="6.5" rx="2" /><rect x="16.5" y="14" width="4.5" height="6.5" rx="2" /></>,
  gabarito: <><rect x="4" y="3" width="16" height="18" rx="3.5" /><circle cx="9" cy="9" r="1.7" fill="currentColor" /><circle cx="15" cy="9" r="1.7" /><circle cx="9" cy="15" r="1.7" /><circle cx="15" cy="15" r="1.7" fill="currentColor" /></>,
  balao: <><path d="M5 4h14a2.500 2.500 0 0 1 2.500 2.500v7A2.500 2.500 0 0 1 19 16h-7l-5 4.500V16H5a2.500 2.500 0 0 1-2.500-2.500v-7A2.500 2.500 0 0 1 5 4z" /><path d="M7.500 10h.01M12 10h.01M16.500 10h.01" strokeWidth="2.800" /></>,
  questoes: <><path d="M13 3.500H7A2.500 2.500 0 0 0 4.500 6v12A2.500 2.500 0 0 0 7 20.500h9a2.500 2.500 0 0 0 2.500-2.500" /><path d="M8.500 9h4M8.500 13h2M20 6l-6.500 7-.5 2.500 2.500-.5L22 8z" /></>,
  importar: <><path d="M12 15V4M7.500 8.500 12 4l4.500 4.500" /><path d="M4 14.500V18a2.500 2.500 0 0 0 2.500 2.500h11A2.500 2.500 0 0 0 20 18v-3.500" /></>,
  cadeado: <><rect x="5" y="10.500" width="14" height="10" rx="2.500" /><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500" /></>,
  lapis: <path d="M4 20l1-4.500L16.500 4a2.100 2.100 0 0 1 3 3L8 18.500z" />,
  lupa: <><circle cx="11" cy="11" r="6.500" /><path d="m16 16 4.500 4.500" /></>,
};
export const Traco = ({ n, s = 24 }: { n: keyof typeof TRACO | string; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{TRACO[n]}</svg>
);

/** troca de dois lados (ex.: PSU-MG / INEP) */
export function Troca({ a, b, v, on }: { a: string; b: string; v: 0 | 1; on: (v: 0 | 1) => void }) {
  return (
    <div className={`tg ${v ? 'b' : ''}`}>
      <i />
      <button className={v ? '' : 'on'} aria-pressed={!v} onClick={() => on(0)}>{a}</button>
      <button className={v ? 'on' : ''} aria-pressed={!!v} onClick={() => on(1)}>{b}</button>
    </div>
  );
}
