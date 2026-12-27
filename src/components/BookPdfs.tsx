// Cadernos do livrinho: os PDFs que você cria para cada tema, guardados na nuvem
// e abertos dentro do app (sem baixar toda vez).
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../data/store';
import { useUI } from './ui';
import { Icon } from './Icon';
import { uploadFile } from '../platform/platform';
import { isDemoOn } from '../data/repo';
import { forgetPdf, isPdfCached, pdfBytes, PdfReader } from './PdfReader';
import { play } from '../logic/sound';
import { uid } from '../logic/dates';
import type { Topic, TopicPdf } from '../types';
import { themeByKey } from '../r1/plano';

const CORES = ['#F8C9F1', '#CFE4FF', '#D9EE76', '#FFF3B0', '#E9D8FF', '#FFAEB1'];
const tamanho = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export function BookPdfs({ topic }: { topic: Topic }) {
  const { saveTopic, snapshot } = useStore();
  const ui = useUI();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [lendo, setLendo] = useState<TopicPdf | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [guardados, setGuardados] = useState<Record<string, boolean>>({});
  const pdfs = topic.pdfs ?? [];
  // sempre grava em cima da versão mais nova do tema
  const salvar = (f: (lista: TopicPdf[]) => TopicPdf[]) => {
    const t = snapshot().topics.find((x) => x.id === topic.id) ?? topic;
    saveTopic({ ...t, pdfs: f(t.pdfs ?? []) });
  };
  useEffect(() => {
    let alive = true;
    void Promise.all(pdfs.map(async (p) => [p.id, await isPdfCached(p.assetId)] as const)).then((r) => alive && setGuardados(Object.fromEntries(r)));
    return () => { alive = false; };
  }, [pdfs.length, lendo]); // eslint-disable-line react-hooks/exhaustive-deps

  const enviar = async (files: FileList | null) => {
    if (!files?.length) return;
    const lista = [...files].filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
    if (!lista.length) { ui.toast('Escolha um arquivo PDF.', 'erro'); return; }
    let n = 0;
    for (const f of lista) {
      setBusy(`Guardando ${f.name}…`);
      const r = isDemoOn() ? { id: URL.createObjectURL(f) } : await uploadFile(f, 'doc', f.name);
      if ('error' in r) { ui.toast(r.error, 'erro'); continue; }
      const pdf: TopicPdf = { id: uid(), name: f.name.replace(/\.pdf$/i, ''), assetId: r.id, size: f.size, addedAt: new Date().toISOString(), color: CORES[(pdfs.length + n) % CORES.length] };
      salvar((l) => [...l, pdf]);
      // já deixa guardado no aparelho para abrir na hora
      void pdfBytes(r.id).catch(() => undefined);
      n++;
    }
    setBusy(null);
    if (n) { play('flip'); ui.toast(n > 1 ? `${n} cadernos guardados no livrinho.` : 'Caderno guardado no livrinho. 📒'); }
  };

  const renomear = (p: TopicPdf) => {
    const v = nome.trim();
    if (v && v !== p.name) salvar((l) => l.map((x) => (x.id === p.id ? { ...x, name: v } : x)));
    setEditando(null);
  };

  return (
    <div className="bp">
      <div className="bp-head">
        <b>Cadernos</b>
        <button className="btn btn-primary btn-sm" onClick={() => input.current?.click()} disabled={!!busy}><Icon name="plus" size={16} /> PDF</button>
        <input ref={input} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => { void enviar(e.target.files); e.target.value = ''; }} />
      </div>
      {busy && <p className="busy-line" role="status"><span className="save-spin" aria-hidden="true" /> {busy}</p>}
      {pdfs.length === 0 && !busy ? (
        <button className="bp-empty" onClick={() => input.current?.click()}>
          <span aria-hidden="true">📒</span>
          <b>Guarde aqui os PDFs deste tema</b>
          <small>resumos, mapas, cadernos do GoodNotes… abrem aqui mesmo, sem baixar</small>
        </button>
      ) : (
        <ul className="bp-list">
          <AnimatePresence initial={false}>
            {pdfs.map((p) => (
              <motion.li key={p.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9 }}>
                <button className="bp-nb" style={{ ['--nb' as string]: p.color ?? CORES[0] }} onClick={() => { play('page'); setLendo(p); }} aria-label={`Abrir ${p.name}`}>
                  <span className="bp-nb-spine" aria-hidden="true" />
                  <span className="bp-nb-label">{p.name}</span>
                  {p.lastPage && p.lastPage > 1 && <span className="bp-nb-mark" title={`Você parou na página ${p.lastPage}`}>p. {p.lastPage}</span>}
                </button>
                <div className="bp-info">
                  {editando === p.id ? (
                    <input className="bp-rename" autoFocus value={nome} onChange={(e) => setNome(e.target.value)} onBlur={() => renomear(p)} onKeyDown={(e) => { if (e.key === 'Enter') renomear(p); if (e.key === 'Escape') setEditando(null); }} aria-label="Nome do caderno" />
                  ) : (
                    <b onDoubleClick={() => { setEditando(p.id); setNome(p.name); }}>{p.name}</b>
                  )}
                  <small>{tamanho(p.size)} · {new Date(p.addedAt).toLocaleDateString('pt-BR')}{guardados[p.id] ? ' · no aparelho ✓' : ''}</small>
                  <div className="bp-acts">
                    <button className="btn btn-quiet btn-sm" onClick={() => { setEditando(p.id); setNome(p.name); }}>Renomear</button>
                    <button className="btn btn-quiet btn-sm" onClick={() => salvar((l) => l.map((x) => (x.id === p.id ? { ...x, color: CORES[(CORES.indexOf(x.color ?? '') + 1) % CORES.length] } : x)))}>Cor</button>
                    <button className="btn btn-ghost-danger btn-sm" onClick={() => {
                      if (!window.confirm(`Tirar “${p.name}” deste livrinho?`)) return;
                      salvar((l) => l.filter((x) => x.id !== p.id)); void forgetPdf(p.assetId);
                    }}>Tirar</button>
                  </div>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      {lendo && (
        <PdfReader
          assetId={lendo.assetId}
          name={lendo.name}
          startPage={lendo.lastPage ?? 1}
          theme={topic.r1 ? themeByKey.get(topic.r1) : undefined}
          onClose={(pg) => { if (pg !== lendo.lastPage) salvar((l) => l.map((x) => (x.id === lendo.id ? { ...x, lastPage: pg } : x))); setLendo(null); }}
        />
      )}
    </div>
  );
}
