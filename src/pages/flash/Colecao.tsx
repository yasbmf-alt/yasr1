// Página dos flashcards: a coleção em lista (área, especialidade, tema), o ritmo da semana e as cartas.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../data/store';
import { Icon } from '../../components/Icon';
import { useUI } from '../../components/ui';
import { addDays, DIAS_CURTOS, today, toKey, weekStart } from '../../logic/dates';
import { deckCounts } from '../../logic/flashQueue';
import { INSTRUMENTOS, instAtual, nota, paraSemana, pn, setInst, tocaSemana } from '../../logic/musica';
import { som } from '../../logic/sons';
import { areaMz, calmo, ini, MA, MGERAL, mexe, vars } from '../../r1/mz';
import { PlanIcon } from '../../r1/PlanIcon';
import { diasDoPlano, ESPS, RANKING } from '../../r1/dias';
import { planRows, specOf, themeByKey, topicOfTheme } from '../../r1/plano';
import type { Area, Deck, Flashcard } from '../../types';

export type Tres = [novos: number, aprender: number, revisar: number];
export interface Unidade { id: string; k?: string; n: string; e: string; a: Area; ic: string; c: string; cor: string; decks: Deck[]; q: Tres }

const zero = (): Tres => [0, 0, 0];
const soma = (l: Unidade[]): Tres => l.reduce((s, u) => [s[0] + u.q[0], s[1] + u.q[1], s[2] + u.q[2]], zero());
export const prontos = (u: Unidade) => u.q[0] + u.q[1] + u.q[2];

/** todos os temas do plano (com os baralhos dela dentro) e os baralhos de outros temas */
export function useUnidades(): Unidade[] {
  const { data } = useStore();
  return useMemo(() => {
    const porDeck = new Map<string, Flashcard[]>();
    for (const c of data.cards) { const l = porDeck.get(c.deckId); if (l) l.push(c); else porDeck.set(c.deckId, [c]); }
    const conta = (ds: Deck[]): Tres => ds.reduce((s, d) => { const c = deckCounts(d, porDeck.get(d.id) ?? []); return [s[0] + c.fresh, s[1] + c.learning, s[2] + c.due - c.learning]; }, zero());
    const usado = new Set<string>();
    const out: Unidade[] = RANKING.map((t) => {
      const tp = topicOfTheme(data.topics, t.k);
      const decks = tp ? data.decks.filter((d) => d.topicId === tp.id && !usado.has(d.id)) : [];
      decks.forEach((d) => usado.add(d.id));
      const sp = specOf.get(t.e)!;
      return { id: `t:${t.k}`, k: t.k, n: t.n, e: t.e, a: t.a, ic: t.ic, c: sp.c, cor: sp.k, decks, q: conta(decks) };
    });
    const resto = new Map<string, Unidade>();
    for (const d of data.decks) {
      if (usado.has(d.id)) continue;
      const tp = data.topics.find((x) => x.id === d.topicId);
      const a = areaMz(tp?.area ?? d.area);
      const id = tp ? `o:${tp.id}` : `d:${d.id}`;
      const u = resto.get(id);
      if (u) { u.decks.push(d); continue; }
      resto.set(id, { id, n: tp?.name ?? d.name, e: tp?.specialty || a.n, a: a.id, ic: a.ic, c: a.c, cor: a.k, decks: [d], q: zero() });
    }
    for (const u of resto.values()) { u.q = conta(u.decks); out.push(u); }
    return out;
  }, [data.cards, data.decks, data.topics]);
}

const RISCOS = ['c1', 'c2', 'c3'];

function Linha({ n, ic, c, cor, q, niv, aberto, onAbre, esq, onVai, sub, ja }: {
  sub?: string; ja?: boolean; n: string; ic: string; c: string; cor: string; q: Tres; niv: number; aberto?: boolean; onAbre?: () => void; esq?: React.ReactNode; onVai: () => void;
}) {
  return (
    <div className={`lnz n${niv} ${aberto ? 'ab' : ''}`} style={vars({ c, k: cor })}>
      {onAbre ? <button className="sv" aria-expanded={!!aberto} aria-label={`${aberto ? 'Fechar' : 'Abrir'} ${n}`} onClick={onAbre}><span>▶</span></button> : esq ?? <span className="sv" />}
      <button className="ba" onClick={onVai} aria-label={`${n}: ${q[0]} novos, ${q[1]} para aprender, ${q[2]} para revisar`}>
        <span className="q"><PlanIcon name={ic} size={niv > 2 ? 20 : 25} /></span><span className="g">{n}{sub && <small className={ja ? 'ja' : ''}>{sub}</small>}</span>
        {q.map((v, i) => <em key={i} className={v ? RISCOS[i] : 'zr'}>{v}</em>)}
      </button>
    </div>
  );
}

