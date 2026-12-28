// A ficha de um tema: números, checklist, testes e atalhos. Cresce a partir do lugar tocado.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore } from '../data/store';
import { useUI } from '../components/ui';
import { today } from '../logic/dates';
import { som } from '../logic/sons';
import alvo from '../assets/mz/alvo.webp';
import estrela from '../assets/mz/estrela.webp';
import { MedwayButton, useMarcar } from './Checklist';
import { useEstudo } from './estudo';
import { RANK, type Dia } from './dias';
import { Anel, calmo, dm, ini, mexe, pct, Porta, somVida, ultimaOrigem, useTela, vars, vida } from './mz';
import { PlanIcon } from './PlanIcon';
import { Testar } from './Testar';
import { specOf, themeByKey, THEMES, type ThemeRow } from './plano';

export function Ficha({ k, row, dia, onClose, onCaderno }: { k: string; row: ThemeRow; dia?: Dia; onClose: () => void; onCaderno: (k: string) => void }) {
  const { data } = useStore();
  const ui = useUI();
  const t = themeByKey.get(k)!;
  const sp = specOf.get(t.e)!;
  const { est, muda } = useEstudo(k);
  const { on, marca, cupom } = useMarcar(t, () => onClose());
  const [agora, setAgora] = useState<string | null>(null);
  const folha = useRef<HTMLDivElement>(null);
  const icone = useRef<HTMLButtonElement>(null);
  const fecha = () => { som('carta2', 0.5); onClose(); };
  useTela(true, fecha);

  useLayoutEffect(() => {
    som('carta1', 0.7);
    const b = folha.current;
    if (!b || calmo()) return;
    const v = ultimaOrigem();
    const q = b.getBoundingClientRect();
    const o = { duration: 430, easing: 'cubic-bezier(.25,1.15,.4,1)' };
    if (v && v.width) b.animate([{ transform: `translate(${v.left + v.width / 2 - q.left - q.width / 2}px,${v.top + v.height / 2 - q.top - q.height / 2}px) scale(${v.width / q.width},${v.height / q.height})`, opacity: 0.3 }, { transform: 'none', opacity: 1 }], o);
    else b.animate([{ transform: 'translateY(100%)' }, {}], o);
    ini(icone.current, [{ transform: 'scale(0) rotate(-90deg)' }, {}], { delay: 200, duration: 600 });
    b.querySelectorAll('.fg > div').forEach((e, i) => ini(e, [{ transform: 'scale(.7)', opacity: 0 }, {}], { delay: 180 + i * 60 }));
    b.querySelectorAll('.it').forEach((e, i) => ini(e, [{ transform: 'translateX(50px)', opacity: 0 }, {}], { delay: 260 + i * 50 }));
  }, []);
  useEffect(() => { if (!agora) return; const id = setTimeout(() => setAgora(null), 600); return () => clearTimeout(id); }, [agora]);

  const r = RANK.get(k)!;
  const faixa = 5 - Math.ceil(r / (THEMES.length / 5));
  const acc = row.questions ? row.correct / row.questions : 0;
  const decks = data.decks.filter((d) => row.topic && d.topicId === row.topic.id);
  const nf = data.cards.filter((c) => decks.some((d) => d.id === c.deckId)).length;
  const extra = (est.sexta ?? []).filter((x) => !t.it.includes(x));
  const missao = dia?.m ?? data.missions.find((m) => row.topic && m.topicId === row.topic.id)?.id;
  const quando = dia?.d;
  return (
    <>
      <Porta>
        <div className="fi on" onClick={(e) => { if (e.target === e.currentTarget) fecha(); }}>
          <div ref={folha} role="dialog" aria-modal="true" aria-label={t.n} style={{ ...vars({ c: sp.c, k: sp.k }), animation: 'none' }}>
            <div className="fhz">
              <button className="x" onClick={fecha} aria-label="Fechar">✕</button>
              <h2>{t.n}</h2>
              <button ref={icone} className={`cir bigz vv ${vida(t.ic)}`} aria-label="Tocar no ícone" onClick={(e) => { somVida(t.ic); mexe(e.currentTarget, 'pula'); }}><PlanIcon name={t.ic} size={52} /></button>
              <div className="ps"><span>{t.e}</span>{quando && <span>{quando === today() ? 'Hoje' : `Dia ${dm(quando)}`}</span>}</div>
              <div className="fg">
                <div>Questões no PSU<br /><b>{t.p}</b><img src={alvo} alt="" /></div>
                <div>Ranking<br /><b>{r}º</b> de {THEMES.length}<div className="brs">{[7, 10, 14, 19, 25].map((h, i) => <i key={h} className={i === faixa ? 'a' : ''} style={{ height: h }} />)}</div></div>
                <div className="ac"><span className="an"><Anel p={acc} c="#b7d32f" />{row.questions ? `${pct(acc)}%` : '—'}</span><span>Seu acerto<br /><b>{row.correct}/{row.questions}</b></span></div>
                <div>Questões no INEP<br /><b>{t.i}</b><img src={estrela} alt="" /></div>
              </div>
            </div>
            <div className="ft"><h2>Checklist do tema</h2><span>{on.size} de {t.it.length}</span></div>
            {t.it.map((x) => (
              <button key={x} role="checkbox" aria-checked={on.has(x)} className={`it ${on.has(x) ? 'ok' : ''} ${agora === x ? 'agora' : ''}`} onClick={() => { if (marca(x)) setAgora(x); }}>
                <span><i>✓</i>{x}</span>{est.sexta?.includes(x) && <em className="sx">sexta</em>}
              </button>
            ))}
            {extra.length > 0 && (
              <>
                <h2 style={{ margin: '14px 2px 8px' }}>Para a sexta</h2>
                <div className="pts" style={{ marginBottom: 6 }}>{extra.map((x) => <button key={x} title="Tocar para tirar" onClick={() => { som('lapis', 0.9); muda((e) => ({ sexta: (e.sexta ?? []).filter((y) => y !== x) })); }}>{x}</button>)}</div>
              </>
            )}
            <h2 style={{ margin: '20px 2px 0' }}>Testar este tema</h2>
            <Testar k={k} onOuvir={onClose} />
            <button className="bt" style={{ marginTop: 12 }} onClick={() => { onClose(); if (row.topic && nf) ui.studyDeck(`tema:${row.topic.id}`); else ui.studyDeck(`importar:${k}`); }}>{nf ? 'Fazer os flashes deste tema' : 'Importar flashes deste tema'}</button>
            <div className="ata">
              <MedwayButton theme={t} className="ch" />
              <button className="ch" onClick={() => { onClose(); ui.openCaderno(k); }}>Abrir no caderno</button>
              <button className="ch" onClick={() => onCaderno(k)}>Cadernos em PDF{row.topic?.pdfs?.length ? ` (${row.topic.pdfs.length})` : ''}</button>
              {missao && <button className="ch" onClick={() => { onClose(); ui.openMission(missao); }}>Abrir missão</button>}
              {row.topic && <button className="ch" onClick={() => { onClose(); ui.openTopic(row.topic!.id); }}>Histórico do tema</button>}
            </div>
          </div>
        </div>
      </Porta>
      {cupom}
    </>
  );
}
