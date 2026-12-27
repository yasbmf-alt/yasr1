// Leitor de PDF dentro do app: abre o caderno do livrinho sem baixar de novo.
// Na primeira vez o arquivo vem da nuvem e fica guardado no aparelho (Cache Storage);
// depois abre na hora, até sem internet. As páginas são desenhadas com o pdf.js.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { resolveAssetUrl } from '../platform/platform';
import { Icon } from './Icon';
import { Checklist } from '../r1/Checklist';
import { play } from '../logic/sound';
import type { PlanTheme } from '../r1/plano';

const CACHE = 'yas-cadernos-v1';
const key = (assetId: string) => `/__cadernos__/${encodeURIComponent(assetId)}`;

/** o PDF guardado no aparelho, ou baixado da nuvem (e guardado) */
export async function pdfBytes(assetId: string, onProgress?: (p: number) => void): Promise<ArrayBuffer> {
  try {
    const c = await caches.open(CACHE);
    const hit = await c.match(key(assetId));
    if (hit) return await hit.arrayBuffer();
  } catch { /* sem Cache Storage: baixa sempre */ }
  // modo demonstração: o arquivo fica só na memória desta aba
  const url = assetId.startsWith('blob:') ? assetId : await resolveAssetUrl(assetId);
  if (!url) throw new Error('sem endereço');
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  const total = Number(r.headers.get('content-length')) || 0;
  let buf: ArrayBuffer;
  if (r.body && total && onProgress) {
    const reader = r.body.getReader(); const parts: Uint8Array[] = []; let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; onProgress(got / total); }
    const all = new Uint8Array(got); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
    buf = all.buffer;
  } else buf = await r.arrayBuffer();
  try { const c = await caches.open(CACHE); await c.put(key(assetId), new Response(buf.slice(0), { headers: { 'content-type': 'application/pdf' } })); } catch { /* ok */ }
  return buf;
}
export async function isPdfCached(assetId: string) {
  try { return !!(await (await caches.open(CACHE)).match(key(assetId))); } catch { return false; }
}
export async function forgetPdf(assetId: string) {
  try { await (await caches.open(CACHE)).delete(key(assetId)); } catch { /* ok */ }
}

type PdfDoc = { numPages: number; getPage: (n: number) => Promise<any>; destroy: () => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
let lib: Promise<any> | null = null; // eslint-disable-line @typescript-eslint/no-explicit-any
const pdfjs = () => (lib ??= Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')]).then(([m, w]) => {
  m.GlobalWorkerOptions.workerSrc = w.default;
  return m;
}));

