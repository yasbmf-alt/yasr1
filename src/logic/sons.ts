// Sons gravados (papel, lápis, cartas, carimbo...). Todos de bancos CC0.
// Vêm num arquivo só, baixado no primeiro toque; até lá, o app usa os sons antigos.
import { audioCtx, soundState } from './sound';

export type Som =
  | 'folha1' | 'folha2' | 'folha3' | 'abre' | 'fecha' | 'lapis' | 'lapis2' | 'borracha' | 'bolha' | 'bolhona' | 'bolhas'
  | 'carta1' | 'carta2' | 'carta3' | 'embaralha' | 'leque' | 'impressora' | 'rasga' | 'amassa' | 'carimbo' | 'mesa'
  | 'festa' | 'brilho' | 'brilhao' | 'magia' | 'confete' | 'coracao' | 'respira' | 'puf' | 'tesoura' | 'metal' | 'spray'
  | 'luva' | 'faca' | 'passaro' | 'folhas' | 'porta' | 'sino' | 'cachorro' | 'gotas' | 'mola' | 'estoura' | 'madeira'
  | 'neve' | 'aviao' | 'vento' | 'tique' | 'pizza2' | 'aplauso' | 'chime';

const buf = new Map<string, AudioBuffer>();
const ultimo = new Map<string, number>();
let carga: Promise<void> | null = null;

export const somPronto = () => buf.size > 0;

export function carregaSons() {
  const a = audioCtx();
  if (!a || carga) return;
  carga = import('../assets/mz/sons.json')
    .then(async (m) => {
      for (const [k, b64] of Object.entries(m.default as Record<string, string>)) {
        const bin = atob(b64);
        const u = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
        // forma antiga (com função): a única que o Safari mais velho entende
        a.decodeAudioData(u.buffer, (x) => buf.set(k, x), () => undefined);
      }
    })
    .catch(() => { carga = null; }); // sem internet: tenta de novo no próximo toque
}

if (typeof window !== 'undefined') {
  const go = () => {
    if (soundState().enabled) carregaSons();
    if (carga) ['pointerdown', 'keydown'].forEach((e) => window.removeEventListener(e, go, true));
  };
  ['pointerdown', 'keydown'].forEach((e) => window.addEventListener(e, go, true));
}

/** toca uma gravação: volume, velocidade (tom) e atraso em segundos */
export function som(k: Som, v = 0.7, r = 1, q = 0) {
  const { enabled, volume } = soundState();
  if (!enabled || volume <= 0) return;
  const a = audioCtx();
  const b = buf.get(k);
  if (!a) return;
  if (!b) return carregaSons();
  const n = performance.now();
  if (!q && n - (ultimo.get(k) ?? 0) < 45) return;
  ultimo.set(k, n);
  const s = a.createBufferSource();
  const g = a.createGain();
  s.buffer = b;
  s.playbackRate.value = r * (0.965 + Math.random() * 0.07); // nunca sai igualzinho
  g.gain.value = v * Math.min(1.4, volume / 0.7);
  s.connect(g).connect(a.destination);
  s.start(a.currentTime + q);
}

let vez = 0;
export const papel = () => som((['folha1', 'folha2', 'folha3'] as const)[vez++ % 3], 0.75);
export const festa = () => { som('festa', 0.75); som('confete', 0.35); };
