// O caderno de revisão rápida: folhas que viram, um quadrado por tema, canetas e marca-texto.
// Mexe direto no DOM (a dobra da folha e o texto editável não combinam com React);
// quem guarda os dados é a página, pelas funções de Acoes.
import { papel, som, type Som } from '../logic/sons';

export interface AreaCad { id: string; nn: string; ic: string; c: string; b: string; k: string }
export interface TemaCad { k: string; n: string; a: string; e: string; p: number; ic: string }
export interface Vivo { txt: string; ok: boolean; d: string; err: { t: string; o: string }[] } // o que muda em cada tema
export type Ordem = 'plano' | 'cai'; // dia do plano ou o que mais cai
export interface Acoes {
  ordem(o: Ordem): void;
  grava(k: string, html: string): void;
  visto(k: string, ponto: string): void;
  fechou(): void;
}
interface Pag { a: AreaCad; i: number; dv?: TemaCad[]; ts?: TemaCad[]; vazia?: boolean }
type Prova = { lista: string[]; rever: string[]; i: number };
type Folha = { el: HTMLElement; p(x: number): void };

const CORES = ['#2e4a7f', '#a63a78'];
const MARCAS: [string, string][] = [['#d9ee76', 'verde'], ['#f8c9f1', 'rosa'], ['#fff3b0', 'amarelo']];
const MAX = 10;
const ULT = 'yasr1-caderno-pag';

const semTag = (h: string) => h.replace(/<[^>]*>/g, '').replace(/\u200b|&nbsp;/g, ' ').trim();
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** só passa o que as canetas do caderno sabem fazer (o texto pode vir de um backup) */
export function limpaHtml(h: string): string {
  const doc = new DOMParser().parseFromString(h, 'text/html');
  const anda = (n: Node): string => {
    if (n.nodeType === 3) return esc((n.textContent ?? '').replace(/\u200b/g, ''));
    if (n.nodeType !== 1) return '';
    const e = n as HTMLElement;
    const d = [...e.childNodes].map(anda).join('');
    const t = e.tagName.toLowerCase();
    if (t === 'script' || t === 'style') return '';
    if (t === 'br') return '<br>';
    if (t === 'b' || t === 'strong') return d && `<b>${d}</b>`;
    if (t === 'div' || t === 'p') return `<div>${d}</div>`;
    if (t === 'ul' || t === 'ol') return `<ul>${d}</ul>`;
    if (t === 'li') return `<li>${d}</li>`;
    if (t === 'mark') return d && `<mark data-c="${/^[0-2]$/.test(e.dataset.c ?? '') ? e.dataset.c : 0}">${d}</mark>`;
    if (t === 'font') return CORES.includes((e.getAttribute('color') ?? '').toLowerCase()) ? `<font color="${e.getAttribute('color')!.toLowerCase()}">${d}</font>` : d;
    return d;
  };
  const r = [...doc.body.childNodes].map(anda).join('');
  return semTag(r) ? r : '';
}

const seta = (d: string) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const caneta = (c: string) => `<svg width="24" height="74" viewBox="0 0 24 74"><path d="M12 1l5 13H7z" fill="#e9e5f2"/><path d="M12 1l1.9 5h-3.8z" fill="${c}"/><rect x="5" y="14" width="14" height="60" rx="3" fill="${c}"/><rect x="5" y="24" width="14" height="5" fill="#fff" opacity=".75"/><rect x="8" y="33" width="3" height="38" rx="1.5" fill="#fff" opacity=".3"/></svg>`;
const marcador = (c: string) => `<svg width="30" height="74" viewBox="0 0 30 74"><path d="M10 3l10-2v13H10z" fill="${c}"/><path d="M8 13h14l3 9H5z" fill="#fff"/><rect x="3" y="22" width="24" height="52" rx="5" fill="${c}"/><rect x="3" y="32" width="24" height="9" fill="#fff" opacity=".6"/></svg>`;
const ESTOJO = `<button class="cn" data-c0="0" aria-label="Caneta azul: de cabeça">${caneta('#8fb4f5')}</button><button class="cn" data-c0="1" aria-label="Caneta rosa: completei com o material">${caneta('#e58cc0')}</button><span class="sp"></span>${MARCAS.map(([c, n], i) => `<button class="cn" data-m="${i}" aria-label="Marca-texto ${n}">${marcador(c)}</button>`).join('')}<span class="sp"></span>
<button class="fr" data-m="3" aria-label="Apagar grifo"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"><path d="M9 20l-5.5-5.5a2 2 0 010-2.8l8-8a2 2 0 012.8 0l5.5 5.5a2 2 0 010 2.8L12 20zM7.5 8.5l7 7M8 20h12"/></svg></button><button class="fr" data-x="b" aria-label="Negrito">B</button>
<button class="fr" data-x="li" aria-label="Lista com bolinhas"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10 6h10M10 12h10M10 18h10"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="4"/></svg></button><button class="fr" data-x="un" aria-label="Desfazer"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4L3.5 8.5 8 13M4 8.5h10a6 6 0 010 12h-4"/></svg></button>`;
const CASCO = `<div class="tela cad"><div class="topo"><button class="r sair" aria-label="Fechar o caderno">✕</button><div class="m"></div><button class="r ant" aria-label="Página anterior">${seta('M15 5l-7 7 7 7')}</button><button class="r prx" aria-label="Próxima página">${seta('M9 5l7 7-7 7')}</button><button class="r tp" aria-label="Tampar grifos"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 9c2.5 4 5.5 6 9 6s6.5-2 9-6M12 15v4M6 13.5l-2 3M18 13.5l2 3"/></svg><span>Tampar</span></button></div><div class="mesa"><div class="abas"></div><div class="capad"><div class="palco"><div class="esp"></div></div></div></div></div>
<div class="zm"><div class="fi" role="dialog" aria-modal="true"><div class="zp" style="display:contents"></div><div class="est">${ESTOJO}</div></div><div class="resp"><button class="bt w" data-r="0">Preciso rever</button><button class="bt l" data-r="1">Lembrei</button></div></div>
<div class="dica" role="status"></div><div class="med"></div><div class="medida"></div>`;

