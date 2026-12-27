import { GoalParty } from './components/GoalParty';
import { toKey } from './logic/dates';
import { EventWatcher, PreviewBar } from './components/EventDecor';
import { BackupReminder } from './components/BackupReminder';
import { platformKind } from './platform/platform';
import React from 'react';
import { MotionConfig, AnimatePresence, motion } from 'framer-motion';
import { StoreProvider, useStore } from './data/store';
import { UIProvider, useUI, type Page } from './components/ui';
import { Icon } from './components/Icon';
import { TopicSheet } from './components/TopicSheet';
import { RewardWatcher } from './components/useRewards';
import { TodoNote } from './components/TodoNote';
import { Trilha } from './pages/Trilha';
import { Evolucao } from './pages/Evolucao';
import { Configuracoes } from './pages/Configuracoes';
import { Simulados } from './pages/Simulados';
import { Painel } from './pages/Painel';
import { Quarto } from './pages/Quarto';
import { Flashcards } from './pages/Flashcards';
import { Agenda } from './pages/Agenda';
import { Revisoes } from './pages/Revisoes';
import { Biblioteca } from './pages/Biblioteca';
import { setDemo } from './data/repo';
import { useActiveEvents } from './components/EventDecor';
import { PlanInstaller } from './r1/PlanInstaller';

import R1 from './r1/R1Page';
import { Hoje } from './pages/Hoje';

// 5 abas; cada uma junta páginas parecidas em subabas
const SECTIONS: { id: string; label: string; icon: string; pages: [Page, string][] }[] = [
  { id: 'hoje', label: 'Hoje', icon: 'sparkle', pages: [['hoje', 'Hoje']] },
  { id: 'plano', label: 'Plano', icon: 'trilha', pages: [['r1', 'Jornada R1'], ['trilha', 'Trilha'], ['agenda', 'Agenda']] },
  { id: 'biblioteca', label: 'Biblioteca', icon: 'biblioteca', pages: [['biblioteca', 'Temas'], ['flashcards', 'Flashcards'], ['revisoes', 'Revisões']] },
  { id: 'simulados', label: 'Simulados', icon: 'simulados', pages: [['simulados', 'Simulados']] },
  { id: 'eu', label: 'Eu', icon: 'heart', pages: [['quarto', 'Quarto'], ['evolucao', 'Jardim'], ['painel', 'Números'], ['config', 'Ajustes']] },
];
const sectionOf = (p: Page) => SECTIONS.find((x) => x.pages.some(([id]) => id === p)) ?? SECTIONS[0];
const LAST_KEY = 'yasr1-last-sub';
const lastSub = (id: string): Page | null => {
  try { return (JSON.parse(localStorage.getItem(LAST_KEY) ?? '{}') as Record<string, Page>)[id] ?? null; } catch { return null; }
};
const keepSub = (id: string, p: Page) => {
  try { localStorage.setItem(LAST_KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(LAST_KEY) ?? '{}'), [id]: p })); } catch { /* ok */ }
};

