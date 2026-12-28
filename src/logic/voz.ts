// Leitura em voz alta dos cartões, com a voz do próprio aparelho.
export const temVoz = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

let vez = 0;
/** para de falar e cancela o que estava na fila; devolve a senha da próxima leitura */
export function cala() {
  vez++;
  if (temVoz()) window.speechSynthesis.cancel();
  return vez;
}
export const valendo = (z: number) => z === vez;
export const dorme = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** o iPhone só libera a voz dentro de um toque: chame isto no clique */
export function acordaVoz() {
  if (!temVoz()) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  window.speechSynthesis.speak(u);
}

const uma = (x: string) => new Promise<void>((r) => {
  const y = window.speechSynthesis;
  const u = new SpeechSynthesisUtterance(x);
  u.lang = 'pt-BR';
  const v = y.getVoices().find((k) => /pt.BR/i.test(k.lang));
  if (v) u.voice = v;
  const f = setTimeout(r, 4000 + x.length * 130);
  u.onend = u.onerror = () => { clearTimeout(f); r(); };
  y.speak(u);
});

/** lê em pedaços curtos: alguns navegadores cortam frases muito longas */
export async function fala(texto: string, z: number) {
  if (!temVoz()) return;
  const partes = texto.replace(/\s+/g, ' ').match(/[^.!?;:]+[.!?;:]*|[.!?;:]+/g) ?? [];
  const blocos: string[] = [];
  for (const p of partes) {
    const u = blocos[blocos.length - 1];
    if (u && u.length + p.length < 180) blocos[blocos.length - 1] = u + p;
    else blocos.push(p);
  }
  for (const b of blocos) { if (!valendo(z)) return; if (b.trim()) await uma(b.trim()); }
}
