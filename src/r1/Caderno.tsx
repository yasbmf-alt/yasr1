// Os PDFs de um tema (cadernos dela), abertos da Missão R1 ou do planner.
import React, { useState } from 'react';
import { useStore } from '../data/store';
import { BookPdfs } from '../components/BookPdfs';
import { Modal } from '../components/ui';
import { newTopic, THEMES, themeByKey, topicOfTheme, type PlanTheme } from './plano';

// tema raro: os que mais caem (os ~20% do topo no PSU)
const RARE_MIN = THEMES.map((t) => t.p).sort((a, b) => b - a)[Math.floor(THEMES.length * 0.2)] ?? 99;
export const isRare = (t: PlanTheme) => t.p >= RARE_MIN && t.p > 0;

/** o tema (da biblioteca) ligado a um tema do plano; cria se ainda não existe */
export function useEnsureTopic() {
  const { snapshot, saveTopic } = useStore();
  return (k: string) => {
    const th = themeByKey.get(k)!;
    const cur = topicOfTheme(snapshot().topics, k);
    if (cur) return cur;
    const tp = newTopic(th);
    saveTopic(tp);
    return tp;
  };
}

export function Caderno({ k, onClose }: { k: string | null; onClose: () => void }) {
  const { data } = useStore();
  const ensure = useEnsureTopic();
  const [id, setId] = useState<string | null>(null);
  React.useEffect(() => { setId(k ? ensure(k).id : null); }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  const topic = id ? data.topics.find((x) => x.id === id) : undefined;
  return (
    <Modal open={!!k} onClose={onClose} title={k ? `📒 ${themeByKey.get(k)!.n}` : ''}>
      {topic && <BookPdfs topic={topic} />}
    </Modal>
  );
}
