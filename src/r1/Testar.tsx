// "Testar este tema": questões importadas por ela, gabarito pintado, explicar em 1 minuto
// e ouvir os flashes. O que ela errar pode voltar na revisão de sexta.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../data/store';
import { ConfirmButton, useUI } from '../components/ui';
import { isActive as isFocusActive } from '../components/focus';
import { today, uid } from '../logic/dates';
import { festa, som } from '../logic/sons';
import { acordaVoz } from '../logic/voz';
import type { Cor4, Questao } from '../types';
import { estudoDe, useEstudo } from './estudo';
import { EXEMPLO, leImportacao, pedido } from './importa';
import { calmo, confete, ini, mexe, pct, Porta, Traco, Troca, useTela, vars } from './mz';
import { PlanIcon } from './PlanIcon';
import { newTopic, specOf, themeByKey, topicOfTheme } from './plano';

export const LAPIS: [string, string, string][] = [
  ['Sabia', '#cfe86a', '#4b5c0e'], ['Chutei e acertei', '#ffe58a', '#735511'], ['Errei na dúvida', '#a9ccfb', '#22396a'], ['Errei com certeza', '#f38cb8', '#6d1546'],
];

/** tela cheia na cor do tema */
function Tela({ k, tit, onClose, children, rolar }: { k: string; tit: React.ReactNode; onClose: () => void; children: React.ReactNode; rolar?: unknown }) {
  const t = themeByKey.get(k)!;
  const sp = specOf.get(t.e)!;
  const fecha = () => { som('fecha', 0.7); onClose(); };
  const ref = useRef<HTMLDivElement>(null);
  useTela(true, fecha);
  useEffect(() => { ref.current?.scrollTo(0, 0); }, [rolar]);
  return (
    <Porta>
      <div className="nx on" ref={ref} role="dialog" aria-modal="true" aria-label={t.n} style={vars({ c: sp.c, k: sp.k })}>
        <div className="nxi">
          <div className="nxt"><button className="cir" onClick={fecha} aria-label="Fechar">✕</button><span>{t.n}</span></div>
          {tit && <h1>{tit}</h1>}
          {children}
        </div>
      </div>
    </Porta>
  );
}

export type Modo = 'questoes' | 'gabarito' | 'minuto' | 'importar' | 'importar-pontos';

export function Testar({ k, onOuvir }: { k: string; onOuvir?: () => void }) {
  const { data } = useStore();
  const ui = useUI();
  const { est } = useEstudo(k);
  const [modo, setModo] = useState<Modo | null>(null);
  const nq = est.questoes?.length ?? 0;
  const topic = topicOfTheme(data.topics, k);
  const decks = new Set(data.decks.filter((d) => topic && d.topicId === topic.id).map((d) => d.id));
  const nf = data.cards.filter((c) => decks.has(c.deckId)).length;
  const abre = (m: Modo) => { som('carta1', 0.6); setModo(m); };
  return (
    <>
      <div className="mz">
        <div className="pra">
          <button onClick={() => abre(nq ? 'questoes' : 'importar')}><i><Traco n="questoes" /></i>Questões<small>{nq ? `${nq} importadas` : 'importar'}</small></button>
          <button onClick={() => abre('gabarito')}><i><Traco n="gabarito" /></i>Meu gabarito<small>fazendo na Medway</small></button>
          <button onClick={() => abre('minuto')}><i><Traco n="balao" /></i>Explicar em 1 minuto<small>{est.pontos?.length ? `${est.pontos.length} pontos` : 'em voz alta'}</small></button>
          <button onClick={() => {
            if (!nf || !topic) return ui.toast('Importe os flashes deste tema para ouvir.');
            som('carta1', 0.6);
            acordaVoz();
            onOuvir?.();
            ui.studyDeck(`ouvir:${topic.id}`);
          }}><i><Traco n="fone" /></i>Ouvir os flashes<small>{nf ? `${nf} cartões` : 'sem cartões ainda'}</small></button>
        </div>
        <button className="imp" onClick={() => abre('importar')}><Traco n="importar" s={20} />Importar questões ou pontos</button>
      </div>
      {modo === 'questoes' && <Questoes k={k} onClose={() => setModo(null)} onImportar={() => setModo('importar')} />}
      {modo === 'gabarito' && <Gabarito k={k} onClose={() => setModo(null)} />}
      {modo === 'minuto' && <Minuto k={k} onClose={() => setModo(null)} onImportar={() => setModo('importar-pontos')} />}
      {(modo === 'importar' || modo === 'importar-pontos') && <Importar k={k} alvo={modo === 'importar' ? 'questoes' : 'pontos'} onClose={() => setModo(null)} onPronto={setModo} />}
    </>
  );
}

