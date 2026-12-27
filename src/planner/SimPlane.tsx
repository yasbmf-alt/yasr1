// Dia de simulado: na primeira vez que ela abre o app no dia, um aviãozinho
// atravessa o céu puxando a faixa e fica paradinho lá em cima, balançando ao
// vento, até ela marcar que fez.
import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../data/store';
import { useUI } from '../components/ui';
import { today } from '../logic/dates';
import { missionProgress } from '../logic/progress';
import { play } from '../logic/sound';
import { dayInfo } from './day';

const SEEN = 'yasr1-plane-seen';

export function SimPlane() {
  const { data, snapshot, saveSettings } = useStore();
  const ui = useUI();
  const t = today();
  const info = useMemo(() => dayInfo(data, t), [data, t]);
  const simDone = info.missions.some((m) => m.kind === 'simulado' && missionProgress(m).complete) || data.simulados.some((s) => s.date === t);
  const show = info.simulado && !info.mark.simDone && !simDone;
  const [first] = useState(() => {
    try { return localStorage.getItem(SEEN) !== t; } catch { return false; }
  });
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const mark = () => {
    setOpen(false);
    setLeaving(true);
    play('mission');
    setTimeout(() => {
      const all = { ...(snapshot().settings.dayMarks ?? {}) };
      all[t] = { ...(all[t] ?? {}), simDone: true };
      saveSettings({ dayMarks: all });
      setLeaving(false);
      ui.toast('Simulado feito! Que orgulho ✈️💛', 'diva');
    }, 1300);
  };
  if (!show && !leaving) return null;
  return (
    <div className="sp-sky">
      <motion.div
        className="sp-fly"
        initial={first ? { x: '110vw', y: 14 } : false}
        animate={leaving ? { x: '-130vw', y: -40 } : { x: 0, y: 0 }}
        transition={leaving ? { duration: 1.3, ease: 'easeIn' } : { duration: 3.2, ease: [0.2, 0.7, 0.3, 1] }}
        onAnimationComplete={() => { try { localStorage.setItem(SEEN, t); } catch { /* ignore */ } }}
      >
        <button className="sp-plane-btn" onClick={() => { play('pop'); setOpen((v) => !v); }} aria-label="Dia de simulado">
          <svg className="sp-plane" viewBox="0 0 92 52" aria-hidden="true">
            <path d="M6 30c0-6 8-10 24-10h34c10 0 20 4 22 9 1 3-2 6-8 6H22C12 35 6 34 6 30z" fill="var(--azul)" />
            <path d="M40 22l-12-16h9l20 16z" fill="var(--rosa-medio)" />
            <path d="M44 33l-10 15h8l18-15z" fill="var(--rosa)" />
            <path d="M8 29l-6-13h7l9 11z" fill="var(--rosa-medio)" />
            <circle cx="70" cy="26" r="3.4" fill="var(--azul-claro)" /><circle cx="60" cy="26" r="3.4" fill="var(--azul-claro)" /><circle cx="50" cy="26" r="3.4" fill="var(--azul-claro)" />
            <rect x="85" y="21" width="4" height="16" rx="2" fill="var(--lima)" className="sp-prop" />
          </svg>
          <span className="sp-rope" aria-hidden="true" />
          <span className="sp-banner"><span>dia de simulado</span></span>
        </button>
      </motion.div>
      <AnimatePresence>
        {open && (
          <motion.div className="sp-pop" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <span>Hoje é dia de simulado 📝</span>
            <button className="btn btn-primary btn-sm" onClick={() => { setOpen(false); ui.go('simulados'); }}>Ir para o simulado</button>
            <button className="btn btn-secondary btn-sm" onClick={mark}>Já fiz ✓</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
