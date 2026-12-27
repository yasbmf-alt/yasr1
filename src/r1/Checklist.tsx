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