function Sidebar() {
  const { page, go } = useUI();
  const cur = sectionOf(page);
  return (
    <nav className="sidebar" aria-label="Navegação principal">
      <div className="logo" aria-label="Yas R1">
        <span className="logo-yas" aria-hidden="true">
          {['Y', 'a', 's'].map((ch, i) => <span key={i} className="logo-ch" style={{ animationDelay: `${0.15 + i * 0.09}s` }}>{ch}</span>)}
        </span>
        <span className="logo-r1" aria-hidden="true">
          <span className="logo-r1-txt">R1</span>
          <i className="logo-r1-spark s1">✦</i>
          <i className="logo-r1-spark s2">✦</i>
        </span>
      </div>
      <ul className="nav nav-5">
        {SECTIONS.map((n) => {
          const on = cur.id === n.id;
          return (
            <li key={n.id}>
              <button
                className={`nav-item ${on ? 'is-active' : ''}`}
                onClick={() => go(on ? n.pages[0][0] : lastSub(n.id) ?? n.pages[0][0])}
                aria-label={n.label}
                title={n.label}
                aria-current={on ? 'page' : undefined}
              >
                {on && <motion.span layoutId="nav-pill" className="nav-pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                <Icon name={n.icon} size={20} />
                <span className="nav-label">{n.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function SubTabs() {
  const { page, go } = useUI();
  const sec = sectionOf(page);
  React.useEffect(() => keepSub(sec.id, page), [sec.id, page]);
  if (sec.pages.length < 2) return null;
  return (
    <div className="subtabs" role="tablist" aria-label={sec.label}>
      {sec.pages.map(([id, label]) => (
        <button key={id} role="tab" aria-selected={page === id} className={page === id ? 'is-on' : ''} onClick={() => go(id)}>
          {page === id && <motion.span layoutId="sub-pill" className="subtab-pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

function Banners() {
  const { mode, error, clearError } = useStore();
  return (
    <>
      {mode === 'demo' && (
        <div className="banner banner-demo" role="status">
          <span>
            <strong>Modo demonstração.</strong> Tudo aqui é fictício e nada é salvo. Seus dados continuam guardados.
          </span>
          <button className="btn btn-sm btn-dark" onClick={() => { setDemo(false); location.reload(); }}>
            Voltar para meus dados
          </button>
        </div>
      )}
      {mode === 'local' && (
        <div className="banner banner-local" role="status">
          {platformKind() === 'local'
            ? 'Este Yas R1 está salvando só neste navegador. Exporte backups com frequência (Configurações → Dados).'
            : 'O banco do app não respondeu nesta janela, então as alterações estão sendo salvas só neste navegador. Recarregue a página para sincronizar.'}
        </div>
      )}
      {error && (
        <div className="banner banner-error" role="alert">
          <span>{error}</span>
          <button className="btn btn-sm btn-quiet" onClick={clearError}>Ok</button>
        </div>
      )}
    </>
  );
}

function Main() {
  const { page } = useUI();
  const { ready, mode } = useStore();
  const { data } = useStore();
  const rm = data.settings.reducedMotion;
  React.useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', rm === 'on' || (rm === 'system' && matchMedia('(prefers-reduced-motion: reduce)').matches));
  }, [rm]);
  // Halloween e Natal trocam a paleta do app inteiro enquanto durarem (some sozinho depois)
  // missões de simulado ligadas: concluem sozinhas quando o simulado é registrado / a correção é finalizada
  const { saveMission } = useStore();
  React.useEffect(() => {
    if (!ready || mode === 'loading') return;
    for (const m of data.missions) {
      if (m.kind !== 'simulado' || !m.simuladoId) continue;
      const sim = data.simulados.find((x) => x.id === m.simuladoId);
      const act = m.activities[0];
      if (!sim || !act || act.done) continue;
      const when = m.simTask === 'corrigir' ? sim.correctionDoneAt : sim.date;
      if (when && when <= toKey(new Date())) saveMission({ ...m, activities: m.activities.map((a, i) => (i === 0 ? { ...a, done: true, doneAt: when } : a)) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, mode, data.missions, data.simulados]);
  // conserto único: atividades de missão concluídas sem tempo ganham a duração prevista (antes ficavam fora das horas)
  const { saveSession } = useStore();
  React.useEffect(() => {
    if (!ready || mode === 'loading' || mode === 'demo') return;
    try {
      if (localStorage.getItem('yasr1-fix-mission-min') === '1') return;
      for (const s of data.sessions) {
        if (s.minutes || !s.missionId || !s.activityId) continue;
        const a = data.missions.find((m) => m.id === s.missionId)?.activities.find((x) => x.id === s.activityId);
        if (a?.plannedMinutes) saveSession({ ...s, minutes: a.plannedMinutes });
      }
      localStorage.setItem('yasr1-fix-mission-min', '1');
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, mode]);
  const ev = useActiveEvents();
  const season = ev.seasonal?.theme === 'halloween' ? 'halloween' : ev.seasonal?.theme === 'natal' ? 'natal' : null;
  React.useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle('pal-halloween', season === 'halloween');
    html.classList.toggle('pal-natal', season === 'natal');
  }, [season]);

  return (
    <MotionConfig reducedMotion={rm === 'on' ? 'always' : rm === 'off' ? 'never' : 'user'}>
      <div className="app">
        <GoalParty />
        <Sidebar />
        <main className="main">
          <Banners />
          {!ready || mode === 'loading' ? (
            <div className="loading">
              <span className="loading-dot" />
              <span className="loading-dot" />
              <span className="loading-dot" />
              <span className="sr-only">Carregando seus estudos</span>
            </div>
          ) : (
            <>
            <SubTabs />
            <AnimatePresence mode="wait">
              <motion.div
                key={page}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
              >
                {page === 'trilha' && <Trilha />}
                {page === 'hoje' && <Hoje />}
                {page === 'r1' && <R1 />}
                {page === 'evolucao' && <Evolucao />}
                {page === 'biblioteca' && <Biblioteca />}
                {page === 'agenda' && <Agenda />}
                {page === 'revisoes' && <Revisoes />}
                {page === 'simulados' && <Simulados />}
                {page === 'painel' && <Painel />}
                {page === 'quarto' && <Quarto />}
                {page === 'flashcards' && <Flashcards />}
                {page === 'config' && <Configuracoes />}
              </motion.div>
            </AnimatePresence>
            </>
          )}
        </main>
        {page === 'hoje' && ready && mode !== 'loading' && <TodoNote />}
      </div>
      <TopicSheet />
      <RewardWatcher />
      <PlanInstaller />
      <EventWatcher />
      <BackupReminder />
      <PreviewBar />
    </MotionConfig>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <UIProvider>
        <Main />
      </UIProvider>
    </StoreProvider>
  );
}