export function Colecao({ us, hoje, onHoje, onEstuda, onTema, onDeck, onNovo, onImporta }: {
  us: Unidade[]; hoje: Tres; onHoje: () => void; onEstuda: (deckIds: string[], titulo: string) => void; onTema: (u: Unidade) => void; onDeck: (id: string) => void; onNovo: () => void; onImporta: () => void;
}) {
  const ui = useUI();
  const { data, saveSettings } = useStore();
  const ordem = data.settings.flashOrdem ?? 'plano';
  // o dia de cada tema no plano dela (acompanha se ela mudar a missão de dia)
  const dia = useMemo(() => new Map(diasDoPlano(data, new Map(planRows(data).map((r) => [r.t.k, r]))).filter((d) => d.t).map((d) => [d.t!, d.d])), [data]);
  const ordena = (l: Unidade[]) => (ordem === 'plano' ? [...l].sort((a, b) => (dia.get(a.k!) ?? '9').localeCompare(dia.get(b.k!) ?? '9')) : l); // us já vem do que mais cai
  const legenda = (u: Unidade): string | undefined => {
    if (!u.k || ordem === 'esp') return undefined;
    if (ordem === 'cai') { const p = themeByKey.get(u.k)!.p; return `${p} ${p === 1 ? 'questão' : 'questões'} no PSU`; }
    const d = dia.get(u.k);
    return !d ? undefined : d === today() ? 'Hoje' : d === addDays(today(), 1) ? 'Amanhã' : `${d.slice(8)}/${d.slice(5, 7)}`;
  };
  const [ab, setAb] = useState<Set<string>>(new Set());
  const caixa = useRef<HTMLDivElement>(null);
  const abre = (id: string) => { som('bolha', 0.55); setAb((s) => { const z = new Set(s); if (!z.delete(id)) z.add(id); return z; }); };
  const vai = (l: Unidade[], n: string) => {
    const ids = l.filter(prontos).flatMap((u) => u.decks.map((d) => d.id));
    if (ids.length) onEstuda(ids, n);
    else ui.toast(l.some((u) => u.decks.length) ? 'Tudo em dia por aqui' : 'Ainda não tem flashes aqui. Abra um tema para importar.');
  };
  useEffect(() => { caixa.current?.querySelectorAll('.lnz').forEach((e, i) => ini(e, [{ transform: 'translateY(26px)', opacity: 0 }, {}], { delay: i * 45 })); }, []);
  const tema = (u: Unidade) => (
    <React.Fragment key={u.id}>
      <Linha n={u.n} ic={u.ic} c={u.c} cor={u.cor} q={u.q} niv={3} sub={legenda(u)} ja={ordem === 'plano' && !!u.k && dia.get(u.k) === today()} aberto={ab.has(u.id)} onVai={() => onTema(u)}
        esq={u.decks.length ? <button className="sv lap" aria-label={`Ver cartões de ${u.n}`} onClick={() => (u.decks.length > 1 ? abre(u.id) : onDeck(u.decks[0].id))}><Icon name="edit" size={15} /></button> : undefined} />
      {ab.has(u.id) && u.decks.length > 1 && u.decks.map((d) => <button key={d.id} className="lnd" onClick={() => onDeck(d.id)}><Icon name="edit" size={14} />{d.name}</button>)}
    </React.Fragment>
  );
  const areas = us.some((u) => u.a === 'geral') ? [...MA, MGERAL] : MA;
  return (
    <section className="box cole" ref={caixa}>
      <div className="col"><h2>Coleção</h2><span className="c1">novos</span><span className="c2">aprender</span><span className="c3">revisar</span></div>
      <div className="lnz tod"><button className="ba" onClick={onHoje}><span className="q"><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2l12 7-12 7z" fill="currentColor" /></svg></span><span className="g">Pilha de hoje</span>{hoje.map((v, i) => <em key={i}>{v}</em>)}</button></div>
      <div className="ordz" role="radiogroup" aria-label="Ordem dos temas">
        {([['plano', 'Ordem do plano'], ['cai', 'O que mais cai'], ['esp', 'Especialidade']] as const).map(([id, n]) => (
          <button key={id} role="radio" aria-checked={ordem === id} className={ordem === id ? 'on' : ''} onClick={() => { som('bolha', 0.5); saveSettings({ flashOrdem: id }); }}>{n}</button>
        ))}
      </div>
      {areas.map((a) => {
        const todos = us.filter((u) => u.a === a.id);
        const outros = todos.filter((u) => !u.k);
        const doPlano = ordena(todos.filter((u) => u.k));
        const l = [...doPlano, ...outros]; // tocar na área estuda nesta mesma ordem
        return (
          <React.Fragment key={a.id}>
            <Linha n={a.id === 'geral' ? a.nn : a.n} ic={a.ic} c={a.c} cor={a.k} q={soma(l)} niv={1} aberto={ab.has(a.id)} onAbre={() => abre(a.id)} onVai={() => vai(l, a.n)} />
            {ab.has(a.id) && (
              <>
                {ordem !== 'esp' ? doPlano.map(tema) : ESPS.filter((e) => e.a === a.id).map((e) => {
                  const m = l.filter((u) => u.k && u.e === e.n);
                  const id = `e:${e.n}`;
                  return m.length > 0 && (
                    <React.Fragment key={id}>
                      <Linha n={e.n} ic={e.ic} c={e.c} cor={e.k} q={soma(m)} niv={2} aberto={ab.has(id)} onAbre={() => abre(id)} onVai={() => vai(m, e.n)} />
                      {ab.has(id) && m.map(tema)}
                    </React.Fragment>
                  );
                })}
                {outros.length > 0 && (a.id === 'geral' ? outros.map(tema) : (
                  <>
                    <Linha n="Outros baralhos" ic={a.ic} c={a.c} cor={a.k} q={soma(outros)} niv={2} aberto={ab.has(`o:${a.id}`)} onAbre={() => abre(`o:${a.id}`)} onVai={() => vai(outros, `${a.n}, outros`)} />
                    {ab.has(`o:${a.id}`) && outros.map(tema)}
                  </>
                ))}
              </>
            )}
          </React.Fragment>
        );
      })}
      <div className="lnz cri"><button onClick={onNovo}>+ Criar baralho</button><button onClick={onImporta}>Importar cartões</button></div>
    </section>
  );
}

