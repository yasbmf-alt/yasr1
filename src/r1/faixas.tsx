// Faixas vivas de cada grande área (tocar em cada coisinha faz ela se mexer e soar).
import React from 'react';
import urso from '../assets/mz/urso.webp';
import { som, type Som } from '../logic/sons';
import type { Area } from '../types';
import raw from './icones.json';
import { mexe } from './mz';

const I = raw as unknown as Record<string, [number, string]>;
const ico = (k: string, s: number) => `<svg width="${s}" height="${s}" viewBox="0 0 ${I[k][0]} ${I[k][0]}" aria-hidden="true">${I[k][1]}</svg>`;

const FAI: Partial<Record<Area, () => string>> = {go:()=>`<button aria-label="Tocar" class="ab" style="left:20px;bottom:14px" data-n="5"><span class="cir" style="width:74px;height:74px">${ico('f:pregnant',54)}</span></button><button aria-label="Tocar" class="ab" style="right:20px;bottom:14px;color:#c9548f" data-n="7"><span class="cir" style="width:74px;height:74px">${ico('f:female-reproductive-system',56)}</span></button>`,
cirurgia:()=>`<div class="ab" style="left:14px;right:14px;bottom:13px;height:76px;background:rgba(255,255,255,.72);border-radius:24px"></div>`+[['<g fill="none" stroke="#3f86c4" stroke-width="5" stroke-linecap="round"><path d="M12 4 30 40M30 4 12 40"/><circle cx="9" cy="47" r="7"/><circle cx="33" cy="47" r="7"/></g>'],['<path d="M16 26V6q8 2 10 9v11z" fill="#a9b3ea"/><rect x="16" y="28" width="10" height="28" rx="5" fill="#8088d8"/>'],['<path d="M17 4Q8 30 17 56M25 4q9 26 0 52" fill="none" stroke="#2ea3a6" stroke-width="5" stroke-linecap="round"/>'],['<path d="M21 2v12M13 14h16v28H13zM21 42v8M13 52h16M8 14h26" fill="#d8effc" stroke="#3f86c4" stroke-width="4" stroke-linecap="round"/><path d="M15 28h12v12H15z" fill="#8ecdf3"/>'],['<path d="M8 28V14a3 3 0 0 1 6 0v10V7a3 3 0 0 1 6 0v16V5a3 3 0 0 1 6 0v18V9a3 3 0 0 1 6 0v22l3-6a3 3 0 0 1 6 2l-8 18v9H12v-9q-4-8-4-17z" fill="#6a63c4"/>'],['<path d="M3 24q18-10 36 0v14q-18 14-36 0z" fill="#23948f"/><path d="M3 27q-9 5 0 11M39 27q9 5 0 11" fill="none" stroke="#23948f" stroke-width="3.500"/><path d="M12 30h18M12 36h18" stroke="#fff" stroke-width="3" stroke-linecap="round"/>']].map((s,i)=>`<button aria-label="Tocar" data-n="${i+2}" style="left:calc(26px + (100% - 88px)*${i/5});bottom:20px"><svg width="38" height="60" viewBox="0 0 42 60">${s[0]}</svg></button>`).join(''),
preventiva:()=>`<svg class="ab" style="left:0;bottom:0" width="100%" height="104" viewBox="0 0 360 104" preserveAspectRatio="none"><path d="M0 46q90-34 180-8t180-14v80H0z" fill="#c9dfbb"/><path d="M0 78q120-26 360-4v30H0z" fill="#b1d09f"/></svg><div class="nuv" style="position:absolute;right:92px;top:14px"><svg width="46" height="22" viewBox="0 0 46 22"><path d="M8 20a7 7 0 0 1 1-13 11 11 0 0 1 20-2 9 9 0 0 1 9 15z" fill="#fff"/></svg></div><button aria-label="Tocar" data-n="9" style="right:20px;top:14px"><svg width="34" height="34"><circle cx="17" cy="17" r="16" fill="#ffcf9f"/></svg></button><button aria-label="Tocar" data-n="4" style="left:20px;bottom:15px"><svg width="52" height="60" viewBox="0 0 52 60"><path d="M26 60V28" stroke="#a87c5b" stroke-width="5"/><circle cx="26" cy="20" r="19" fill="#92bd80"/></svg></button><button aria-label="Tocar" data-n="5" style="left:79px;bottom:15px"><svg width="54" height="52" viewBox="0 0 54 52"><path d="M7 22h40v30H7z" fill="#fff8e6"/><path d="M1 25 27 3l26 22z" fill="#e79a86"/><path d="M21 52V37a6 6 0 0 1 12 0v15z" fill="#92bd80"/></svg></button><button aria-label="Tocar" data-n="7" style="left:calc(50% - 25px);bottom:15px"><svg width="88" height="84" viewBox="0 0 88 84"><rect x="6" y="12" width="76" height="72" rx="6" fill="#7fae6d"/><rect y="6" width="88" height="13" rx="6" fill="#5f9150"/><path d="M39 26h10v8h8v10h-8v8H39v-8h-8V34h8z" fill="#fff"/><path d="M35 84V64h18v20z" fill="#fff"/><path d="M14 57h13v12H14zM61 57h13v12H61z" fill="#cfe5c4"/></svg></button><button aria-label="Tocar" data-n="5" style="right:52px;bottom:15px"><svg width="50" height="48" viewBox="0 0 54 52"><path d="M7 22h40v30H7z" fill="#fff8e6"/><path d="M1 25 27 3l26 22z" fill="#8fb8dd"/><path d="M21 52V37a6 6 0 0 1 12 0v15z" fill="#5f9150"/></svg></button><button aria-label="Tocar" data-n="4" style="right:9px;bottom:15px"><svg width="38" height="50" viewBox="0 0 38 50"><path d="M19 50V22" stroke="#a87c5b" stroke-width="4"/><circle cx="19" cy="17" r="16" fill="#a9cb98"/></svg></button>`,
clinica:()=>`<svg class="ab" style="left:0;bottom:12px" width="100%" height="60" viewBox="0 0 390 60" preserveAspectRatio="none"><path class="ecg" d="M0 32h62l8-15 8 15h20l8-30 10 54 8-24h70l8-15 8 15h20l8-30 10 54 8-24h126" fill="none" stroke="#f0a0a8" stroke-width="3.500"/></svg>`+['f:neurology','f:lungs','f:heart-organ','f:stomach','f:kidneys'].map((k,i)=>`<button aria-label="Tocar" class="org" data-n="${i+3}" style="--i:${i};left:calc(18px + (100% - 86px)*${i/4});color:${i%2?'#c2603a':'#c0475a'}">${ico(k,33)}</button>`).join(''),
pediatria:()=>[...'PEDIATRIA'].map((c,i)=>{const q=[['#fbdbe8','#b94a7d'],['#fff0b8','#9a5a2c'],['#cfe4ff','#2f6fae'],['#d3f0df','#26794f'],['#e6d8fb','#6f50a4']][i%5];return `<button aria-label="${c}" class="blk" data-n="${i}" style="--i:${i};--r:${i%2?5:-5}deg;--c:${q[0]};--ck:${q[1]};left:calc(50% + ${(i-4.500)*37+2}px)">${c}</button>`}).join('')+`<button aria-label="Tocar" data-n="2" style="left:15px;bottom:6px"><img src="${urso}" width="66" alt="Ursinho"></button><button aria-label="Tocar" data-n="8" style="left:86px;bottom:22px"><svg width="46" height="62" viewBox="0 0 46 62"><path d="M14 28q2 14 8 32M32 24q-2 16-10 36" stroke="#a89bb5" stroke-width="1.500" fill="none"/><ellipse cx="13" cy="15" rx="11" ry="14" fill="#f7b1c6"/><ellipse cx="33" cy="12" rx="10" ry="12" fill="#9ccdf5"/></svg></button><button aria-label="Tocar" data-n="7" style="right:14px;bottom:0"><svg width="138" height="74" viewBox="0 0 138 74">${['#f7b1c6','#fbd9a0','#fdf0a8','#bfe6c8','#bcdcf8','#d9c8f5'].map((c,i)=>`<path d="M${10+i*7} 74a${59-i*7} ${59-i*7} 0 0 1 ${118-i*14} 0" fill="none" stroke="${c}" stroke-width="7.500"/>`).join('')}<path d="M0 74a12 12 0 0 1 14-15 14 14 0 0 1 25 3 10 10 0 0 1 8 12zM92 74a11 11 0 0 1 12-13 14 14 0 0 1 24 1 10 10 0 0 1 10 12z" fill="#fff"/></svg></button>`};

