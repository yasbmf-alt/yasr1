import React from 'react';
import raw from './icones.json';

const ICONS = raw as unknown as Record<string, [number, string]>;

/** ícone do plano (desenhos fixos do próprio app, nunca texto digitado) */
export function PlanIcon({ name, size = 22 }: { name: string; size?: number }) {
  const i = ICONS[name];
  if (!i) return null;
  return <svg className="r1-ic" width={size} height={size} viewBox={`0 0 ${i[0]} ${i[0]}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: i[1] }} />;
}
