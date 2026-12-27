// Hoje: a página que abre o app. Diz exatamente o que fazer no dia: metas de horas e
// questões, a carta do dia do plano, os erros que voltam, revisões, flashcards e agenda.
import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from '../data/store';
import { Modal, useUI } from '../components/ui';
import { Icon } from '../components/Icon';
import { SessionEditor } from '../components/SessionForm';
import { StreakFlame } from '../components/StreakFlame';
import { DEFAULT_GOAL, dayStudyMinutes, fmtHM } from '../components/HoursJar';
import { greeting } from '../logic/messages';
import { fmtShort, today } from '../logic/dates';
import { topicStats } from '../logic/progress';
import { countDue } from '../logic/flashQueue';
import { occurrences, eventTitle, eventType } from '../logic/agenda';
import { dueErrors, markErr, ROUND_LABEL, type ErrItem } from '../logic/erros';
import { play } from '../logic/sound';
import { burst } from '../logic/fx';
import { HojeCard } from '../r1/R1Page';
import type { ActivityType } from '../types';

const DEFAULT_Q = 60;

export function Hoje() {
  const { data, saveSettings } = useStore();
  const ui = useUI();
  const t = today();
  const [reg, setReg] = useState<{ topic?: string; type: ActivityType; err?: ErrItem } | null>(null);
  const [allErr, setAllErr] = useState(false);

  const mins = dayStudyMinutes(data.sessions, data.simulados, t);
  const goal = data.settings.dailyGoalMinutes ?? DEFAULT_GOAL;
  const qs = data.sessions.filter((s) => s.date === t && s.questions);
  const qDone = qs.reduce((a, s) => a + (s.questions ?? 0), 0);
  const qRight = qs.reduce((a, s) => a + (s.correct ?? 0), 0);
  const qGoal = data.settings.dailyQuestions ?? DEFAULT_Q;

  const errs = useMemo(() => dueErrors(data, t), [data, t]);
  const reviews = useMemo(
    () => data.topics.map((tp) => ({ tp, st: topicStats(tp, data.sessions) })).filter((x) => x.st.sessions.length && x.st.nextReview && x.st.nextReview <= t).slice(0, 6),
    [data.topics, data.sessions, t],
  );
  const due = countDue(data.cards);
  const agenda = occurrences(data.events, t, t).filter((o) => o.date === t).sort((a, b) => a.ev.start.localeCompare(b.ev.start));

  const editGoal = () => {
    const v = window.prompt('Meta de questões por dia:', String(qGoal));
    const n = Number(v);
    if (v != null && n > 0 && n < 1000) saveSettings({ dailyQuestions: Math.round(n) });
  };
  const doneErr = (it: ErrItem, e?: React.MouseEvent) => {
    saveSettings({ errDone: markErr(data.settings.errDone ?? {}, it, t) });
    play('check');
    if (e) burst(e, 'brilho', 8);
  };
  const shownErr = allErr ? errs : errs.slice(0, 4);

  return (
    <div className="page hoje">
      <header className="hoje-head">
        <div>
          <p className="hoje-date">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>{greeting()}, Yasmim!</h1>
        </div>
        <StreakFlame />
      </header>

      <section className="hoje-goals">
        <Goal icon="⏱️" label="estudo hoje" value={fmtHM(mins)} goal={fmtHM(goal)} pct={mins / goal} color="var(--azul)" />
        <Goal icon="✍️" label="questões hoje" value={String(qDone)} goal={String(qGoal)} pct={qDone / qGoal} color="var(--rosa-medio)" sub={qDone ? `${Math.round((qRight / qDone) * 100)}% de acerto` : undefined} onEdit={editGoal} />
        <button className="btn btn-primary hoje-reg" onClick={() => { play('pop'); setReg({ type: 'questoes' }); }}><Icon name="plus" size={18} /> Registrar questões</button>
      </section>

      <HojeCard />

      <section className="hoje-box hoje-err">
        <h2>🔁 Erros que voltaram {errs.length > 0 && <span className="hoje-n">{errs.length}</span>}</h2>
        {errs.length === 0 ? (
          <p className="muted">Nenhum erro para refazer hoje. Cada questão errada que você registrar volta aqui depois de 1, 7 e 30 dias. 💛</p>
        ) : (
          <ul className="hoje-list">
            {shownErr.map((it) => (
              <li key={`${it.id}:${it.round}`}>
                <div className="hoje-li-main">
                  <b>Refazer {it.wrong} {it.wrong === 1 ? 'erro' : 'erros'} · {it.label}</b>
                  <small>{it.source} de {fmtShort(it.from)} · <span className={`r${it.round}`}>{ROUND_LABEL[it.round]}</span></small>
                </div>
                <button className="btn btn-quiet btn-sm" onClick={() => setReg({ topic: it.topicId ?? undefined, type: 'questoes', err: it })}>Registrar</button>
                <button className="hoje-ok" onClick={(e) => doneErr(it, e)} aria-label="Já refiz"><Icon name="check" size={18} /></button>
              </li>
            ))}
          </ul>
        )}
        {errs.length > 4 && <button className="btn btn-quiet btn-sm" onClick={() => setAllErr(!allErr)}>{allErr ? 'Mostrar menos' : `Ver todos os ${errs.length}`}</button>}
      </section>

      <div className="hoje-row">
        <section className="hoje-box">
          <h2>🃏 Flashcards</h2>
          <p className="hoje-big"><b>{due}</b> {due === 1 ? 'cartão para revisar' : 'cartões para revisar'}</p>
          <button className="btn btn-secondary" onClick={() => ui.go('flashcards')}>Estudar flashcards</button>
        </section>
        <section className="hoje-box">
          <h2>📚 Revisões de temas</h2>
          {reviews.length === 0 ? <p className="muted">Nenhum tema pedindo revisão hoje.</p> : (
            <ul className="hoje-chips">
              {reviews.map(({ tp }) => <li key={tp.id}><button onClick={() => setReg({ topic: tp.id, type: 'revisao' })}>{tp.name}</button></li>)}
            </ul>
          )}
        </section>
      </div>

      <section className="hoje-box">
        <h2>📅 Agenda de hoje <button className="btn btn-quiet btn-sm hoje-more" onClick={() => ui.go('agenda')}>abrir agenda</button></h2>
        {agenda.length === 0 ? <p className="muted">Nada marcado para hoje.</p> : (
          <ul className="hoje-ag">
            {agenda.map((o) => {
              const ty = eventType(o.ev.type);
              return <li key={o.ev.id + o.date} style={{ ['--c' as string]: ty.color, ['--k' as string]: ty.ink }}><span>{o.ev.start}</span><b>{eventTitle(o.ev, data)}</b></li>;
            })}
          </ul>
        )}
      </section>

      <Modal open={!!reg} onClose={() => setReg(null)} title={reg?.type === 'revisao' ? 'Registrar revisão' : 'Registrar questões'}>
        {reg && (
          <SessionEditor
            presetTopic={reg.topic}
            presetType={reg.type}
            onDone={() => setReg(null)}
            onSaved={() => { if (reg.err) doneErr(reg.err); }}
          />
        )}
      </Modal>
    </div>
  );
}

function Goal({ icon, label, value, goal, pct, color, sub, onEdit }: { icon: string; label: string; value: string; goal: string; pct: number; color: string; sub?: string; onEdit?: () => void }) {
  const p = Math.max(0, Math.min(1, pct || 0));
  return (
    <div className={`hoje-goal ${p >= 1 ? 'is-done' : ''}`} style={{ ['--g' as string]: color }}>
      <span className="hoje-goal-i" aria-hidden="true">{p >= 1 ? '🏆' : icon}</span>
      <div className="hoje-goal-t">
        <b>{value}<small> / {goal}</small></b>
        <span>{label}{sub ? ` · ${sub}` : ''}</span>
        <span className="hoje-goal-bar"><motion.i initial={{ width: 0 }} animate={{ width: `${p * 100}%` }} transition={{ duration: 0.6 }} /></span>
      </div>
      {onEdit && <button className="hoje-goal-e" onClick={onEdit} aria-label="Mudar a meta">✎</button>}
    </div>
  );
}