// ── Seu ritmo: a semana dela vira música ──────────────────────

const CAMADAS: [string, number][] = [['Melodia', 0], ['Baixo', 100], ['Acordes', 250], ['Bateria', 400]];

export function Ritmo() {
  const { data } = useStore();
  const ui = useUI();
  const [lig, setLig] = useState([true, true, true, true]);
  const [inst, setI] = useState(instAtual());
  const [tocando, setTocando] = useState(false);
  const caixa = useRef<HTMLElement>(null);
  const eq = useRef<HTMLDivElement>(null);
  const t = today();
  const dias = useMemo(() => {
    const ws = weekStart(t);
    const m = new Map<string, number>();
    for (const c of data.cards) for (const r of c.log ?? []) { const k = toKey(new Date(r.at)); if (k >= ws) m.set(k, (m.get(k) ?? 0) + 1); }
    return Array.from({ length: 7 }, (_, i) => { const d = addDays(ws, i); return { n: DIAS_CURTOS[(i + 1) % 7], v: m.get(d) ?? 0 }; });
  }, [data.cards, t]);
  const total = dias.reduce((a, d) => a + d.v, 0);
  const topo = Math.max(60, ...dias.map((d) => d.v));
  const altura = (v: number) => (v ? Math.max(1, (v / topo) * 9) : 0);
  const pula = (i: number) => {
    const b = eq.current?.children[i];
    const cx = caixa.current;
    if (!b || !cx || calmo()) return;
    mexe(b, 'to');
    const r = b.querySelector('i')!.getBoundingClientRect(), s = cx.getBoundingClientRect();
    const n = document.createElement('span');
    n.className = 'nof';
    n.textContent = '♪♫♬'[i % 3];
    n.style.left = `${r.left - s.left + 10}px`;
    n.style.top = `${r.top - s.top - 24}px`;
    cx.append(n);
    n.animate([{ opacity: 1 }, { transform: `translate(${i % 2 ? 22 : -18}px,-90px) rotate(${i % 2 ? 30 : -30}deg)`, opacity: 0 }], { duration: 1100 }).onfinish = () => n.remove();
  };
  const para = () => { paraSemana(); setTocando(false); };
  const toca = (camadas = lig) => {
    if (!total) return ui.toast('Responda alguns cartões nesta semana e ela vira música.');
    const ok = tocaSemana(dias.map((d) => altura(d.v)), CAMADAS.map((c, i) => camadas[i] && total >= c[1]), pula, () => setTocando(false));
    if (!ok) return ui.toast('O som está desligado nas configurações.');
    setTocando(true);
  };
  useEffect(() => {
    eq.current?.querySelectorAll('i').forEach((b, i) => ini(b, [{ transform: 'scaleY(0)' }, {}], { delay: 150 + i * 70, duration: 600 }));
    return () => paraSemana();
  }, []);
  return (
    <section className="som" ref={caixa}>
      <h2>Seu ritmo</h2>
      <p>{total ? `${total} ${total === 1 ? 'cartão' : 'cartões'} nesta semana. Cada dia é uma nota.` : 'A semana está começando. Cada dia vai virar uma nota.'}</p>
      <div className="eq" ref={eq}>{dias.map((d, i) => (
        <button key={d.n} aria-label={`${d.n}, ${d.v} cartões`} onClick={() => { nota(pn(altura(d.v)), 0.7, 0.18); pula(i); }}><i style={{ height: 34 + (d.v / topo) * 112 }}>{d.v}</i>{d.n}</button>
      ))}</div>
      <div className="cam">{CAMADAS.map(([n, min], i) => {
        const tem = total >= min;
        return (
          <button key={n} className={tem ? (lig[i] ? '' : 'mt') : 'of'} aria-pressed={tem && lig[i]} onClick={() => {
            if (!tem) return ui.toast(`Com mais ${min - total} cartões nesta semana, ${n.toLowerCase()} entra na sua música.`);
            som('bolha', 0.5);
            const z = lig.map((x, j) => (j === i ? !x : x));
            setLig(z);
            if (tocando) toca(z);
          }}>{n}<small>{tem ? (lig[i] ? 'ligada' : 'muda') : `faltam ${min - total}`}</small></button>
        );
      })}</div>
      <div className="ins">{INSTRUMENTOS.map((x, i) => (
        <button key={x} className={i === inst ? 'on' : ''} aria-pressed={i === inst} onClick={() => { setInst(i); setI(i); nota(392, 0.6, 0.15); nota(523, 0.6, 0.15, 0.12); if (tocando) toca(); }}>{x}</button>
      ))}</div>
      <button className="bt" onClick={() => (tocando ? para() : toca())}>{tocando ? 'Parar' : 'Tocar minha semana'}</button>
    </section>
  );
}

