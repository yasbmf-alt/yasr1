// Notas do app: o título da Missão R1, a estrada, a pauta do estudo e a música da semana.
import { audioCtx, soundState } from './sound';

export const INSTRUMENTOS = ['Caixinha', 'Piano', 'Marimba'] as const;
let inst = 0;
export const instAtual = () => inst;
export const setInst = (i: number) => { inst = i; };

let eco: DelayNode | null = null;
let saida: GainNode | null = null; // música da semana tocando

function prepara() {
  const a = audioCtx();
  if (!a || eco) return a;
  eco = a.createDelay(1);
  eco.delayTime.value = 0.23;
  const volta = a.createGain();
  const nivel = a.createGain();
  volta.gain.value = 0.3;
  nivel.gain.value = 0.4;
  eco.connect(volta).connect(eco);
  eco.connect(nivel).connect(a.destination);
  return a;
}

function osc(f: number, d: number, v: number, t: OscillatorType, q: number, at = 0.005) {
  const c = prepara();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  const n = c.currentTime + q;
  o.type = t;
  o.frequency.setValueAtTime(f, n);
  g.gain.setValueAtTime(0.0001, n);
  g.gain.linearRampToValueAtTime(v * Math.min(1.4, soundState().volume / 0.7), n + at);
  g.gain.exponentialRampToValueAtTime(0.0006, n + d);
  o.connect(g);
  g.connect(saida ?? c.destination);
  if (d > 0.15 && !saida && eco) g.connect(eco);
  o.start(n);
  o.stop(n + d + 0.05);
}

const ligado = () => {
  const s = soundState();
  return s.enabled && s.volume > 0;
};

export function nota(f: number, d = 0.5, v = 0.13, q = 0) {
  if (!ligado()) return;
  if (inst === 0) { osc(f * 2, d * 1.7, v * 0.8, 'sine', q); osc(f * 6, d * 0.4, v * 0.16, 'sine', q); }
  else if (inst === 1) { osc(f, d * 1.6, v, 'triangle', q); osc(f * 2, d, v * 0.3, 'sine', q); }
  else { osc(f, d * 0.55, v * 1.3, 'sine', q); osc(f * 4, 0.09, v * 0.5, 'sine', q); }
}

const ESCALA = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047];
/** nota i da escala (pentatônica com passagens: qualquer sequência soa bem) */
export const pn = (i: number) => ESCALA[Math.max(0, Math.min(10, Math.round(i)))];

const ACORDES = [[131, 165, 196], [196, 247, 294], [220, 262, 330], [175, 220, 262], [131, 165, 196], [175, 220, 262], [196, 247, 294]];

function bateria(q: number) {
  const c = audioCtx();
  if (!c) return;
  const n = (c.sampleRate * 0.05) | 0;
  const b = c.createBuffer(1, n, c.sampleRate);
  const a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2);
  const s = c.createBufferSource();
  const f = c.createBiquadFilter();
  const g = c.createGain();
  f.type = 'bandpass';
  f.frequency.value = 5200;
  g.gain.value = 0.09;
  s.buffer = b;
  s.connect(f).connect(g).connect(saida ?? c.destination);
  s.start(c.currentTime + q);
}

let timers: ReturnType<typeof setTimeout>[] = [];
export function paraSemana() {
  timers.forEach(clearTimeout);
  timers = [];
  const g = tocando;
  if (!g) return;
  tocando = null;
  g.gain.setTargetAtTime(0, g.context.currentTime, 0.05);
  setTimeout(() => g.disconnect(), 400);
}
let tocando: GainNode | null = null;

/** toca a semana: cada dia é um compasso; camadas = [melodia, baixo, acordes, bateria] */
export function tocaSemana(alturas: number[], camadas: boolean[], noDia: (i: number) => void, fim: () => void) {
  const c = prepara();
  if (!c || !ligado()) return false;
  paraSemana();
  const g = c.createGain();
  tocando = g;
  g.gain.value = 0.95;
  g.connect(c.destination);
  if (eco) g.connect(eco);
  saida = g;
  const B = 0.29;
  alturas.forEach((h, i) => {
    const t = 0.08 + i * 4 * B;
    if (camadas[0] && h) [h, h - 2, h + 1, h - 1].forEach((n, j) => { if (j !== 3 || h >= 4) nota(pn(n), 0.6, j ? 0.1 : 0.16, t + j * B); });
    if (camadas[1]) { osc(ACORDES[i][0] / 2, B * 1.9, 0.24, 'triangle', t); osc(ACORDES[i][2] / 2, B * 1.7, 0.17, 'triangle', t + 2 * B); }
    if (camadas[2]) ACORDES[i].forEach((f) => osc(f * 2, B * 3.8, 0.032, 'triangle', t, 0.09));
    if (camadas[3]) for (let j = 0; j < 4; j++) { bateria(t + j * B); if (j % 2 === 0) osc(82, 0.13, 0.2, 'sine', t + j * B); }
    timers.push(setTimeout(() => noDia(i), t * 1000));
  });
  if (camadas[0]) [4, 7, 10].forEach((n, j) => nota(pn(n), 1.2, 0.13, 0.08 + 28 * B + j * 0.09));
  saida = null;
  timers.push(setTimeout(() => { paraSemana(); fim(); }, (29.5 * B + 1.5) * 1000));
  return true;
}
