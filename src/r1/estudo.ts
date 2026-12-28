// O que ela importou para cada tema e o que ficou para a revisão de sexta.
import { useStore } from '../data/store';
import type { TemaEstudo } from '../types';

export const estudoDe = (l: TemaEstudo[] | undefined, k: string): TemaEstudo => l?.find((x) => x.k === k) ?? { id: `est:${k}`, k };

export function useEstudo(k: string) {
  const { data, snapshot, saveEstudo } = useStore();
  return {
    est: estudoDe(data.estudo, k),
    // sempre parte da versão mais nova: toques seguidos não se atropelam
    muda: (f: (e: TemaEstudo) => Partial<TemaEstudo>) => {
      const e = estudoDe(snapshot().estudo, k);
      saveEstudo({ ...e, ...f(e) });
    },
  };
}