type Toque = [Som, number, number, string];
const TOQUES: Partial<Record<Area, (Toque | ((n: number) => Toque))[]>> = {
  go: [['coracao', 0.8, 1.75, 'nana1'], ['brilho', 0.6, 1, 'danca1']],
  cirurgia: [['tesoura', 0.9, 1, 'corta'], ['faca', 0.5, 1.2, 'risca'], ['metal', 0.6, 1.2, 'aperta'], ['spray', 0.6, 1, 'injeta'], ['luva', 0.8, 1, 'tchau'], ['puf', 0.6, 1, 'infla']],
  preventiva: [['passaro', 0.6, 1, 'gira'], ['folhas', 0.8, 1, 'balanca'], ['porta', 0.6, 1, 'nt'], ['sino', 0.6, 1, 'nt'], ['cachorro', 0.6, 1.2, 'nt'], ['folhas', 0.8, 1.2, 'balanca']],
  clinica: [['brilho', 0.5, 0.9, 'pensa'], ['respira', 0.6, 1, 'inspira'], ['coracao', 0.9, 1, 'tumtum'], ['bolhas', 0.7, 0.8, 'balanca'], ['gotas', 0.7, 1, 'nt']],
  pediatria: [...Array.from({ length: 9 }, () => (n: number): Toque => ['madeira', 0.9, 0.8 + n * 0.09, 'nt']), ['mola', 0.6, 1, 'pulao'], ['estoura', 0.8, 1, 'estourou'], ['magia', 0.5, 1, 'arco']],
};

export function Faixa({ area }: { area: Area }) {
  // desenhos fixos do próprio app: nada aqui vem de texto digitado
  const html = React.useMemo(() => FAI[area]?.() ?? '', [area]);
  return (
    <div
      className="fxa"
      dangerouslySetInnerHTML={{ __html: html }}
      onClick={(e) => {
        const b = (e.target as Element).closest('button');
        if (!b) return;
        const i = [...e.currentTarget.querySelectorAll('button')].indexOf(b);
        const o = TOQUES[area]?.[i];
        if (!o) return;
        const [s, v, r, c] = typeof o === 'function' ? o(Number(b.dataset.n)) : o;
        som(s, v, r);
        if (s === 'tesoura') som('tesoura', 0.8, 1.1, 0.3);
        mexe(b, c);
      }}
    />
  );
}