export function montaCaderno(areas: AreaCad[], temas: TemaCad[], icone: (n: string, s: number) => string, vivos0: Map<string, Vivo>, ordem0: Ordem, acoes: Acoes) {
  const raiz = document.createElement('div');
  raiz.className = 'cdn tudo';
  raiz.innerHTML = CASCO;
  document.body.append(raiz);
  const $ = <T extends HTMLElement = HTMLElement>(s: string, e: Element = raiz) => e.querySelector<T>(s)!;
  const $$ = (s: string, e: Element = raiz) => [...e.querySelectorAll<HTMLElement>(s)];
  const fim = new AbortController();
  const ouve = (alvo: EventTarget, ev: string, f: (e: any) => void, o: AddEventListenerOptions = {}) => alvo.addEventListener(ev, f, { ...o, signal: fim.signal });
  const calmo = () => document.documentElement.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── páginas ────────────────────────────────────────────────
  let vivos = vivos0;
  const V = (k: string): Vivo => vivos.get(k) ?? { txt: '', ok: false, d: '', err: [] };
  const escrito = (k: string) => !!semTag(V(k).txt);
  const TK = new Map(temas.map((t) => [t.k, t]));
  let PG: Pag[] = [], at = 0, pena = 0;
  const inicio = new Map<string, number>(); // página em que cada área abre
  const pagDe = new Map<string, number>();
  const corDe = new Map<string, number>();
  let ordem = ordem0, feita = '';
  // os temas chegam do que mais cai para o que menos cai; na ordem do plano, vale o dia de cada um
  const naOrdem = () => (ordem === 'cai' ? temas : [...temas].sort((x, y) => (V(x.k).d || '9').localeCompare(V(y.k).d || '9')));
  /** distribui os temas nas folhas; se a ordem mudou, continua no mesmo lugar em que ela estava */
  function organiza() {
    const lista = naOrdem(), chave = lista.map((t) => t.k).join();
    if (chave === feita) return;
    feita = chave;
    const ali = PG[at], tema = ali?.ts?.[0].k;
    PG = [];
    const poe = (p: Omit<Pag, 'i'>) => PG.push({ ...p, i: PG.length });
    for (const a of areas) {
      const l = lista.filter((t) => t.a === a.id);
      if (PG.length % 2) poe({ a, vazia: true }); // a abertura da área fica sempre à esquerda
      inicio.set(a.id, PG.length);
      poe({ a, dv: l });
      l.forEach((t, i) => { corDe.set(t.k, i % 5); pagDe.set(t.k, PG.length + Math.floor(i / 4)); });
      for (let i = 0; i < l.length; i += 4) poe({ a, ts: l.slice(i, i + 4) });
    }
    if (PG.length % 2) poe({ a: areas[areas.length - 1], vazia: true });
    if (ali) at = tema ? pagDe.get(tema)! : inicio.get(ali.a.id)!;
  }
  organiza();

  let arma: number | null = null, prova: Prova | null = null, zk: string | null = null;
  let tampa = false, virando = false, aberto = false, sujo = false;
  try { at = Math.max(0, Math.min(PG.length - 1, Number(localStorage.getItem(ULT)) || 0)); } catch { /* ignore */ }
  const palco = $('.palco'), zm = $('.zm'), zp = $('.zp'), med = $('.med'), cad = $('.cad');
  const dois = () => innerWidth > innerHeight || innerWidth >= 700;
  const grande = () => innerHeight > 600 && innerWidth >= 700;
  const lado = () => palco.clientWidth / (dois() ? 2 : 1);
  const passoP = () => (dois() ? 2 : 1);
  const pinta0 = (e: HTMLElement, a: AreaCad) => { for (const x of ['c', 'b', 'k'] as const) e.style.setProperty(`--${x}`, a[x]); };

  function linhas(h: string) {
    if (!semTag(h)) return 0;
    med.innerHTML = '<div class="ed"></div>';
    const e = med.firstElementChild as HTMLElement;
    e.innerHTML = h;
    return Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight));
  }

  function quadrado(t: TemaCad) {
    const v = V(t.k), n = v.ok ? v.err.length : 0;
    const corpo = escrito(t.k) ? `<div class="tx">${v.txt}</div>` : `<div class="vz">${v.ok ? 'Pronto para escrever' : v.d ? `Estudar em ${v.d.slice(8)}/${v.d.slice(5, 7)}` : 'Ainda não estudei'}</div>`;
    return `<div class="q k${corDe.get(t.k)} ${v.ok ? '' : 'z'}" role="button" tabindex="0" data-k="${t.k}" aria-label="Abrir ${esc(t.n)}"><h3><em>${icone(t.ic, 22)}</em><span><b>${esc(t.n)}</b></span>${n ? `<i title="Pontos que você errou">${n}</i>` : ''}</h3>${corpo}</div>`;
  }
  function folha(i: number, pos: '' | 'esq' | 'dir') {
    const p = PG[i], el = document.createElement('div');
    el.className = `folha ${pos}`;
    el.style.width = `${lado()}px`;
    if (!p) return el;
    pinta0(el, p.a);
    if (p.dv) {
      el.className += ' dv';
      el.innerHTML = `<div class="cab"><span class="gi">${icone(p.a.ic, innerHeight > 600 ? 54 : 36)}</span><div><h2>${p.a.nn}</h2><p>${p.dv.filter((t) => escrito(t.k)).length} de ${p.dv.length} temas escritos</p></div></div><div class="ord" role="radiogroup" aria-label="Ordem dos temas">${([['plano', 'Ordem do plano'], ['cai', 'O que mais cai']] as const).map(([o, n]) => `<button role="radio" aria-checked="${ordem === o}" class="${ordem === o ? 'on' : ''}" data-o="${o}">${n}</button>`).join('')}</div><div class="sl">${p.dv.map((t) => `<button class="su ${V(t.k).ok ? 'feito' : ''}" data-p="${pagDe.get(t.k)}"><span class="bo">${icone(t.ic, 20)}</span><span class="no">${esc(t.n)}</span><i></i><em>${pagDe.get(t.k)! + 1}</em></button>`).join('')}</div>`;
    } else if (p.ts) el.innerHTML = `<div class="hd"><span>${[...new Set(p.ts.map((t) => t.e))].join(' e ')}</span><b>${i + 1}</b></div><div class="gq">${p.ts.map(quadrado).join('')}</div>`;
    // mede fora da tela: a letra encolhe até o texto caber no quadrado
    const s = $('.medida');
    s.className = `medida ${dois() ? '' : 'um'}`;
    s.style.width = `${lado()}px`;
    s.style.height = `${palco.clientHeight}px`;
    el.style.left = '0';
    s.append(el);
    for (const h of $$('.q h3', el)) {
      const x = $('span', h);
      const cheio = parseFloat(getComputedStyle(x).fontSize);
      const cabe = (min: number) => { let f = cheio; x.style.fontSize = ''; while (x.scrollWidth > x.clientWidth && f > min) x.style.fontSize = `${(f -= 0.5)}px`; return x.scrollWidth <= x.clientWidth; };
      // palavra comprida demais (Otorrinolaringologia): o desenho cede o lugar para o nome
      if (!cabe(12)) { h.classList.add('ap'); cabe(9); }
    }
    const tam = grande() ? 17.5 : 13.5;
    const fs = $$('.tx', el).map((x) => {
      let f = tam;
      x.style.setProperty('--fs', `${f}px`);
      while (x.scrollHeight > x.clientHeight + 1 && f > 9.5) x.style.setProperty('--fs', `${(f -= 0.5)}px`);
      return [x, f] as const;
    });
    const mn = Math.max(Math.min(99, ...fs.map((x) => x[1])), grande() ? 14 : 11);
    for (const [x, f] of fs) x.style.setProperty('--fs', `${Math.min(f, mn)}px`);
    if (pos === 'dir') el.style.left = `${lado()}px`;
    el.remove();
    return el;
  }

  function moldura() {
    $('.dica').classList.remove('on');
    const p = PG[at], par = dois() && PG[at + 1];
    pinta0(cad, p.a);
    $('.m').innerHTML = `${p.a.nn}<small>${par ? `<u>páginas </u>${at + 1} e ${at + 2}` : `<u>página </u>${at + 1}`} de ${PG.length}</small>`;
    cad.classList.toggle('um', !dois());
    cad.classList.toggle('tampa', tampa);
    $('.tp').classList.toggle('on', tampa);
    $('.tp span').textContent = tampa ? 'Destampar' : 'Tampar';
    $('.tp').setAttribute('aria-pressed', String(tampa));
    $$('.abas button').forEach((b, i) => b.classList.toggle('on', areas[i] === p.a));
    try { localStorage.setItem(ULT, String(at)); } catch { /* ignore */ }
  }
  let E: HTMLElement, D: HTMLElement | null = null;
  function mostra() {
    organiza();
    if (dois()) at -= at % 2;
    sujo = false;
    const rol = $('.sl', palco)?.scrollTop ?? 0;
    $$('.folha', palco).forEach((x) => x.remove());
    moldura();
    palco.prepend((E = folha(at, dois() ? 'esq' : '')));
    D = null;
    if (dois()) palco.prepend((D = folha(at + 1, 'dir')));
    const sl = $('.sl', palco);
    if (sl) sl.scrollTop = rol;
  }

  // ── virar: a folha dobra em tiras, com uma página na frente e outra no verso ──
  function faz(frente?: HTMLElement | null, verso?: HTMLElement | null): Folha {
    const w = lado(), N = innerWidth >= 1000 ? 9 : 7, tw = w / N;
    const el = document.createElement('div');
    el.className = 'lf';
    el.style.cssText = `left:${dois() ? w : 0}px;width:${w}px`;
    let pai = el;
    const ts: HTMLElement[][] = [];
    for (let i = 0; i < N; i++) {
      const t = document.createElement('div');
      t.className = 'tr';
      t.style.cssText = `width:${tw}px;left:${i ? tw : 0}px`;
      t.innerHTML = '<div class="fc"></div><div class="fc vs"></div>';
      const [f, v] = [...t.children] as HTMLElement[];
      const copia = (o: HTMLElement | null | undefined, onde: HTMLElement, x: number) => {
        if (!o) return;
        const c = o.cloneNode(true) as HTMLElement;
        c.style.left = `${x}px`;
        c.style.visibility = '';
        onde.append(c);
      };
      copia(frente, f, -i * tw);
      copia(verso, v, -(w - (i + 1) * tw));
      const [a, b] = [f, v].map((o) => { const s = document.createElement('div'); s.className = 'sb'; o.append(s); return s; });
      pai.append(t);
      pai = t;
      ts.push([t, a, b]);
    }
    palco.append(el);
    return {
      el,
      p(x) {
        const B = Math.sin(Math.PI * x) * 56;
        ts.forEach(([t, a, b], i) => {
          t.style.transform = `rotateY(${i ? B / (N - 1) : -(180 * x + B * 0.5 * (1 - x))}deg)`;
          a.style.opacity = b.style.opacity = String(Math.sin(Math.PI * x) * 0.17 * (1 - i / N));
        });
      },
    };
  }
  const anda = (l: Folha, de: number, ate: number, ms: number) => new Promise<void>((r) => {
    const t0 = performance.now();
    const f = (t: number) => {
      const u = Math.min(1, Math.max(0, (t - t0) / ms));
      l.p(de + (ate - de) * (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2));
      if (u < 1) requestAnimationFrame(f); else r();
    };
    requestAnimationFrame(f);
  });
  function prepara(n: number) {
    const fr = n > at;
    let l: Folha, volta = () => {};
    const troca = (velha: HTMLElement, nova: HTMLElement) => {
      velha.style.visibility = 'hidden';
      palco.prepend(nova);
      volta = () => { nova.remove(); velha.style.visibility = ''; };
    };
    if (dois()) {
      const nE = folha(n, 'esq'), nD = folha(n + 1, 'dir');
      if (fr) { l = faz(D, nE); troca(D!, nD); } else { l = faz(nD, E); l.p(1); troca(E, nE); }
    } else if (fr) { l = faz(E); troca(E, folha(n, '')); } else { l = faz(folha(n, '')); l.p(1); }
    return { l, fr, fica() { at = n; mostra(); l.el.remove(); }, volta() { volta(); l.el.remove(); } };
  }
  const pronto = () => { virando = false; if (sujo && !zk) mostra(); };
  async function ir(n: number) {
    if (dois()) n -= n % 2;
    n = Math.max(0, Math.min(PG.length - 1, n));
    if (virando || n === at) return;
    papel();
    if (calmo()) { at = n; return mostra(); }
    virando = true;
    const x = prepara(n), extra = Math.min(2, Math.floor(Math.abs(n - at) / passoP()) - 1);
    const ps = [anda(x.l, x.fr ? 0 : 1, x.fr ? 1 : 0, 640)];
    for (let i = 0; i < extra; i++) {
      const y = faz();
      y.el.style.zIndex = String(x.fr ? 6 - i : 8 + i);
      y.p(x.fr ? 0 : 1);
      ps.push(new Promise((r) => setTimeout(() => { papel(); void anda(y, x.fr ? 0 : 1, x.fr ? 1 : 0, 480).then(() => { y.el.remove(); r(); }); }, i * 110)));
    }
    await Promise.all(ps);
    x.fica();
    pronto();
  }

  // arrastar a folha com o dedo
  let d: { x: number; y: number; id: number; lx: number; lt: number; v: number; k: number; q: number; o?: ReturnType<typeof prepara> } | null = null;
  let arr = 0;
  ouve(palco, 'pointerdown', (e: PointerEvent) => { if (!virando) d = { x: e.clientX, y: e.clientY, id: e.pointerId, lx: e.clientX, lt: performance.now(), v: 0, k: 0, q: 0 }; });
  ouve(window, 'pointermove', (e: PointerEvent) => {
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.o) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { d = null; return; }
      if (Math.abs(dx) < 12) return;
      arr = performance.now();
      const n = at + (dx < 0 ? 1 : -1) * passoP();
      if (n < 0 || n >= PG.length) { d = null; return; }
      if (calmo()) { d = null; void ir(n); return; }
      papel();
      virando = true;
      d.o = prepara(n);
    }
    const w = lado() * (dois() ? 1.7 : 1.05), t = performance.now();
    d.v = (e.clientX - d.lx) / Math.max(1, t - d.lt);
    d.lx = e.clientX;
    d.lt = t;
    d.k = Math.min(1, Math.max(0, (d.o.fr ? -dx : dx) / w));
    const c = Math.acos(1 - 2 * d.k) / Math.PI;
    d.q = d.o.fr ? c : dois() ? 1 - c : 0.58 * (1 - d.k);
    d.o.l.p(d.q);
  });
  const larga = async (e: PointerEvent) => {
    if (!d || e.pointerId !== d.id) return;
    const x = d;
    d = null;
    if (!x.o) return;
    arr = performance.now();
    const v = x.v * (x.o.fr ? -1 : 1), vai = (x.k > 0.25 && v > -0.3) || v > 0.45, al = x.o.fr === vai ? 1 : 0;
    await anda(x.o.l, x.q, al, 120 + 380 * Math.abs(al - x.q));
    if (vai) x.o.fica(); else x.o.volta();
    pronto();
  };
  ouve(window, 'pointerup', larga);
  ouve(window, 'pointercancel', larga);
  ouve(palco, 'touchmove', (e: TouchEvent) => { if (d?.o) e.preventDefault(); }, { passive: false });
  ouve(palco, 'click', (e: MouseEvent) => {
    if (virando || performance.now() - arr < 350) return;
    const t = e.target as Element, m = t.closest('mark');
    if (m && tampa) { m.classList.toggle('v'); som('bolhona', 0.6); return; }
    const o = t.closest<HTMLElement>('[data-o]')?.dataset.o as Ordem | undefined;
    if (o) {
      if (o === ordem) return;
      ordem = o;
      som('embaralha', 0.6);
      acoes.ordem(o);
      mostra();
      if (!calmo()) $$('.sl .su', palco).slice(0, 14).forEach((x, i) => x.animate([{ transform: 'translateX(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: i * 25, fill: 'backwards', easing: 'cubic-bezier(.3,1.3,.5,1)' }));
      return;
    }
    const b = t.closest<HTMLElement>('[data-p]');
    if (b) return void ir(Number(b.dataset.p));
    const q = t.closest<HTMLElement>('.q');
    if (q) abreQ(q.dataset.k!, q);
  });
  ouve(palco, 'keydown', (e: KeyboardEvent) => {
    const q = (e.target as Element).closest<HTMLElement>('.q');
    if (q && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abreQ(q.dataset.k!, q); }
  });

  // ── quadrado aberto ────────────────────────────────────────
  const ed = () => zp.querySelector<HTMLElement>('.ed');
  const foco = () => !!ed() && document.activeElement === ed();
  let hist: string[] = [''], tm = 0, dt = 0;
  let base = ''; // o texto como estava na última vez que abriu ou guardou
  function dica(t: string) {
    const x = $('.dica');
    x.textContent = t;
    // com um quadrado aberto, o aviso fica acima do estojo para não cobrir as canetas
    const et = zk && !prova ? $('.est').getBoundingClientRect().top : 0;
    x.style.bottom = et ? `${innerHeight - et + 8}px` : '';
    x.classList.add('on');
    clearTimeout(dt);
    dt = window.setTimeout(() => x.classList.remove('on'), 2600);
  }
  function abreQ(k: string, de?: HTMLElement) {
    zk = k;
    const t = TK.get(k)!, v = V(k), ler = tampa || !!prova;
    zm.className = `zm on k${corDe.get(k)}${ler ? ' tampa ler' : ''}${prova ? ' prova' : ''}`;
    pinta0(zm, areas.find((a) => a.id === t.a)!);
    const sub = prova ? `${prova.i + 1} de ${prova.lista.length}` : `${t.e}, ${t.p} ${t.p === 1 ? 'questão' : 'questões'} no PSU`;
    const erros = ler ? '' : v.err.map((x, j) => `<div class="er"><small>${x.o ? `Você errou em ${esc(x.o)}` : 'Você marcou para rever'}</small><b>${esc(x.t)}</b><div><button data-l="${j}">Levar para a folha</button><button data-t="${j}">Já sei</button><span></span></div></div>`).join('');
    zp.innerHTML = `<header><em>${icone(t.ic, 30)}</em><h2><b>${esc(t.n)}</b><small>${esc(sub)}</small></h2><button class="r" data-z="x" aria-label="${prova ? 'Sair' : 'Guardar e fechar'}">${prova ? '✕' : '✓'}</button></header><div class="cor">${erros}<div class="ed" ${ler ? '' : 'contenteditable="true"'} role="textbox" aria-multiline="true" aria-label="Resumo de ${esc(t.n)}" spellcheck="false" data-p="${ler ? 'Este quadrado ainda está em branco.' : 'O que você lembra, sem olhar o material?'}"></div></div><div class="lin"></div>`;
    ed()!.innerHTML = v.txt;
    faltam();
    cabeTudo();
    armar(null);
    hist = [ed()!.innerHTML];
    base = limpaHtml(v.txt);
    som('folha2', 0.6);
    if (!de || calmo()) return;
    const fi = $('.fi'), o = de.getBoundingClientRect(), f = fi.getBoundingClientRect();
    fi.animate([{ transform: `translate(${o.left + o.width / 2 - f.left - f.width / 2}px,${o.top + o.height / 2 - f.top - f.height / 2}px) scale(${o.width / f.width},${o.height / f.height})`, opacity: 0.5 }, { transform: 'none', opacity: 1 }], { duration: 330, easing: 'cubic-bezier(.3,1.25,.5,1)' });
  }
  /** diminui a letra até o resumo aparecer inteiro, sem deslizar (com o teclado aberto não mexe) */
  function cabeTudo() {
    const c = zp.querySelector<HTMLElement>('.cor');
    if (!c || !ed() || zm.classList.contains('kb')) return;
    zp.style.removeProperty('--fz');
    let f = parseFloat(getComputedStyle(ed()!).fontSize);
    while (c.scrollHeight > c.clientHeight + 1 && f > 12) zp.style.setProperty('--fz', `${(f -= 0.5)}px`);
    conta();
  }
  /** aparece um erro por vez, para a folha não sumir debaixo deles */
  function faltam() {
    const l = $$('.er', zp);
    if (l.length) $('span', l[0]).textContent = l.length > 1 ? `mais ${l.length - 1}` : '';
  }
  function conta() {
    // conta as linhas do jeito que aparecem na folha dela: mesma largura e mesmo tamanho de letra
    const cs = getComputedStyle(ed()!);
    med.style.width = `${ed()!.clientWidth - parseFloat(cs.paddingLeft) * 2}px`;
    med.style.setProperty('--fz', cs.fontSize);
    const n = linhas(ed()!.innerHTML), l = $('.lin', zp);
    l.textContent = n > MAX ? `${n - MAX} ${n - MAX > 1 ? 'linhas' : 'linha'} a mais. O que dá para cortar?` : n ? `${n} de ${MAX} linhas` : 'Só o que você esqueceria. Até 10 linhas.';
    l.classList.toggle('ch', n > MAX);
  }
  function guarda() {
    clearTimeout(tm);
    const e = ed();
    if (!zk || !e || prova || tampa) return;
    const h = limpaHtml(e.innerHTML), v = V(zk);
    conta();
    if (h === base) return;
    base = h;
    vivos.set(zk, { ...v, txt: h, ok: v.ok || !!h });
    acoes.grava(zk, h);
  }
  const passo = () => { const h = ed()?.innerHTML; if (h != null && hist[hist.length - 1] !== h) { hist.push(h); if (hist.length > 60) hist.shift(); } };
  function fechaQ() {
    guarda();
    ed()?.blur();
    const k = zk;
    zk = null;
    zm.className = 'zm';
    zp.innerHTML = '';
    if (prova) return fecha();
    mostra();
    som('lapis', 0.5);
    const q = palco.querySelector(`.q[data-k="${k}"]`);
    if (q && !calmo()) q.animate([{ transform: 'scale(1.07)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,1.6,.5,1)' });
  }
  ouve(zm, 'click', (e: MouseEvent) => {
    const t = e.target as Element, b = t.closest<HTMLElement>('button'), m = t.closest('mark');
    if (m && zm.classList.contains('tampa')) { m.classList.toggle('v'); som('bolhona', 0.6); return; }
    if (t === zm && !prova) return fechaQ();
    if (!b || !zk && !b.dataset.z) return;
    if (b.dataset.z === 'x' || b.dataset.z === 'sai') return fechaQ();
    if (b.dataset.z === 'de') { prova = { lista: prova!.rever, rever: [], i: 0 }; return carta(); }
    const j = b.dataset.l ?? b.dataset.t;
    if (j == null) return;
    const v = V(zk!), x = v.err[Number(j)];
    if (!x) return;
    if (b.dataset.l != null) {
      passo();
      const l = document.createElement('div');
      l.innerHTML = `<font color="${CORES[1]}"><b>${esc(x.t)}:</b> </font>`;
      ed()!.append(l);
      passo();
      som('carimbo', 0.7);
      dica('Entrou no fim. Complete com as suas palavras.');
    } else som('puf', 0.6);
    guarda();
    vivos.set(zk!, { ...V(zk!), err: v.err.filter((y) => y !== x) });
    acoes.visto(zk!, x.t);
    b.closest('.er')!.remove();
    faltam();
    cabeTudo();
    $$('.er', zp).forEach((c, i) => c.querySelectorAll<HTMLElement>('button').forEach((y) => { if (y.dataset.l != null) y.dataset.l = String(i); else y.dataset.t = String(i); }));
  });

  // ── escrever ───────────────────────────────────────────────
  const tinta = () => { document.execCommand('styleWithCSS', false, 'false'); document.execCommand('foreColor', false, CORES[pena]); };
  /** escrever logo depois de um grifo não continua grifando */
  function saiGrifo() {
    const s = getSelection();
    const n = s?.anchorNode;
    if (!s || !n || !s.isCollapsed || !ed()?.contains(n)) return;
    const m = (n.nodeType === 3 ? n.parentElement : (n as Element))?.closest('mark');
    if (!m) return;
    const r = document.createRange();
    r.setStart(n, s.anchorOffset);
    r.setEnd(m, m.childNodes.length);
    if (r.toString().replace(/\u200b/g, '')) return;
    const z = document.createTextNode('\u200b');
    m.after(z);
    s.collapse(z, 1);
  }
  ouve(zp, 'beforeinput', (e: InputEvent) => { if (!e.isComposing && /^insert(Text|Paragraph)/.test(e.inputType)) saiGrifo(); });
  ouve(zp, 'input', () => {
    const e = ed()!;
    if (e.innerHTML === '<br>') e.innerHTML = '';
    clearTimeout(tm);
    tm = window.setTimeout(() => { passo(); guarda(); cabeTudo(); }, 600);
  });
  ouve(zp, 'paste', (e: ClipboardEvent) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData?.getData('text/plain') ?? ''); });
  ouve(zp, 'drop', (e: DragEvent) => e.preventDefault());
  const ajeita = () => setTimeout(() => { if (foco() && getSelection()?.isCollapsed) { saiGrifo(); tinta(); } }, 40);
  ouve(zp, 'focusin', ajeita);
  ouve(zp, 'pointerup', ajeita);

  // marca-texto: passa o dedo por cima das palavras
  function ponto(x: number, y: number): Range | null {
    const c = document as Document & { caretPositionFromPoint?(x: number, y: number): { offsetNode: Node; offset: number } | null };
    if (c.caretRangeFromPoint) return c.caretRangeFromPoint(x, y);
    const p = c.caretPositionFromPoint?.(x, y);
    if (!p) return null;
    const r = document.createRange();
    r.setStart(p.offsetNode, p.offset);
    return r;
  }
  function faixa(a: Range | null, b: Range | null): Range | null {
    const e = ed();
    if (!a || !b || !e?.contains(a.startContainer) || !e.contains(b.startContainer)) return null;
    const [i, f] = a.compareBoundaryPoints(Range.START_TO_START, b) > 0 ? [b, a] : [a, b];
    const r = document.createRange();
    r.setStart(i.startContainer, i.startOffset);
    r.setEnd(f.startContainer, f.startOffset);
    let n = r.startContainer, o = r.startOffset;
    if (n.nodeType === 3) { const s = (n as Text).data; while (o > 0 && !/\s/.test(s[o - 1])) o--; r.setStart(n, o); }
    n = r.endContainer;
    o = r.endOffset;
    if (n.nodeType === 3) { const s = (n as Text).data; while (o < s.length && !/\s/.test(s[o])) o++; r.setEnd(n, o); }
    return r;
  }
  function pinta(r: Range | null, c: number) {
    if (!r) return;
    const w = document.createTreeWalker(ed()!, 4), l: [Text, number, number][] = [];
    while (w.nextNode()) {
      const n = w.currentNode as Text;
      if (!r.intersectsNode(n)) continue;
      const a = n === r.startContainer ? r.startOffset : 0, b = n === r.endContainer ? r.endOffset : n.length;
      if (b > a && n.data.slice(a, b).trim()) l.push([n, a, b]);
    }
    if (!l.length) return;
    passo();
    for (const [n0, a, b] of l) {
      let n = n0;
      if (b < n.length) n.splitText(b);
      if (a > 0) n = n.splitText(a);
      const m = n.parentElement?.closest('mark');
      if (m && ed()!.contains(m)) {
        // recorta o grifo antigo: sobra só o que está fora do trecho novo
        const parte = (ini: boolean) => {
          const x = document.createRange();
          if (ini) { x.setStart(m, 0); x.setEndBefore(n); } else { x.setStartAfter(n); x.setEnd(m, m.childNodes.length); }
          const y = document.createElement('mark');
          y.dataset.c = m.dataset.c;
          y.append(x.extractContents());
          if (y.textContent) m.parentNode!.insertBefore(y, ini ? m : m.nextSibling);
        };
        parte(true);
        parte(false);
        while (m.firstChild) m.parentNode!.insertBefore(m.firstChild, m);
        m.remove();
      }
      if (c < 3) { const y = document.createElement('mark'); y.dataset.c = String(c); n.replaceWith(y); y.append(n); }
    }
    som(c < 3 ? 'lapis2' : 'borracha', 0.7);
    passo();
    guarda();
  }
  let g: { a: Range | null; id: number; r: Range | null } | null = null;
  const limpaP = () => $$('.prv').forEach((x) => x.remove());
  ouve(zp, 'pointerdown', (e: PointerEvent) => {
    if (arma == null || !(e.target as Element).closest('.ed')) return;
    e.preventDefault();
    const a = ponto(e.clientX, e.clientY);
    g = { a, id: e.pointerId, r: faixa(a, a) };
  });
  ouve(zp, 'touchstart', (e: TouchEvent) => { if (arma != null && (e.target as Element).closest('.ed')) e.preventDefault(); }, { passive: false });
  ouve(window, 'pointermove', (e: PointerEvent) => {
    if (!g || e.pointerId !== g.id || arma == null) return;
    const r = faixa(g.a, ponto(e.clientX, e.clientY));
    if (!r) return;
    g.r = r;
    limpaP();
    for (const q of r.getClientRects()) {
      if (q.width < 2) continue;
      const x = document.createElement('div');
      x.className = 'prv';
      x.style.cssText = `left:${q.left}px;top:${q.top + 3}px;width:${q.width}px;height:${q.height - 5}px;background:${['#d5ea5c', '#f9b3e8', '#ffe46b', '#c8c3d6'][arma]}`;
      raiz.append(x);
    }
  });
  ouve(window, 'pointerup', (e: PointerEvent) => { if (!g || e.pointerId !== g.id) return; const r = g.r; g = null; limpaP(); if (arma != null) pinta(r, arma); });
  ouve(window, 'pointercancel', () => { g = null; limpaP(); });

  function armar(i: number | null) {
    arma = i;
    zm.classList.toggle('arma', i != null);
    const e = ed();
    if (e && !tampa && !prova) e.contentEditable = i == null ? 'true' : 'false';
    const liga = (b: HTMLElement, o: boolean) => { b.classList.toggle('on', o); b.setAttribute('aria-pressed', String(o)); };
    $$('[data-m]').forEach((b) => liga(b, Number(b.dataset.m) === i));
    $$('[data-c0]').forEach((b) => liga(b, i == null && Number(b.dataset.c0) === pena));
  }
  const estojo = $('.est');
  // o toque no estojo não pode tirar o cursor da folha
  ouve(estojo, 'pointerdown', (e: Event) => { if ((e.target as Element).closest('button')) e.preventDefault(); });
  ouve(estojo, 'mousedown', (e: Event) => e.preventDefault());
  ouve(estojo, 'click', (e: MouseEvent) => {
    const b = (e.target as Element).closest<HTMLElement>('button'), f = ed();
    if (!b || !f) return;
    const s = getSelection();
    const sel = s?.rangeCount && !s.isCollapsed && f.contains(s.anchorNode) && f.contains(s.focusNode) ? s.getRangeAt(0) : null;
    const x = b.dataset.x;
    if (b.dataset.c0) {
      pena = Number(b.dataset.c0);
      armar(null);
      som('lapis', 0.6);
      if (sel || foco()) { tinta(); passo(); guarda(); }
      dica(pena ? 'Rosa: o que você completou com o material' : 'Azul: o que você lembrou de cabeça');
    } else if (b.dataset.m) {
      const i = Number(b.dataset.m);
      if (sel) { pinta(sel.cloneRange(), i); s!.removeAllRanges(); return; }
      if (!semTag(f.innerHTML)) return dica('Escreva alguma coisa primeiro');
      som('bolha', 0.6);
      if (arma === i) return armar(null);
      f.blur();
      armar(i);
      dica(i < 3 ? 'Passe o dedo por cima das palavras' : 'Passe o dedo no grifo para apagar');
    } else if (x === 'un') {
      passo();
      if (hist.length < 2) return dica('Nada para desfazer');
      hist.pop();
      f.innerHTML = hist[hist.length - 1];
      som('borracha', 0.6);
      guarda();
    } else {
      som('lapis2', 0.5);
      if (arma != null) armar(null);
      if (!foco() && !sel) return dica(x === 'b' ? 'Selecione um trecho ou toque na folha para escrever' : 'Toque na folha, na linha que vai virar lista');
      if (x === 'b') {
        document.execCommand('bold');
        b.classList.toggle('on', document.queryCommandState('bold'));
      } else {
        // a lista joga o cursor para o começo da linha: devolve para onde estava
        const q = s!.getRangeAt(0).cloneRange(), fica = q.collapsed && q.startContainer.nodeType === 3;
        q.setStart(f, 0);
        let o = q.toString().length;
        document.execCommand('insertUnorderedList');
        if (fica && o) {
          const w = document.createTreeWalker(f, 4);
          while (w.nextNode()) { const n = w.currentNode as Text; if (o <= n.length) { s!.collapse(n, o); break; } o -= n.length; }
        }
      }
      passo();
      guarda();
    }
  });
  ouve(document, 'selectionchange', () => { if (foco()) $('[data-x="b"]').classList.toggle('on', document.queryCommandState('bold')); });

  // ── folhear para a prova ───────────────────────────────────
  const escritos = () => PG.flatMap((p) => p.ts ?? []).filter((t) => escrito(t.k)).map((t) => t.k);
  function carta() {
    const p = prova!;
    if (p.i < p.lista.length) abreQ(p.lista[p.i]);
    else {
      zk = null;
      const r = p.rever;
      zm.className = 'zm on prova cabo';
      zp.innerHTML = `<div class="fim"><div class="nn">${p.lista.length - r.length}/${p.lista.length}</div><h2>${r.length ? 'na cabeça. Falta rever:' : 'na cabeça. Todos!'}</h2>${r.map((k) => `<div class="li">${esc(TK.get(k)!.n)}</div>`).join('')}<div style="margin-top:auto;padding-top:14px;display:grid;gap:9px">${r.length ? '<button class="bt" data-z="de">Rever só o que falta</button>' : ''}<button class="bt w" data-z="sai">Fechar</button></div></div>`;
      som(r.length ? 'mesa' : 'brilhao', 0.6);
    }
    if (!calmo()) $('.fi').animate([{ transform: 'translateX(60%) rotate(7deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.9,.4,1.05)' });
  }
  let indo = false;
  ouve($('.resp'), 'click', async (e: MouseEvent) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b || !prova || indo) return;
    indo = true;
    const sim = b.dataset.r === '1';
    if (!sim) prova.rever.push(prova.lista[prova.i]);
    papel();
    if (!calmo()) await $('.fi').animate([{ transform: 'none' }, { transform: `translate(${sim ? -70 : 0}%,${sim ? 0 : 50}%) rotate(${sim ? -9 : 4}deg)`, opacity: 0 }], { duration: 230, easing: 'ease-in' }).finished;
    indo = false;
    if (!prova) return; // fechou no meio
    prova.i++;
    carta();
  });

  // ── abrir, fechar e botões ─────────────────────────────────
  function abre(k?: string) {
    aberto = true;
    raiz.classList.add('on');
    cad.classList.add('on');
    if (k && pagDe.has(k)) at = pagDe.get(k)!;
    mostra();
    void document.fonts.ready.then(() => { if (aberto && !virando && !zk && !d) mostra(); });
    if (k && pagDe.has(k)) abreQ(k, palco.querySelector<HTMLElement>(`.q[data-k="${k}"]`) ?? undefined);
    else if (!dois()) dica('Deite o celular para ver as duas páginas');
  }
  /** devolve false quando ainda não há nada escrito */
  function abreProva() {
    const lista = escritos();
    if (!lista.length) return false;
    aberto = true;
    raiz.classList.add('on');
    prova = { lista, rever: [], i: 0 };
    carta();
    return true;
  }
  function fecha() {
    if (!aberto) return;
    guarda();
    aberto = false;
    zk = null;
    prova = null;
    tampa = false;
    zm.className = 'zm';
    zp.innerHTML = '';
    cad.classList.remove('on');
    raiz.classList.remove('on');
    som('fecha', 0.9);
    acoes.fechou();
  }
  $('.abas').innerHTML = areas.map((a, i) => `<button data-i="${i}" aria-label="${a.nn}" style="--c:${a.c}">${icone(a.ic, 20)}</button>`).join('');
  ouve($('.abas'), 'click', (e: MouseEvent) => { const b = (e.target as Element).closest<HTMLElement>('button'); if (b) void ir(inicio.get(areas[Number(b.dataset.i)].id)!); });
  ouve($('.sair'), 'click', fecha);
  ouve($('.ant'), 'click', () => void ir(at - passoP()));
  ouve($('.prx'), 'click', () => void ir(at + passoP()));
  ouve($('.tp'), 'click', () => {
    if (virando) return;
    tampa = !tampa;
    som((tampa ? 'bolhas' : 'bolha') as Som, 0.7);
    mostra();
    if (tampa) dica('Tente lembrar e toque para conferir');
  });
  ouve(window, 'keydown', (e: KeyboardEvent) => {
    if (!aberto || zk || prova) return;
    if (e.key === 'ArrowRight') void ir(at + passoP());
    if (e.key === 'ArrowLeft') void ir(at - passoP());
  });
  let rz = 0;
  ouve(window, 'resize', () => { clearTimeout(rz); rz = window.setTimeout(() => { if (!aberto) return; if (zk) cabeTudo(); if (prova) return; if (virando || zk) sujo = true; else mostra(); }, 140); });
  // teclado do celular: o quadrado ocupa só o pedaço que sobra da tela
  const vv = window.visualViewport;
  if (vv) {
    const f = () => {
      if (!aberto) return;
      zm.style.height = `${vv.height}px`;
      zm.style.top = `${vv.offsetTop}px`;
      const kb = foco() && (vv.height < innerHeight - 90 || vv.height < 240);
      const era = zm.classList.contains('kb');
      zm.classList.toggle('kb', kb);
      if (era && !kb) cabeTudo();
      const s = getSelection();
      if (kb && s?.rangeCount) setTimeout(() => {
        const r = zp.querySelector('.cor');
        if (!r || !s.rangeCount) return;
        const q = s.getRangeAt(0).getBoundingClientRect(), t = r.getBoundingClientRect();
        if (q.height && q.bottom > t.bottom - 6) r.scrollTop += q.bottom - t.bottom + 24;
      }, 60);
    };
    ouve(vv, 'resize', f);
    ouve(vv, 'scroll', f);
  }
  ouve(window, 'pagehide', guarda);
  ouve(document, 'visibilitychange', guarda);

  return {
    abre,
    abreProva,
    /** Esc: fecha o quadrado e, depois, o caderno */
    volta() { if (zk && !prova) fechaQ(); else fecha(); },
    /** chegou dado novo (outro aparelho, outra aba do app) */
    atualiza(n: Map<string, Vivo>, o: Ordem) {
      const igual = o === ordem && JSON.stringify([...n]) === JSON.stringify([...vivos]);
      if (igual) return;
      vivos = n;
      ordem = o;
      // quadrado aberto: se ela não mexeu, mostra o que chegou; se mexeu, vale o que está escrevendo
      const e = ed();
      if (zk && e && !prova && !foco() && limpaHtml(e.innerHTML) === base && V(zk).txt !== base) {
        e.innerHTML = V(zk).txt;
        base = limpaHtml(V(zk).txt);
        hist = [e.innerHTML];
        conta();
      }
      if (!aberto || prova) return;
      if (zk || virando || d) sujo = true; else mostra();
    },
    desmonta() { guarda(); clearTimeout(tm); clearTimeout(dt); clearTimeout(rz); fim.abort(); raiz.remove(); },
  };
}