// ── Importar ──────────────────────────────────────────────────

function Importar({ k, alvo: a0, onClose, onPronto }: { k: string; alvo: 'questoes' | 'pontos'; onClose: () => void; onPronto: (m: Modo) => void }) {
  const ui = useUI();
  const { est, muda } = useEstudo(k);
  const [alvo, setAlvo] = useState(a0);
  const [texto, setTexto] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const lido = useMemo(() => (texto.trim() ? leImportacao(texto, alvo) : null), [texto, alvo]);
  const tem = (alvo === 'questoes' ? est.questoes : est.pontos)?.length ?? 0;
  const nome = themeByKey.get(k)!.n;
  const n = lido && !lido.erro ? lido.questoes.length + lido.pontos.length : 0;

  const guarda = () => {
    if (!lido || !n) return;
    const jaQ = new Set((est.questoes ?? []).map((q) => q.q.toLowerCase()));
    const jaP = new Set((est.pontos ?? []).map((p) => p.toLowerCase()));
    const nq = lido.questoes.filter((q) => !jaQ.has(q.q.toLowerCase()));
    const np = lido.pontos.filter((p) => !jaP.has(p.toLowerCase()));
    muda((e) => ({ ...(nq.length ? { questoes: [...(e.questoes ?? []), ...nq] } : {}), ...(np.length ? { pontos: [...(e.pontos ?? []), ...np] } : {}) }));
    const rep = lido.questoes.length + lido.pontos.length - nq.length - np.length;
    som('carimbo', 0.8);
    const partes = [nq.length && `${nq.length} ${nq.length > 1 ? 'questões' : 'questão'}`, np.length && `${np.length} ${np.length > 1 ? 'pontos' : 'ponto'}`].filter(Boolean);
    const fim = np.length ? 'guardado' : 'guardada';
    ui.toast(`${partes.length ? `${partes.join(' e ')} ${fim}${nq.length + np.length > 1 ? 's' : ''} neste tema` : 'Nada novo'}${rep ? `, ${rep} já ${rep > 1 ? 'estavam' : 'estava'} aqui` : ''}`);
    onPronto(nq.length || (alvo === 'questoes' && jaQ.size) ? 'questoes' : 'minuto');
  };
  const copia = async (t: string, ok: string) => {
    try { await navigator.clipboard.writeText(t); ui.toast(ok); som('bolha', 0.6); } catch { ui.toast('Não consegui copiar neste navegador.', 'erro'); }
  };
  return (
    <Tela k={k} tit="Importar para este tema" onClose={onClose}>
      <p className="mut">Você escolhe o que entra. Fica guardado só neste tema.</p>
      <Troca a="Questões" b="Pontos do 1 minuto" v={alvo === 'questoes' ? 0 : 1} on={(v) => { som('folha2', 0.6); setAlvo(v ? 'pontos' : 'questoes'); }} />
      <div className="folh impf">
        <button className="bt w" onClick={() => file.current?.click()}><Traco n="importar" s={20} />Escolher arquivo</button>
        <input ref={file} type="file" hidden accept=".json,.csv,.tsv,.txt,.md,application/json,text/csv,text/plain" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setTexto(await f.text()); }} />
        <label htmlFor="mz-imp">Ou cole aqui</label>
        <textarea id="mz-imp" rows={8} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={EXEMPLO[alvo]} />
        {lido?.erro && <p className="ruim" role="alert">{lido.erro}</p>}
        {lido && !lido.erro && (
          <div className="previa">
            <b>{lido.questoes.length ? `${lido.questoes.length} questões` : ''}{lido.questoes.length && lido.pontos.length ? ' e ' : ''}{lido.pontos.length ? `${lido.pontos.length} pontos` : ''}</b>
            {lido.ignoradas > 0 && <small>{lido.ignoradas} sem resposta ou alternativas ficaram de fora</small>}
            {lido.questoes.slice(0, 2).map((q) => <p key={q.id}>{q.q.slice(0, 110)}{q.q.length > 110 ? '…' : ''}<br /><em>Certa: {q.alt[q.c].slice(0, 70)}</em></p>)}
            {!lido.questoes.length && <p>{lido.pontos.slice(0, 5).join(', ')}{lido.pontos.length > 5 ? '…' : ''}</p>}
          </div>
        )}
      </div>
      <div className="impb">
        <button onClick={() => void copia(pedido(nome, alvo), 'Pedido copiado. Cole no Claude com o seu material.')}>Copiar pedido para o Claude</button>
        <button onClick={() => void copia(EXEMPLO[alvo], 'Modelo copiado')}>Copiar modelo</button>
      </div>
      {tem > 0 && (
        <div className="impt">
          <span>{tem} {alvo === 'questoes' ? 'questões' : 'pontos'} neste tema</span>
          <ConfirmButton className="apaga" label="Apagar" question={`Apagar ${alvo === 'questoes' ? 'as questões' : 'os pontos'} deste tema?`} confirmLabel="Apagar" onConfirm={() => { muda(() => (alvo === 'questoes' ? { questoes: [] } : { pontos: [] })); som('amassa', 0.7); }} />
        </div>
      )}
      <button className="bt" disabled={!n} onClick={guarda}>{n ? `Importar ${n}` : 'Importar'}</button>
    </Tela>
  );
}

