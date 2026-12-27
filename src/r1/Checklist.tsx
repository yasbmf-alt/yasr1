// Checklist "o que cai" de um tema do plano. Fica guardado no próprio tema,
// então é o mesmo na aba R1 e dentro da missão.
import React from 'react';
import { useStore } from '../data/store';
import { Icon } from '../components/Icon';
import { burst } from '../logic/fx';
import { play } from '../logic/sound';
import { checkedOf, newTopic, topicOfTheme, type PlanTheme } from './plano';

export function Checklist({ theme }: { theme: PlanTheme }) {
  const { data, snapshot, saveTopic } = useStore();
  const topic = topicOfTheme(data.topics, theme.k);
  const on = new Set(checkedOf(theme, topic));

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
    }
  };

  return (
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
  );
}
