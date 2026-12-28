// Vista em cards: a trilha semana por semana, como um cronograma pronto.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../data/store';
import { PlanIcon } from '../r1/PlanIcon';
import { checkedOf, R1_AREAS } from '../r1/plano';
import { fmtRange, today } from '../logic/dates';
import { missionProgress } from '../logic/progress';
import { play } from '../logic/sound';
import type { Area, Mission } from '../types';
import { cardLook } from './day';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function CardsView({ onOpen }: { onOpen: (id: string) => void }) {
  const { data } = useStore();
  const [q, setQ] = useState('');
  const [area, setArea] = useState<Area | null>(null);
  const t = today();
  const weeks = useMemo(() => {
    const chs = [...data.chapters].sort((a, b) => a.startDate.localeCompare(b.startDate));
    return chs.map((ch) => ({
      ch,
      ms: data.missions.filter((m) => m.chapterId === ch.id).sort((a, b) => (a.scheduledDate ?? '').localeCompare(b.scheduledDate ?? '') || a.order - b.order),
    })).filter((w) => w.ms.length);
  }, [data.chapters, data.missions]);
  const match = (m: Mission) => {
    const look = cardLook(m, data.topics);
    if (area && look.theme?.a !== area) return false;
    return !q.trim() || norm(`${look.title} ${look.chip}`).includes(norm(q.trim()));
  };
  const nowRef = useRef<HTMLElement>(null);
  useEffect(() => { nowRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, []);
  let n = 0;
  return (
    <div className="cv">
      <div className="cv-head">
        <div>
          <h2>Sua trilha pronta</h2>
          <p>Semana por semana</p>
        </div>
        <label className="cv-search">
          <span aria-hidden="true">🔎</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar tema" aria-label="Buscar tema" />
        </label>
      </div>
      <div className="cv-areas">
        <button className={!area ? 'is-on' : ''} onClick={() => setArea(null)}>Todas</button>
        {R1_AREAS.map((a) => (
          <button key={a.id} className={area === a.id ? 'is-on' : ''} style={{ ['--k' as string]: a.ink, ['--c' as string]: a.c }} onClick={() => { play('pop'); setArea(area === a.id ? null : a.id); }}>{a.short}</button>
        ))}
      </div>
      {weeks.map(({ ch, ms }) => {
        const list = ms.filter(match);
        n++;
        if (!list.length) return null;
        const isNow = ch.startDate <= t && ch.endDate >= t;
        const feitos = ms.filter((m) => missionProgress(m).complete).length;
        return (
          <section key={ch.id} className={`cv-week ${isNow ? 'is-now' : ''}`} ref={isNow ? nowRef : undefined}>
            <header>
              <span className="cv-wn">Semana {n}</span>
              <b>{ch.title.replace(/ · semana \d+$/, '')}</b>
              <span className="cv-wd">{fmtRange(ch.startDate, ch.endDate)}</span>
              {isNow && <em>Esta semana</em>}
              <span className="cv-wp" style={{ ['--p' as string]: `${(feitos / ms.length) * 100}%` }} title={`${feitos} de ${ms.length} feitos`}><i />{feitos}/{ms.length}</span>
            </header>
            <div className="cv-grid">
              {list.map((m) => <BigCard key={m.id} m={m} onOpen={() => onOpen(m.id)} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function BigCard({ m, onOpen }: { m: Mission; onOpen: () => void }) {
  const { data } = useStore();
  const look = cardLook(m, data.topics);
  const topic = m.topicId ? data.topics.find((x) => x.id === m.topicId) : undefined;
  const items = look.theme ? look.theme.it.length : m.activities.length;
  const got = look.theme ? checkedOf(look.theme, topic).length : m.activities.filter((a) => a.done).length;
  const done = missionProgress(m).complete;
  const t = today();
  const status = done ? 'FEITO ✓' : m.scheduledDate === t ? 'HOJE' : m.scheduledDate && m.scheduledDate < t ? 'LIBERADO' : 'AGENDADO';
  return (
    <button className={`cv-card ${done ? 'is-done' : ''} ${m.scheduledDate === t ? 'is-today' : ''}`} style={{ ['--c' as string]: look.c, ['--k' as string]: look.k }} onClick={() => { play('pop'); onOpen(); }}>
      <span className="cv-top">
        {look.num && <span className="num">{String(look.num).padStart(2, '0')}</span>}
          <span className="cv-dots">{Array.from({ length: Math.min(items, 10) }, (_, i) => <i key={i} className={i < Math.round((got / Math.max(1, items)) * Math.min(items, 10)) ? 'on' : ''} />)}</span>
      </span>
      <b>{look.title}</b>
      <span className="chip">{look.chipIcon && <PlanIcon name={look.chipIcon} size={13} />} {look.chip}</span>
      <span className="cv-st">{status}</span>
      <span className="art" aria-hidden="true">{look.icon ? <PlanIcon name={look.icon} size={70} /> : <span className="emo">{look.emoji}</span>}</span>
    </button>
  );
}