// ── Resultado (gabarito e questões) ───────────────────────────

/** guarda o resultado como registro de questões do tema, para o acerto dela acompanhar */
function useRegistro(k: string) {
  const { snapshot, saveTopic, saveSession } = useStore();
  const ref = useRef({ id: uid(), createdAt: new Date().toISOString(), t0: Date.now() });
  return (c: number[], source: string, notes: string) => {
    const n = c.reduce((a, b) => a + b, 0);
    if (!n) return;
    let tp = topicOfTheme(snapshot().topics, k);
    if (!tp) { tp = newTopic(themeByKey.get(k)!); saveTopic(tp); }
    const min = Math.max(1, Math.round(Math.min(Date.now() - ref.current.t0, n * 4 * 60000) / 60000));
    saveSession({
      id: ref.current.id, createdAt: ref.current.createdAt, date: today(), topicId: tp.id, missionId: null, activityId: null, type: 'questoes',
      minutes: isFocusActive() ? null : min, questions: n, correct: c[0] + c[1], errorTopics: [], source, notes,
    });
  };
}

function Resultado({ k, c, pontos, pre, conta, onGuardar }: { k: string; c: number[]; pontos: string[]; pre: string[]; conta?: boolean; onGuardar: (sexta: string[], contar: boolean) => void }) {
  const tt = c.reduce((a, b) => a + b, 0);
  const s = pct(c[0] / tt);
  const falha = c[1] + c[2] + c[3];
  const [sel, setSel] = useState<Set<string>>(() => new Set(pre));
  const [contar, setContar] = useState(true);
  const faixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (s >= 80) { festa(); confete(); } else som('chime', 0.5);
    faixa.current?.querySelectorAll('i').forEach((e, i) => ini(e, [{ transform: 'scaleX(0)' }, {}], { delay: 150 + i * 90, duration: 600 }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const lista = [...new Set([...pre, ...pontos])];
  return (
    <>
      <div className="folh rsl">
        <div className="dois"><div><b>{pct((c[0] + c[1]) / tt)}%</b>acertou</div><div><b style={{ color: 'var(--k)' }}>{s}%</b>sabia mesmo</div></div>
        <div className="faixa" ref={faixa}>{c.map((x, i) => x > 0 && <i key={i} style={{ flex: x, background: LAPIS[i][1], color: LAPIS[i][2] }}>{x}</i>)}</div>
        <div className="leg0">{c.map((x, i) => x > 0 && <span key={i}><i style={{ background: LAPIS[i][1] }} />{LAPIS[i][0]}</span>)}</div>
      </div>
      {conta && (
        <button className={`liga ${contar ? 'on' : ''}`} role="switch" aria-checked={contar} onClick={() => { som('bolha'); setContar(!contar); }}><i />Contar no meu acerto deste tema</button>
      )}
      {falha > 0 && (
        <>
          <h2 style={{ margin: '22px 0 10px' }}>Em que ponto você {c[2] + c[3] ? 'errou' : 'balançou'}?</h2>
          <div className="pts">{lista.map((x) => (
            <button key={x} className={sel.has(x) ? 'on' : ''} aria-pressed={sel.has(x)} onClick={() => { som('bolha'); setSel((q) => { const z = new Set(q); if (!z.delete(x)) z.add(x); return z; }); }}>{x}</button>
          ))}</div>
        </>
      )}
      <button className="bt" onClick={() => onGuardar([...sel], contar)}>{sel.size ? 'Guardar para sexta' : 'Guardar'}</button>
    </>
  );
}
const titulo = (c: number[]) => (c[0] / Math.max(1, c.reduce((a, b) => a + b, 0)) >= 0.8 ? 'Esse tema é seu' : c[3] || c[2] ? 'Achei o que revisar' : 'Está quase lá');

function useSexta(k: string, onde: string) {
  const ui = useUI();
  const { muda } = useEstudo(k);
  return (l: string[]) => {
    if (l.length) muda((e) => ({
      sexta: [...new Set([...(e.sexta ?? []), ...l])],
      // aparecem também no quadrado do tema, no caderno de revisão rápida
      origem: { ...e.origem, ...Object.fromEntries(l.map((x) => [x, onde])) },
      visto: (e.visto ?? []).filter((x) => !l.includes(x)),
    }));
    ui.toast(l.length > 1 ? `${l.length} pontos foram para a sua sexta` : l.length ? '1 ponto foi para a sua sexta' : 'Guardado');
    som('carimbo', 0.8);
  };
}

// ── Meu gabarito: ela pinta enquanto responde na Medway ───────

function Gabarito({ k, onClose }: { k: string; onClose: () => void }) {
  const ui = useUI();
  // ela sai para a Medway no meio: a pintura fica guardada no aparelho até ela ver o resultado
  const chave = `yasr1-gabarito-${k}`;
  const [m, setM] = useState<number[]>(() => {
    try {
      const x = JSON.parse(localStorage.getItem(chave) ?? 'null') as unknown;
      if (Array.isArray(x) && x.length && x.every((v) => Number.isInteger(v) && v >= -1 && v < 4)) return x as number[];
    } catch { /* ignore */ }
    return Array(10).fill(-1);
  });
  useEffect(() => {
    try { if (m.some((v) => v >= 0)) localStorage.setItem(chave, JSON.stringify(m)); else localStorage.removeItem(chave); } catch { /* ignore */ }
  }, [m, chave]);
  const [cor, setCor] = useState(0);
  const [ult, setUlt] = useState(-1);
  const [fim, setFim] = useState<number[] | null>(null);
  const reg = useRegistro(k);
  const sexta = useSexta(k, 'Meu gabarito');
  const muda = (q: number) => {
    const n = Math.max(5, Math.min(60, m.length + q));
    som('bolha');
    setM(n > m.length ? [...m, ...Array(n - m.length).fill(-1)] : m.slice(0, n));
  };
  if (fim)
    return (
      <Tela k={k} tit={titulo(fim)} onClose={onClose} rolar={fim}>
        <Resultado k={k} c={fim} pontos={themeByKey.get(k)!.it} pre={[]} conta onGuardar={(l, contar) => { if (contar) reg(fim, 'Medway', 'Gabarito pintado'); try { localStorage.removeItem(chave); } catch { /* ignore */ } sexta(l); onClose(); }} />
      </Tela>
    );
  return (
    <Tela k={k} tit="Meu gabarito" onClose={onClose}>
      <p className="mut">Vá pintando enquanto responde na Medway.</p>
      <div className="folh">
        <div className="qt"><button onClick={() => muda(-5)} aria-label="Menos questões">−</button><b>{m.length} questões</b><button onClick={() => muda(5)} aria-label="Mais questões">+</button></div>
        <div className="bol">{m.map((v, i) => (
          <button key={i} aria-label={`Questão ${i + 1}${v < 0 ? '' : `, ${LAPIS[v][0]}`}`} className={`${v < 0 ? '' : 'ch'} ${ult === i && v >= 0 ? 'agr' : ''}`} style={v < 0 ? undefined : vars({ p: LAPIS[v][1], q: LAPIS[v][2] })}
            onClick={() => { som('lapis', 1, 0.9 + cor * 0.08); setUlt(i); setM(m.map((x, j) => (j === i ? (x === cor ? -1 : cor) : x))); }}>{i + 1}</button>
        ))}</div>
      </div>
      <div className="pns">{LAPIS.map((p, i) => (
        <button key={p[0]} className={cor === i ? 'on' : ''} aria-pressed={cor === i} style={vars({ c1: p[1], k1: p[2] })} onClick={() => { som('madeira', 0.6, 1 + i * 0.1); setCor(i); }}>
          <svg width="30" height="54" viewBox="0 0 30 54" aria-hidden="true"><path d="M7 20h16v27a5 5 0 0 1-5 5h-6a5 5 0 0 1-5-5z" fill={p[1]} /><path d="M7 20 15 2l8 18z" fill="#fff" /><path d="M11.500 10 15 2l3.500 8z" fill={p[2]} /><path d="M7 26h16" stroke="#fff" strokeWidth="2.5" /></svg>
          <span>{p[0]}</span>
        </button>
      ))}</div>
      <button className="bt" onClick={() => {
        const c = [0, 1, 2, 3].map((i) => m.filter((v) => v === i).length);
        if (!c.some(Boolean)) return ui.toast('Pinte pelo menos uma questão');
        setFim(c);
      }}>Ver como fui</button>
    </Tela>
  );
}

// ── Questões importadas ───────────────────────────────────────

const CERTEZA: [string, string][] = [['Tenho certeza', '#cfe86a'], ['Na dúvida', '#ffe58a'], ['Chutei', '#e9d8ff']];

function Questoes({ k, onClose, onImportar }: { k: string; onClose: () => void; onImportar: () => void }) {
  const { est, muda } = useEstudo(k);
  const todas = est.questoes ?? [];
  const [fila, setFila] = useState<Questao[] | null>(null);
  const [i, setI] = useState(0);
  const [esc, setEsc] = useState<number | null>(null);
  const [r, setR] = useState<{ id: string; cor: Cor4 }[]>([]);
  const [fim, setFim] = useState(false);
  const reg = useRegistro(k);
  const sexta = useSexta(k, 'Questões');
  const salvou = useRef(false);
  const cartao = useRef<HTMLDivElement>(null);
  const conta4 = (l: { cor: Cor4 }[]) => [0, 1, 2, 3].map((x) => l.filter((y) => y.cor === x).length);
  const guarda = () => {
    if (salvou.current || !r.length) return;
    salvou.current = true;
    const m = new Map(r.map((x) => [x.id, x.cor]));
    muda((e) => ({ questoes: (e.questoes ?? []).map((q) => (m.has(q.id) ? { ...q, u: m.get(q.id) } : q)) }));
    reg(conta4(r), 'Banco de questões', 'Questões importadas');
  };
  const sair = () => { guarda(); onClose(); };
  const comeca = (l: Questao[]) => { som('embaralha', 0.6); setFila(l); };

  if (!fila) {
    const grupos: [string, string, Questao[]][] = [
      ['Ainda não fiz', '#e9d8ff', todas.filter((q) => q.u == null)],
      ['Errei ou chutei', '#f8c9f1', todas.filter((q) => (q.u ?? 0) > 0)],
      ['Todas', '#d9ee76', todas],
    ];
    return (
      <Tela k={k} tit="Questões do tema" onClose={onClose}>
        <p className="mut">Escolha por onde começar.</p>
        <div className="gru">{grupos.map(([n, c, l]) => <button key={n} disabled={!l.length} style={vars({ c1: c })} onClick={() => comeca(l)}><b>{l.length}</b>{n}</button>)}</div>
        <button className="bt w" onClick={onImportar}><Traco n="importar" s={20} />Importar mais</button>
      </Tela>
    );
  }
  if (fim) {
    const c = conta4(r);
    const erradas = new Set(r.filter((x) => x.cor > 0).map((x) => x.id));
    const pre = [...new Set(fila.filter((q) => erradas.has(q.id) && q.ponto).map((q) => q.ponto!))];
    return (
      <Tela k={k} tit={titulo(c)} onClose={sair} rolar={fim}>
        <Resultado k={k} c={c} pontos={themeByKey.get(k)!.it} pre={pre} onGuardar={(l) => { guarda(); sexta(l); onClose(); }} />
      </Tela>
    );
  }
  const q = fila[i];
  const dada = r[i];
  const responde = (cert: number) => {
    if (esc == null || dada) return;
    const ok = esc === q.c;
    const cor: Cor4 = ok ? (cert === 0 ? 0 : 1) : cert === 0 ? 3 : 2;
    setR([...r, { id: q.id, cor }]);
    if (ok) { som('brilho', 0.6); mexe(cartao.current?.querySelectorAll('.alt')[esc], 'nt'); } else som('puf', 0.6);
  };
  const segue = () => {
    if (i + 1 >= fila.length) return setFim(true);
    som('carta2', 0.6);
    setI(i + 1);
    setEsc(null);
    if (!calmo()) requestAnimationFrame(() => ini(cartao.current, [{ transform: 'translateX(70px) rotate(3deg)', opacity: 0 }, {}], { duration: 380 }));
  };
  return (
    <Tela k={k} tit={null} onClose={sair} rolar={i}>
      <div className="qpr"><b>{i + 1} de {fila.length}</b><span>{fila.map((_, j) => <i key={j} style={r[j] ? { background: LAPIS[r[j].cor][1] } : undefined} className={j === i ? 'ag' : ''} />)}</span></div>
      <div className="folh qst" ref={cartao}>
        <p className="enu">{q.q}</p>
        {q.alt.map((a, j) => (
          <button key={j} disabled={!!dada} aria-pressed={esc === j} className={`alt ${esc === j ? 'on' : ''} ${dada ? (j === q.c ? 'certa' : esc === j ? 'errada' : 'fora') : ''}`} onClick={() => { som('lapis', 0.8, 1 + j * 0.04); setEsc(j); }}>
            <i>{String.fromCharCode(65 + j)}</i><span>{a}</span>
          </button>
        ))}
        {dada && <div className="cmt"><b style={{ background: LAPIS[dada.cor][1], color: LAPIS[dada.cor][2] }}>{LAPIS[dada.cor][0]}</b>{q.ex && <p>{q.ex}</p>}</div>}
      </div>
      <div className="qpe">
        {dada ? (
          <>
            <button className="bt" onClick={segue}>{i + 1 < fila.length ? 'Próxima' : 'Ver como fui'}</button>
            {i + 1 < fila.length && <button className="bt w" onClick={() => setFim(true)}>Parar aqui</button>}
          </>
        ) : (
          <div className={`cer ${esc == null ? 'off' : ''}`}>{CERTEZA.map(([n, c], j) => <button key={n} disabled={esc == null} style={vars({ c1: c })} onClick={() => responde(j)}>{n}</button>)}</div>
        )}
      </div>
    </Tela>
  );
}

// ── Explicar em 1 minuto ──────────────────────────────────────

const BALAO = 'a34 34 0 0 1 34 34v72a34 34 0 0 1-34 34h-50l-38 34v-34H48a34 34 0 0 1-34-34V48a34 34 0 0 1 34-34z';

function Minuto({ k, onClose, onImportar }: { k: string; onClose: () => void; onImportar: () => void }) {
  const { est } = useEstudo(k);
  const t = themeByKey.get(k)!;
  const [lista, setLista] = useState<string[] | null>(est.pontos?.length ? est.pontos : null);
  const [dito, setDito] = useState<Set<string>>(new Set());
  const [fase, setFase] = useState<'antes' | 'falando' | 'fim'>('antes');
  const [s, setS] = useState(60);
  const sexta = useSexta(k, 'Explicar em 1 minuto');
  const dentro = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (fase !== 'falando') return;
    const ate = Date.now() + 60000;
    const id = setInterval(() => { const r = Math.max(0, Math.ceil((ate - Date.now()) / 1000)); setS(r); if (!r) setFase('fim'); }, 250);
    return () => clearInterval(id);
  }, [fase]);
  const falta = (lista ?? []).filter((x) => !dito.has(x));
  useEffect(() => {
    if (fase !== 'fim') return;
    if (falta.length) som('chime', 0.6); else { festa(); confete(); }
  }, [fase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!lista)
    return (
      <Tela k={k} tit="Explica em 1 minuto" onClose={onClose}>
        <p className="mut">Você fala o tema em voz alta e vai tocando no que já disse. Que pontos não podem faltar?</p>
        <div className="gru dois0">
          <button style={vars({ c1: '#d9ee76' })} onClick={onImportar}><Traco n="importar" s={30} />Importar os meus pontos</button>
          <button style={vars({ c1: '#cfe4ff' })} onClick={() => { som('bolha'); setLista(t.it); }}><Traco n="gabarito" s={30} />Usar o checklist do tema</button>
        </div>
      </Tela>
    );
  const fim = fase === 'fim';
  return (
    <Tela k={k} tit={fim ? (falta.length ? (falta.length > 1 ? `Faltaram ${falta.length} pontos` : 'Faltou 1 ponto') : 'Falou tudo!') : 'Explica em 1 minuto'} onClose={onClose} rolar={fim}>
      <div className="fale">
        <svg viewBox="0 0 220 200" aria-hidden="true">
          <path d={`M48 14h124${BALAO}`} fill="#fff" />
          <path className="blt" pathLength={100} d={`M110 14h62${BALAO}`} fill="none" stroke="var(--k)" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="100" style={{ strokeDashoffset: 100 - (s / 60) * 100 }} />
        </svg>
        <div className="dentro" ref={dentro}><PlanIcon name={t.ic} size={58} /><b>{s}</b></div>
      </div>
      <p className="mut" style={{ textAlign: 'center', marginBottom: 12 }}>{fim ? (falta.length ? 'Os que faltaram voltam na sua sexta.' : 'Esse tema está firme.') : 'Fale em voz alta e toque no que você já disse.'}</p>
      <div className="pts">{lista.map((x) => (
        <button key={x} disabled={fim} aria-pressed={dito.has(x)} className={dito.has(x) ? 'on' : fim ? 'falta' : ''} onClick={() => {
          const z = new Set(dito);
          if (!z.delete(x)) z.add(x);
          som('bolha', 0.6, 0.85 + z.size * 0.06);
          mexe(dentro.current, 'nt');
          setDito(z);
          if (fase === 'falando' && z.size === lista.length) setFase('fim');
        }}>{x}</button>
      ))}</div>
      <button className="bt" onClick={() => {
        if (fase === 'antes') { som('sino', 0.35); setFase('falando'); } else if (fase === 'falando') setFase('fim'); else { sexta(falta); onClose(); }
      }}>{fase === 'antes' ? 'Começar' : fase === 'falando' ? 'Terminei' : falta.length ? 'Guardar para sexta' : 'Fechar'}</button>
    </Tela>
  );
}

// ── Para a sexta: tudo o que ficou marcado nos temas ──────────

export function useSextas() {
  const { data } = useStore();
  return (data.estudo ?? []).filter((e) => e.sexta?.length && themeByKey.has(e.k));
}

export function Sexta({ onClose, onTema }: { onClose: () => void; onTema?: (k: string) => void }) {
  const { snapshot, saveEstudo } = useStore();
  const lista = useSextas();
  const total = lista.reduce((a, e) => a + e.sexta!.length, 0);
  const fecha = () => { som('fecha', 0.7); onClose(); };
  useTela(true, fecha);
  const revi = (k: string, x: string, el: Element) => {
    const e = estudoDe(snapshot().estudo, k);
    som('lapis', 0.9);
    const a = ini(el, [{}, { transform: 'scale(.3) rotate(12deg)', opacity: 0 }], { duration: 260, fill: 'forwards' });
    const vai = () => saveEstudo({ ...e, sexta: (e.sexta ?? []).filter((y) => y !== x) });
    if (a) a.onfinish = vai; else vai();
  };
  return (
    <Porta>
      <div className="nx on" role="dialog" aria-modal="true" aria-label="Para a sexta" style={vars({ c: '#e9d8ff', k: '#5a3d99' })}>
        <div className="nxi">
          <div className="nxt"><button className="cir" onClick={fecha} aria-label="Fechar">✕</button><span>Revisão de sexta</span></div>
          <h1>{total ? (total > 1 ? `${total} pontos para rever` : '1 ponto para rever') : 'Tudo revisto'}</h1>
          <p className="mut">{total ? 'Reviu? Toque no ponto e ele sai da lista.' : 'O que você errar nos testes aparece aqui.'}</p>
          {lista.map((e) => {
            const t = themeByKey.get(e.k)!, sp = specOf.get(t.e)!;
            return (
              <div key={e.k} className="folh sxt" style={vars({ c: sp.c, k: sp.k })}>
                <button className="sxh" onClick={() => onTema?.(e.k)} disabled={!onTema}><span className="cir"><PlanIcon name={t.ic} size={24} /></span><b>{t.n}</b></button>
                <div className="pts">{e.sexta!.map((x) => <button key={x} onClick={(ev) => revi(e.k, x, ev.currentTarget)}>{x}</button>)}</div>
              </div>
            );
          })}
        </div>
      </div>
    </Porta>
  );
}
