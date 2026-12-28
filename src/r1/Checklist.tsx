// Checklist "o que cai" de um tema do plano. Fica guardado no próprio tema,
// então é o mesmo na aba R1 e dentro da missão.
import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../data/store';
import { Icon } from '../components/Icon';
import { burst } from '../logic/fx';
import { play } from '../logic/sound';
import { som } from '../logic/sons';
import { today } from '../logic/dates';
import { isRare } from './Caderno';
import { RANK } from './dias';
import { calmo, confete, ini, Porta, useTela, vars } from './mz';
import { checkedOf, newTopic, planRows, specOf, THEMES, topicOfTheme, type PlanTheme } from './plano';

/** marca itens do checklist; ao completar o tema, imprime o cupom (renderize `cupom` onde usar) */
export function useMarcar(theme: PlanTheme, aoGuardar?: () => void) {
  const { data, snapshot, saveTopic } = useStore();
  const on = new Set(checkedOf(theme, topicOfTheme(data.topics, theme.k)));
  const [aberto, setAberto] = useState(false);
  /** devolve true quando acabou de marcar */
  const marca = (item: string) => {
    // lê a versão mais nova do tema: toques seguidos não se atropelam
    const cur = topicOfTheme(snapshot().topics, theme.k) ?? newTopic(theme);
    const had = !!cur.checks?.includes(item);
    const checks = had ? (cur.checks ?? []).filter((x) => x !== item) : [...(cur.checks ?? []), item];
    saveTopic({ ...cur, checks });
    if (had) som('borracha', 0.5);
    else {
      som('lapis', 1);
      som('bolhona', 0.5, 0.8 + checks.length * 0.07, 0.13);
      if (theme.it.every((x) => checks.includes(x))) { som('magia', 0.5, 1, 0.2); setTimeout(() => setAberto(true), 650); }
    }
    return !had;
  };
  return { on, marca, cupom: aberto ? <Cupom theme={theme} onClose={() => { setAberto(false); aoGuardar?.(); }} /> : null };
}

export function Checklist({ theme }: { theme: PlanTheme }) {
  const { on, marca, cupom } = useMarcar(theme);
  return (
    <>
      {cupom}
      <ul className="r1-checks">
        {theme.it.map((x) => (
          <li key={x}>
            <button type="button" role="checkbox" aria-checked={on.has(x)} className={`r1-check ${on.has(x) ? 'is-on' : ''}`} onClick={(e) => { const el = e.currentTarget; if (marca(x)) burst(el, 'brilho', 5); }}>
              <span className="r1-box">{on.has(x) && <Icon name="check" size={12} />}</span>
              <span>{x}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** cupom que sai da impressora, ganha carimbo e vira aviãozinho quando ela guarda */
function Cupom({ theme, onClose }: { theme: PlanTheme; onClose: () => void }) {
  const { data } = useStore();
  const row = planRows(data).find((r) => r.t.k === theme.k);
  const papel = useRef<HTMLDivElement>(null);
  const saida = useRef<HTMLDivElement>(null);
  const indo = useRef(false);
  const guarda = () => {
    if (indo.current) return;
    indo.current = true;
    som('rasga', 0.8);
    const p = papel.current;
    if (!p || calmo()) return onClose();
    p.style.animation = 'none';
    if (saida.current) saida.current.style.overflow = 'visible';
    som('aviao', 0.6, 1, 0.42);
    const a = p.animate(
      [{}, { transform: 'translateY(22px) rotate(4deg)', offset: 0.25 }, { transform: 'translateY(40px) scale(.5,.25) rotate(-6deg)', offset: 0.6 }, { transform: 'translate(-34vw,70vh) scale(.08) rotate(-60deg)', opacity: 0.6 }],
      { duration: 850, easing: 'ease-in-out', fill: 'forwards' },
    );
    a.onfinish = () => { som('carimbo', 0.8); onClose(); };
  };
  useTela(true, guarda);
  useEffect(() => {
    if (calmo()) { som('carimbo', 0.9); return; }
    for (let i = 0; i < 5; i++) som('impressora', 0.5, 1.1, i * 0.33);
    const id = setTimeout(() => {
      som('carimbo', 1, 0.8);
      som('festa', 0.7, 1, 0.12);
      confete(window.innerWidth * 0.65, window.innerHeight * 0.7);
      ini(saida.current, [{ transform: 'translateY(9px)' }, { transform: 'translateY(-3px)' }, {}], { duration: 220 });
    }, 1980);
    return () => clearTimeout(id);
  }, []);
  const n = theme.it.length;
  const pt = isRare(theme) ? 20 : 10;
  return (
    <Porta>
      <div className="cu on" role="dialog" aria-modal="true" aria-label={`Cupom de ${theme.n}`} style={vars({ k: specOf.get(theme.e)?.k ?? '#2e4a7f' })}>
        <div className="im" />
        <div className="cl" ref={saida}>
          <div className="pa" ref={papel}>
            <h2>Yas R1</h2>
            <p style={{ justifyContent: 'center' }} className="mut">Cupom do tema, {today().split('-').reverse().join('/')}</p>
            <h2 style={{ color: 'var(--k)', fontSize: 20, marginTop: 8 }}>{theme.n}</h2>
            <hr />
            {theme.it.map((x) => <p key={x}><span>✓ {x}</span><b>{pt} pts</b></p>)}
            <hr />
            <p><span>Cai no PSU</span><b>{theme.p} questões</b></p>
            <p><span>Ranking</span><b>{RANK.get(theme.k)}º de {THEMES.length}</b></p>
            {row && row.questions > 0 && <p><span>Suas questões</span><b>{row.correct}/{row.questions}</b></p>}
            <p style={{ fontSize: 15 }}><b>Checklist</b><b>{n}/{n}</b></p>
            <i className="cb" />
            <p className="obg" style={{ display: 'block' }}>obrigada pela preferência, futura R1</p>
            <span className="cmpz">COMPLETO ✓</span>
          </div>
        </div>
        <button className="bt w" style={{ width: 'auto', padding: '0 26px', marginTop: 8, flex: 'none' }} onClick={guarda}>Guardar cupom</button>
      </div>
    </Porta>
  );
}

/** botão da aula na Medway: usa o link que ela colou, ou o do plano; sem link, pede um */
export function MedwayButton({ theme, className = 'btn btn-secondary' }: { theme: PlanTheme; className?: string }) {
  const { data, snapshot, saveTopic } = useStore();
  const topic = topicOfTheme(data.topics, theme.k);
  const url = topic?.aulaUrl || theme.md;
  const edit = () => {
    const v = window.prompt(`Link da aula de “${theme.n}” na Medway:`, url ?? '');
    if (v == null) return;
    const clean = v.trim();
    if (clean && !/^https?:\/\//i.test(clean)) { window.alert('Cole o link completo, começando com https://'); return; }
    const cur = topicOfTheme(snapshot().topics, theme.k) ?? newTopic(theme);
    saveTopic({ ...cur, aulaUrl: clean || undefined });
    play('pop');
  };
  if (!url) return <button type="button" className={className} onClick={edit}>🔗 Colar link da aula</button>;
  return (
    <span className="md-btn">
      <a className={className} href={url} target="_blank" rel="noopener noreferrer" onClick={() => play('pop')}>▶ Aula Medway</a>
      <button type="button" className="md-edit" onClick={edit} aria-label="Trocar o link da aula" title="Trocar o link da aula">✎</button>
    </span>
  );
}
