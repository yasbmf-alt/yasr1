// Checklist "o que cai" de um tema do plano. Fica guardado no próprio tema,
// então é o mesmo na aba R1 e dentro da missão.
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../data/store';
import { Icon } from '../components/Icon';
import { burst } from '../logic/fx';
import { play } from '../logic/sound';
import { checkedOf, newTopic, planRows, specOf, themeByKey, topicOfTheme, TOTAL_PSU, type PlanTheme } from './plano';
import { today } from '../logic/dates';

export function Checklist({ theme }: { theme: PlanTheme }) {
  const { data, snapshot, saveTopic } = useStore();
  const topic = topicOfTheme(data.topics, theme.k);
  const on = new Set(checkedOf(theme, topic));
  const [receipt, setReceipt] = useState(false);

  const toggle = (item: string, e: React.MouseEvent) => {
    // lê a versão mais nova do tema: toques seguidos não se atropelam
    const cur = topicOfTheme(snapshot().topics, theme.k) ?? newTopic(theme);
    const had = cur.checks?.includes(item);
    const checks = had ? (cur.checks ?? []).filter((x) => x !== item) : [...(cur.checks ?? []), item];
    saveTopic({ ...cur, checks });
    if (had) play('uncheck');
    else {
      const full = theme.it.every((x) => checks.includes(x));
      play(full ? 'check' : 'pop');
      burst(e, full ? 'confete' : 'brilho', full ? 16 : 5);
      if (full) setTimeout(() => setReceipt(true), 450);
    }
  };

  return (
    <>
    <Receipt theme={theme} open={receipt} onClose={() => setReceipt(false)} />
    <ul className="r1-checks">
      {theme.it.map((x) => (
        <li key={x}>
          <button type="button" role="checkbox" aria-checked={on.has(x)} className={`r1-check ${on.has(x) ? 'is-on' : ''}`} onClick={(e) => toggle(x, e)}>
            <span className="r1-box">{on.has(x) && <Icon name="check" size={12} />}</span>
            <span>{x}</span>
          </button>
        </li>
      ))}
    </ul>
    </>
  );
}

const RARE_MIN = [...themeByKey.values()].map((t) => t.p).sort((a, b) => b - a)[Math.floor(themeByKey.size * 0.2)] ?? 99;
const RANK = new Map([...themeByKey.values()].sort((a, b) => b.p - a.p || b.i - a.i).map((t, i) => [t.k, i + 1]));

/** cupom que sai da impressora quando ela completa o checklist de um tema */
function Receipt({ theme, open, onClose }: { theme: PlanTheme; open: boolean; onClose: () => void }) {
  const { data } = useStore();
  const row = open ? planRows(data).find((r) => r.t.k === theme.k) : undefined;
  const sp = specOf.get(theme.e);
  React.useEffect(() => {
    if (!open) return;
    play('paper');
    const id = setTimeout(() => play('check'), 1700);
    return () => clearTimeout(id);
  }, [open]);
  const d = today();
  const lines: [string, string][] = [
    ...theme.it.map((x) => [`✓ ${x}`, `${theme.p >= RARE_MIN && theme.p > 0 ? 20 : 10} pts`] as [string, string]),
  ];
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="rc-over" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <div className="rc-wrap" onClick={(e) => e.stopPropagation()}>
            <div className="rc-printer"><span className="rc-led" /><span className="rc-slot" /></div>
            <div className="rc-clip">
              <motion.div className="rc-paper" initial={{ y: '-100%' }} animate={{ y: 0 }} exit={{ y: '-100%' }} transition={{ duration: 1.4, ease: [0.3, 0.6, 0.4, 1] }} style={{ ['--k' as string]: sp?.k }}>
                <p className="rc-brand">Yas R1</p>
                <p className="rc-sub">Cupom do tema · {d.split('-').reverse().join('/')}</p>
                <h3>{theme.n}</h3>
                <p className="rc-sub">{theme.e}</p>
                <hr />
                {lines.map(([a, b]) => <div key={a} className="rc-row"><span>{a}</span><span>{b}</span></div>)}
                <hr />
                <div className="rc-row"><span>Cai no PSU</span><span>{theme.p} questões</span></div>
                <div className="rc-row"><span>Peso na prova</span><span>{((theme.p / TOTAL_PSU) * 100).toFixed(1).replace('.', ',')}%</span></div>
                <div className="rc-row"><span>Ranking</span><span>{RANK.get(theme.k)}º de {themeByKey.size}</span></div>
                {row && row.questions > 0 && <div className="rc-row"><span>Suas questões</span><span>{row.correct}/{row.questions}</span></div>}
                <hr />
                <div className="rc-row rc-total"><span>Checklist</span><span>{theme.it.length}/{theme.it.length}</span></div>
                <span className="rc-bar" aria-hidden="true" />
                <p className="rc-thanks">obrigada pela preferência, futura R1 💗</p>
                <motion.span className="rc-stamp" initial={{ scale: 2.4, opacity: 0, rotate: -35 }} animate={{ scale: 1, opacity: 1, rotate: -12 }} transition={{ delay: 1.6, type: 'spring', stiffness: 320, damping: 14 }}>
                  COMPLETO ✓
                </motion.span>
              </motion.div>
            </div>
            <button className="rc-close" onClick={onClose}>Guardar cupom</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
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
