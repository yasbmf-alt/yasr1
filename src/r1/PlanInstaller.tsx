// Monta o Plano 2027 na trilha uma única vez, sozinho. Só roda depois de ler os
// dados de verdade do banco: com a cópia antiga do aparelho, poderia passar por
// cima do que já foi feito em outro lugar.
import { useEffect, useRef } from 'react';
import { useStore } from '../data/store';
import { useUI } from '../components/ui';
import { buildPlan, PLAN_VERSION } from './plano';

export function PlanInstaller() {
  const { data, ready, synced, mode, saveMany, saveSettings, snapshot } = useStore();
  const ui = useUI();
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current || !ready || !synced || mode === 'loading' || mode === 'demo') return;
    if (data.settings.r1Plan) return;
    ran.current = true;
    saveMany(buildPlan(snapshot()));
    saveSettings({ r1Plan: PLAN_VERSION });
    ui.toast('Seu plano 2027 já está na trilha ✨', 'diva');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, synced, mode, data.settings.r1Plan]);
  return null;
}
