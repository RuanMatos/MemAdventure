import { useId } from 'react';
import { discipleAppearance } from '../sect/DiscipleAppearance';

export function DisciplePortrait({ id }: { id: string }) {
  const s = discipleAppearance(id);
  const gradient = useId().replace(/:/g,'');
  return <svg viewBox="0 0 64 76" width="48" height="57" role="img" aria-label={`Retrato ${s.name}`}
    style={{ flexShrink: 0, borderRadius: 5, border: `1px solid ${s.trim}` }}>
    <defs><linearGradient id={gradient} x2="1" y2="1">
      <stop stopColor={s.inner}/><stop offset="1" stopColor="#15232b"/>
    </linearGradient></defs>
    <rect width="64" height="76" fill={`url(#${gradient})`}/>
    <path d="M4 76 Q5 58 21 53 L43 53 Q60 59 62 76Z" fill={s.robe}/>
    <path d="M20 53 L32 73 44 53 39 50 25 50Z" fill={s.inner}/>
    <path d="M20 54 L32 73 42 55 M43 54 L31 71" stroke={s.trim} strokeWidth="2.5" fill="none"/>
    {s.hairStyle === 'long' && <path d="M15 28 Q11 46 14 60 L24 54 42 54 50 62 Q53 40 48 26Z" fill={s.hair}/>}
    <path d="M26 44 L25 55 Q32 61 39 55 L38 44Z" fill={s.skin}/>
    <ellipse cx="32" cy="32" rx="15" ry="21" fill={s.skin}/>
    <path d="M17 33 Q12 16 24 12 Q39 5 48 23 L47 33 41 24 Q30 27 23 23Z" fill={s.hair}/>
    {s.hairStyle === 'knot' && <><ellipse cx="31" cy="10" rx="8" ry="8" fill={s.hair}/>
      <path d="M23 14 Q32 18 39 14" stroke={s.trim} strokeWidth="3" fill="none"/></>}
    {[-1,1].map(side => <g key={side} transform={`translate(${32+side*7} 0)`}>
      <path d="M-4 30 Q0 28 4 30" stroke={s.hair} strokeWidth="1.8" fill="none"/>
      <path d="M-4 34 Q0 32 4 34 Q0 36 -4 34" fill="#3e3030"/>
    </g>)}
    <path d="M32 35 L30 41 33 41 M27 46 Q32 48 37 46" stroke="#936651" strokeWidth="1.2" fill="none"/>
    {s.elder && <path d="M25 48 Q32 59 39 48 Q36 57 32 59 Q27 56 25 48" fill={s.hair}/>}
  </svg>;
}
