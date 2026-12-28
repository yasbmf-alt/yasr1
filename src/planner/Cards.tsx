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
import { ini } from '../r1/mz';
import { som } from '../logic/sons';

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
  // as cartas chegam na mesa, só as que estão à vista
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vis = [...(raiz.current?.querySelector('.is-now, .cv-week')?.querySelectorAll('.cv-card') ?? [])].slice(0, 8);
    vis.forEach((v, i) => ini(v, [{ transform: `translateY(70px) rotate(${i % 2 ? 7 : -7}deg) scale(.85)`, opacity: 0 }, {}], { delay: i * 65, duration: 560 }));
    if (vis.length) [0, 1, 2, 3].forEach((i) => som(i % 2 ? 'carta2' : 'carta1', 0.3, 1.1 + i * 0.07, 0.05 + i * 0.075));
  }, []);
  let n = 0;
  return (
    <div className="cv" ref={raiz}>
      <div className="cv-mesh" aria-hidden="true"><i /><i /><i /><i /></div>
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
  const dia = done ? m.activities.reduce<string | null>((a, x) => (x.doneAt && (!a || x.doneAt > a) ? x.doneAt : a), null) ?? m.scheduledDate : null;
  // o carimbo bate só quando a missão fica pronta na frente dela
  const antes = useRef(done);
  const nova = done && !antes.current;
  useEffect(() => { if (nova) som('carimbo', 0.9, 1, 0.2); antes.current = done; }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  const status = m.scheduledDate === t ? 'HOJE' : m.scheduledDate && m.scheduledDate < t ? 'LIBERADO' : 'AGENDADO';
  return (
    <button className={`cv-card ${done ? 'is-done' : ''} ${m.scheduledDate === t ? 'is-today' : ''}`} style={{ ['--c' as string]: look.c, ['--k' as string]: look.k }} onClick={() => { play('pop'); onOpen(); }}>
      <span className="cv-top">
        {look.num && <span className="num">{String(look.num).padStart(2, '0')}</span>}
          <span className="cv-dots">{Array.from({ length: Math.min(items, 10) }, (_, i) => <i key={i} className={i < Math.round((got / Math.max(1, items)) * Math.min(items, 10)) ? 'on' : ''} />)}</span>
      </span>
      <b>{look.title}</b>
      <span className="chip">{look.chipIcon && <PlanIcon name={look.chipIcon} size={13} />} {look.chip}</span>
      {done ? <span className={`cv-car ${nova ? 'nova' : ''}`}>FEITO{dia && <small>{dia.slice(8, 10)}/{dia.slice(5, 7)}</small>}</span> : <span className="cv-st">{status}</span>}
      <span className="art" aria-hidden="true">{look.icon ? <PlanIcon name={look.icon} size={70} /> : <span className="emo">{look.emoji}</span>}</span>
    </button>
  );
}
