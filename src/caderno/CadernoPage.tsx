// Aba Caderno: a capa mora na página; as folhas abrem por cima do app inteiro (ver motor.ts).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useUI } from '../components/ui';
import { useStore } from '../data/store';
import { papel, som } from '../logic/sons';
import { diasDoPlano } from '../r1/dias';
import { errosDe, estudoDe } from '../r1/estudo';
import raw from '../r1/icones.json';
import { calmo, MA, useTela, vars } from '../r1/mz';
import { PlanIcon } from '../r1/PlanIcon';
import { planRows, themeDate, THEMES } from '../r1/plano';
import './caderno.css';
import { limpaHtml, montaCaderno, type AreaCad, type Vivo } from './motor';

const TOM: Record<string, [string, string, string]> = {
  go: ['#f8c9f1', '#e9d8ff', '#6a4a9c'],
  clinica: ['#e9d8ff', '#cfe4ff', '#9a4a78'],
  cirurgia: ['#cfe4ff', '#dff3ee', '#3a639c'],
  preventiva: ['#d9ee76', '#fff3b0', '#55712f'],
  pediatria: ['#fff3b0', '#ffd9cc', '#8a671c'],
};
const AREAS: AreaCad[] = MA.map((a) => ({ id: a.id, nn: a.nn, ic: a.ic, c: TOM[a.id][0], b: TOM[a.id][1], k: TOM[a.id][2] }));

// a ordem das folhas não muda nunca: especialidades e temas na ordem em que aparecem no plano
const quando = (k: string) => themeDate.get(k) ?? '9';
const TEMAS = (() => {
  const esp = new Map<string, string>();
  for (const t of THEMES) { const c = `${t.a}|${t.e}`, d = quando(t.k); if (d < (esp.get(c) ?? '99')) esp.set(c, d); }
  return THEMES
    .map(({ k, n, a, e, p, ic }) => ({ k, n, a: a as string, e, p, ic }))
    .sort((x, y) => esp.get(`${x.a}|${x.e}`)!.localeCompare(esp.get(`${y.a}|${y.e}`)!) || x.e.localeCompare(y.e) || quando(x.k).localeCompare(quando(y.k)));
})();
const IC = raw as unknown as Record<string, [number, string]>;
const icone = (n: string, s: number) => (IC[n] ? `<svg width="${s}" height="${s}" viewBox="0 0 ${IC[n][0]} ${IC[n][0]}" aria-hidden="true">${IC[n][1]}</svg>` : '');

export default function CadernoPage() {
  const { data, snapshot, saveEstudo } = useStore();
  const ui = useUI();
  const [aberto, setAberto] = useState(false);
  const [virando, setVirando] = useState(false);
  const motor = useRef<ReturnType<typeof montaCaderno> | null>(null);

  const vivos = useMemo(() => {
    const rows = new Map(planRows(data).map((r) => [r.t.k, r]));
    const dias = new Map(diasDoPlano(data, rows).filter((d) => d.t).map((d) => [d.t!, d]));
    const est = new Map((data.estudo ?? []).map((e) => [e.k, e]));
    return new Map(TEMAS.map((t): [string, Vivo] => {
      const e = est.get(t.k), txt = e?.caderno ? limpaHtml(e.caderno) : '';
      const r = rows.get(t.k), d = dias.get(t.k);
      // ganha cor quando ela termina o tema, faz questões dele ou já escreveu alguma coisa
      return [t.k, { txt, ok: !!txt || !!d?.feito || !!r?.questions, d: d?.d ?? '', err: errosDe(e) }];
    }));
  }, [data]);

  useEffect(() => {
    const muda = (k: string, f: (e: ReturnType<typeof estudoDe>) => object) => { const e = estudoDe(snapshot().estudo, k); saveEstudo({ ...e, ...f(e) }); };
    const m = montaCaderno(AREAS, TEMAS, icone, new Map(vivos), {
      grava: (k, caderno) => muda(k, () => ({ caderno })),
      visto: (k, x) => muda(k, (e) => ({ visto: [...new Set([...(e.visto ?? []), x])] })),
      fechou: () => { setAberto(false); setVirando(false); },
    });
    motor.current = m;
    return () => { motor.current = null; m.desmonta(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { motor.current?.atualiza(new Map(vivos)); }, [vivos]);
  useTela(aberto, () => motor.current?.volta());

  const { pendingCaderno } = ui;
  useEffect(() => {
    if (!pendingCaderno || !motor.current) return;
    motor.current.abre(pendingCaderno);
    setAberto(true);
    ui.clearPendingCaderno();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingCaderno]);

  const abre = (f: () => void) => {
    if (virando) return;
    som('abre', 0.9);
    papel();
    setVirando(true);
    setTimeout(() => { if (!motor.current) return; f(); setAberto(true); }, calmo() ? 0 : 560);
  };
  const folhear = () => {
    if (![...vivos.values()].some((v) => v.txt)) return ui.toast('Escreva o resumo de pelo menos um tema primeiro.');
    abre(() => motor.current!.abreProva());
  };
  return (
    <div className="cdn">
      <div className="capa">
        <div className="liv">
          {AREAS.map((a, i) => <span key={a.id} className="ab" style={{ ...vars({ c: a.c }), top: `${14 + i * 15}%` }} />)}
          <div className="mio" />
          <button className={`cp ${virando ? 'abre' : ''}`} aria-label="Abrir o caderno de revisão rápida" onClick={() => abre(() => motor.current!.abre())}>
            <h1>Revisão <b>rápida</b></h1>
            <span className="fg"><PlanIcon name="f:heart-organ" size={200} /></span>
          </button>
        </div>
        <div className="cbt">
          <button className="bt" onClick={() => abre(() => motor.current!.abre())}>Abrir o caderno</button>
          <button className="bt w" onClick={folhear}>Folhear para a prova</button>
        </div>
      </div>
    </div>
  );
}
