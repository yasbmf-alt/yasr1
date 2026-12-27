// Ícone da estação de uma missão (trilha, painel e modo prova).
import React from 'react';
import { Asset } from '../assets/registry';
import { InternatoThemeIcon, SimMissionIcon, StationIcon } from '../assets/art';
import type { Area, Mission } from '../types';

/** revisão: duas setinhas em volta de um cartão */
function RevMissionIcon() {
  return (
    <svg className="asset-svg" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill="#F1ECF8" />
      <rect x="37" y="33" width="26" height="34" rx="6" fill="#fff" stroke="#B7A2D8" strokeWidth="3.5" />
      <path d="M44 43h12M44 50h12M44 57h7" stroke="#DDD1EC" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M22 54a29 29 0 0 1 45-28M78 46a29 29 0 0 1-45 28" fill="none" stroke="#8E6BB8" strokeWidth="5" strokeLinecap="round" />
      <path d="M58 21l11 5-7 10M42 79l-11-5 7-10" fill="none" stroke="#8E6BB8" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function MissionArt({ m, area }: { m: Mission; area: Area }) {
  if (m.kind === 'simulado') return <SimMissionIcon task={m.simTask ?? 'fazer'} />;
  if (m.kind === 'revisao') return <RevMissionIcon />;
  if (m.kind === 'internato') {
    const th = m.theme ?? 'hospital';
    if (th === 'hospital') return <Asset slot="trail.station.internato" />;
    if (th === 'psiquiatria' || th === 'emergencia' || th === 'simulacao' || th === 'ambulatorio') return <InternatoThemeIcon theme={th} />;
    return <StationIcon area={th} />;
  }
  return <Asset slot={`trail.station.${area}`} />;
}