// ── Flashes da Yas: as cartas na mesa ─────────────────────────

export function Cartas({ us, onVai }: { us: Unidade[]; onVai: (u: Unidade) => void }) {
  const lista = useMemo(() => {
    const com = us.filter((u) => u.decks.length);
    const pr = com.filter(prontos).sort((a, b) => prontos(b) - prontos(a));
    return (pr.length ? pr : com).slice(0, 7);
  }, [us]);
  const [topo, setTopo] = useState<string[]>([]);
  const [virada, setVirada] = useState<string | null>(null);
  const mesa = useRef<HTMLDivElement>(null);
  const arrasta = useRef<{ x: number; dx: number } | null>(null);
  // a ordem dela (as que já passou vão para o fim) sobre a lista atual
  const ordem = [...lista].sort((a, b) => topo.indexOf(a.id) - topo.indexOf(b.id));
  const pos = (id: string) => ordem.findIndex((u) => u.id === id);
  const estilo = (id: string): React.CSSProperties => {
    const i = pos(id), j = Math.min(i, 4), l = i % 2 ? 1 : -1;
    return {
      zIndex: 30 - i, opacity: i > 4 ? 0 : 1,
      transform: i ? `translate(${l * j * 20}px,${j * 5}px) rotate(${l * j * 4.5}deg) scale(${1 - j * 0.045})` : `rotateY(${virada === id ? 180 : 0}deg)`,
    };
  };
  useEffect(() => {
    const m = mesa.current;
    if (!m || calmo() || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([x]) => {
      if (!x.isIntersecting) return;
      io.disconnect();
      som('leque', 0.6, 1, 0.12);
      [...m.querySelectorAll<HTMLElement>('.fc')].slice(0, 5).reverse().forEach((c, i) => c.animate([{ transform: 'translate(0,460px) rotate(0)' }, { transform: c.style.transform }], { duration: 520, delay: i * 90, fill: 'backwards', easing: 'cubic-bezier(.25,1.25,.4,1)' }));
    }, { threshold: 0.3 });
    io.observe(m);
    return () => io.disconnect();
  }, []);
  if (!lista.length) return null;
  const solta = (e: React.PointerEvent<HTMLDivElement>, id: string) => {
    const a = arrasta.current;
    if (!a) return;
    arrasta.current = null;
    const c = e.currentTarget;
    c.classList.remove('ar');
    if (Math.abs(a.dx) > 70 && ordem.length > 1) {
      som(a.dx > 0 ? 'carta1' : 'carta2', 0.7);
      c.style.transform = `translateX(${a.dx > 0 ? 430 : -430}px) rotate(${a.dx / 9}deg)`;
      setTimeout(() => {
        setVirada(null);
        const nova = [...ordem.map((u) => u.id).filter((x) => x !== id), id];
        c.style.transform = estilo(nova[nova.length - 1]).transform as string;
        setTopo(nova);
        // o React não sabe do estilo mexido na mão: força a posição certa
        requestAnimationFrame(() => { const j = Math.min(nova.length - 1, 4), l = (nova.length - 1) % 2 ? 1 : -1; c.style.transform = `translate(${l * j * 20}px,${j * 5}px) rotate(${l * j * 4.5}deg) scale(${1 - j * 0.045})`; });
      }, 210);
    } else {
      const v = Math.abs(a.dx) < 7 ? (virada === id ? null : id) : virada;
      if (v !== virada) som('carta3', 0.6);
      c.style.transform = `rotateY(${v === id ? 180 : 0}deg)`;
      setVirada(v);
    }
  };
  return (
    <section className="flz">
      <h2>Flashes da Yas</h2>
      <p className="mut">Arraste para passar, toque para virar</p>
      <div className="mesa" ref={mesa}>
        {lista.map((u) => {
          const eu = pos(u.id) === 0;
          return (
            <div key={u.id} className="fc" role="button" tabIndex={eu ? 0 : -1} aria-label={u.n} style={{ ...vars({ c: u.c, k: u.cor }), ...estilo(u.id) }}
              onPointerDown={(e) => { if (!eu || (e.target as Element).closest('.bt')) return; arrasta.current = { x: e.clientX, dx: 0 }; e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.classList.add('ar'); }}
              onPointerMove={(e) => { const a = arrasta.current; if (!a) return; a.dx = e.clientX - a.x; e.currentTarget.style.transform = `translateX(${a.dx}px) rotate(${a.dx / 15}deg) rotateY(${virada === u.id ? 180 : 0}deg)`; }}
              onPointerUp={(e) => solta(e, u.id)} onPointerCancel={(e) => solta(e, u.id)}
              onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) setVirada(virada === u.id ? null : u.id); }}
            >
              <div><span className="qt">{prontos(u)}</span><span className="cir"><PlanIcon name={u.ic} size={70} /></span><h2>{u.n}</h2><p>{u.e}</p><span className="dsz">Flashes da Yas</span></div>
              <div className="vs"><h2>{u.n}</h2><div className="tr"><span className="c1"><b>{u.q[0]}</b>novos</span><span className="c2"><b>{u.q[1]}</b>aprender</span><span className="c3"><b>{u.q[2]}</b>revisar</span></div><button className="bt" tabIndex={eu && virada === u.id ? 0 : -1} onClick={() => onVai(u)}>{prontos(u) ? 'Começar' : 'Ver cartões'}</button></div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