function Page({ doc, n, width, onVisible }: { doc: PdfDoc; n: number; width: number; onVisible: (n: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(1.414);
  const drawn = useRef(false);
  const vis = useRef(onVisible); vis.current = onVisible;
  useEffect(() => {
    const el = box.current; if (!el) return undefined;
    // desenha só quando chega perto da tela; avisa a página atual quando ela está no meio
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting && !drawn.current) { drawn.current = true; void draw(); } }, { rootMargin: '800px 0px' });
    const mid = new IntersectionObserver(([e]) => { if (e.isIntersecting) vis.current(n); }, { rootMargin: '-45% 0px -45% 0px' });
    near.observe(el); mid.observe(el);
    return () => { near.disconnect(); mid.disconnect(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const draw = async () => {
    const page = await doc.getPage(n);
    const v1 = page.getViewport({ scale: 1 });
    setRatio(v1.height / v1.width);
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const vp = page.getViewport({ scale: (width / v1.width) * dpr });
    const c = cv.current; if (!c) return;
    c.width = vp.width; c.height = vp.height;
    await page.render({ canvasContext: c.getContext('2d')!, viewport: vp }).promise;
  };
  return (
    <div className="pdf-page" ref={box} style={{ width, height: width * ratio }} data-page={n}>
      <canvas ref={cv} style={{ width: '100%', height: '100%' }} />
      <span className="pdf-page-n">{n}</span>
    </div>
  );
}

export function PdfReader({ assetId, name, startPage = 1, onClose, theme }: { assetId: string; name: string; startPage?: number; onClose: (lastPage: number) => void; theme?: PlanTheme }) {
  const [side, setSide] = useState(false);
  const wide = typeof window !== 'undefined' && window.innerWidth >= 1000;
  const [doc, setDoc] = useState<PdfDoc | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [prog, setProg] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [cur, setCur] = useState(startPage);
  const wrap = useRef<HTMLDivElement>(null);
  const [vw, setVw] = useState(() => Math.min(window.innerWidth, 900));
  useEffect(() => {
    const r = () => setVw(Math.min(window.innerWidth, 900));
    window.addEventListener('resize', r);
    document.body.style.overflow = 'hidden';
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', k);
    return () => { window.removeEventListener('resize', r); window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let alive = true; let d: PdfDoc | null = null;
    void (async () => {
      try {
        const buf = await pdfBytes(assetId, (p) => alive && setProg(p));
        const m = await pdfjs();
        d = await m.getDocument({ data: new Uint8Array(buf) }).promise;
        if (alive) setDoc(d);
      } catch {
        if (alive) setErr('Não consegui abrir esse PDF agora. Confira a internet e tente de novo.');
      }
    })();
    return () => { alive = false; d?.destroy(); };
  }, [assetId]);
  // volta para a página em que você parou
  useEffect(() => {
    if (!doc || startPage <= 1) return;
    const t = window.setTimeout(() => wrap.current?.querySelector(`[data-page="${startPage}"]`)?.scrollIntoView({ block: 'start' }), 120);
    return () => window.clearTimeout(t);
  }, [doc]); // eslint-disable-line react-hooks/exhaustive-deps
  const seen = (n: number) => setCur(n);
  const curRef = useRef(cur); curRef.current = cur;
  const close = () => onClose(curRef.current);
  const width = Math.round(((wide && side ? vw - 340 : vw) - 24) * zoom);

  return createPortal(
    <motion.div className="pdf-reader" initial={{ opacity: 0 }} animate={{ opacity: 1 }} role="dialog" aria-label={name}>
      <header className="pdf-bar">
        <button className="icon-btn" onClick={close} aria-label="Fechar"><Icon name="close" size={20} /></button>
        <b className="pdf-title">{name}</b>
        {doc && <span className="pdf-count">{cur}/{doc.numPages}</span>}
        {theme && <button className={`icon-btn pdf-ck-btn ${side ? 'is-on' : ''}`} onClick={() => { play('page'); setSide(!side); }} aria-pressed={side}>✓ <span>Checklist</span></button>}
        <button className="icon-btn" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)))} aria-label="Diminuir">−</button>
        <button className="icon-btn" onClick={() => setZoom((z) => Math.min(2.6, +(z + 0.2).toFixed(1)))} aria-label="Aumentar">+</button>
      </header>
      <div className={`pdf-body ${wide && side ? 'is-split' : ''}`}>
      <div className="pdf-scroll" ref={wrap}>
        {err && <p className="pdf-msg">{err}</p>}
        {!doc && !err && <p className="pdf-msg">Abrindo o caderno… {prog ? `${Math.round(prog * 100)}%` : ''}</p>}
        {doc && (
          <div className="pdf-pages">
            {Array.from({ length: doc.numPages }, (_, i) => <Page key={`${i}-${width}`} doc={doc} n={i + 1} width={width} onVisible={seen} />)}
            {theme && <div className="pdf-page pdf-ck-page" style={{ width }}><CkPage theme={theme} /></div>}
          </div>
        )}
      </div>
      <AnimatePresence>
        {theme && side && (
          <motion.aside className="pdf-ck" initial={wide ? { x: 40, opacity: 0 } : { rotateY: -90, opacity: 0 }} animate={{ x: 0, rotateY: 0, opacity: 1 }} exit={wide ? { x: 40, opacity: 0 } : { rotateY: 90, opacity: 0 }} transition={{ duration: 0.3 }} style={{ transformOrigin: 'left center' }}>
            <CkPage theme={theme} />
          </motion.aside>
        )}
      </AnimatePresence>
      </div>
    </motion.div>,
    document.body,
  );
}

/** a página do checklist: fica ao lado do PDF (ou vira a página no celular) */
function CkPage({ theme }: { theme: PlanTheme }) {
  return (
    <div className="pdf-ck-in">
      <p className="pdf-ck-ey">checklist · o que cai</p>
      <h3>{theme.n}</h3>
      <Checklist theme={theme} />
    </div>
  );
}
