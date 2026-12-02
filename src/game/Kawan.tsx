// Kawan — Sintas's original creature family. Every species in the database has one.
// Design language: round "seed spirits" shaped by what they are (tuber, leaf, shell, fin…),
// Javanese batik markings (kawung, parang) that appear and spread as the Kawan grows,
// and an aura in the species' safety colour. Toxic/deadly species are "warning spirits" with thorns.
import { useId } from 'react';
import type { Species, Status } from '../types';

export type Stage = 0 | 1 | 2 | 3; // 0 = unknown silhouette

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

const HUES: Record<string, [number, number]> = {
  tuber: [22, 40], palm: [28, 46], greens: [95, 150], fruit: [345, 405], nut_seed: [24, 44], aquatic: [178, 210],
  herb_shrub: [100, 160], tree: [20, 34], vine: [110, 170], mushroom: [8, 40], insect: [55, 125], mollusc: [20, 50],
  fish: [190, 232], crustacean: [2, 24], amphibian: [85, 140], reptile: [70, 150], bird: [30, 60], mammal: [18, 38],
  marine: [210, 290], arthropod: [10, 35], worm: [330, 360],
};
const AURA: Record<Status, string> = { edible: '#3FAF6C', processing: '#E39A2D', caution: '#D9C440', toxic: '#E5602F', deadly: '#D3304B' };

function palette(sp: Species) {
  const [a, b] = HUES[sp.group] || [0, 360];
  const h = (a + (hash(sp.id) % Math.max(1, b - a))) % 360;
  const danger = sp.status === 'toxic' || sp.status === 'deadly';
  const sat = danger ? 42 : 58;
  const light = danger ? 46 : 64;
  return {
    base: `hsl(${h} ${sat}% ${light}%)`,
    shade: `hsl(${h} ${sat + 4}% ${light - 14}%)`,
    light: `hsl(${h} ${sat + 10}% ${Math.min(92, light + 16)}%)`,
    accent: `hsl(${(h + 150) % 360} 55% ${danger ? 40 : 55}%)`,
    ink: `hsl(${h} 35% 16%)`,
    leaf: `hsl(${105 + (hash(sp.id + 'l') % 40)} ${danger ? 40 : 52}% ${danger ? 36 : 46}%)`,
    danger,
  };
}

type P = ReturnType<typeof palette>;
interface Shape { body: string; face: [number, number]; top: number; extras?: (p: P, stage: Stage) => JSX.Element; back?: (p: P, stage: Stage) => JSX.Element }

const leafPair = (x: number, y: number, n: number, c: string) => (
  <g>{Array.from({ length: n }, (_, i) => { const a = -50 + (100 / Math.max(1, n - 1)) * i; return <path key={i} d="M0 0 C-7 -12 -6 -26 0 -34 C6 -26 7 -12 0 0Z" fill={c} transform={`translate(${x} ${y}) rotate(${n === 1 ? 0 : a})`} />; })}</g>
);

const SHAPES: Record<string, Shape> = {
  tuber: {
    body: 'M100 74 C138 70 160 98 157 130 C155 160 130 177 100 177 C68 177 45 160 44 128 C43 98 64 77 100 74Z', face: [100, 122], top: 74,
    extras: (p, s) => <g>{leafPair(100, 76, s === 1 ? 1 : s === 2 ? 2 : 4, p.leaf)}<path d="M70 172 q-8 8 -18 6 M130 172 q8 8 18 6 M100 177 q0 8 -6 12" stroke={p.shade} strokeWidth="4" fill="none" strokeLinecap="round" /></g>,
  },
  palm: {
    body: 'M100 64 C126 64 140 84 140 110 L140 150 C140 168 124 178 100 178 C76 178 60 168 60 150 L60 110 C60 84 74 64 100 64Z', face: [100, 112], top: 64,
    extras: (p, s) => <g>{Array.from({ length: s + 2 }, (_, i) => { const a = -70 + (140 / (s + 1)) * i; return <path key={i} d="M0 0 C6 -14 20 -30 40 -36 C26 -24 14 -12 0 0Z" fill={p.leaf} transform={`translate(100 66) rotate(${a - 20})`} />; })}<path d="M64 132 h72 M64 152 h72" stroke={p.shade} strokeWidth="3" opacity=".5" /></g>,
  },
  greens: {
    body: 'M100 58 C138 82 156 120 140 156 C130 172 116 178 100 178 C84 178 70 172 60 156 C44 120 62 82 100 58Z', face: [100, 126], top: 58,
    extras: (p) => <path d="M100 66 V170 M100 110 l-22 -14 M100 134 l24 -14 M100 154 l-18 -10" stroke={p.shade} strokeWidth="3" fill="none" strokeLinecap="round" opacity=".55" />,
  },
  herb_shrub: {
    body: 'M100 66 C134 66 154 96 150 128 C147 158 126 178 100 178 C74 178 53 158 50 128 C46 96 66 66 100 66Z', face: [100, 124], top: 66,
    extras: (p, s) => <g><path d="M52 124 C30 112 24 92 30 78 C44 84 54 100 56 116Z M148 124 C170 112 176 92 170 78 C156 84 146 100 144 116Z" fill={p.leaf} />{leafPair(100, 68, s, p.leaf)}</g>,
  },
  tree: {
    body: 'M78 100 L122 100 C126 130 130 158 128 172 C120 179 80 179 72 172 C70 158 74 130 78 100Z', face: [100, 138], top: 50,
    back: (p, s) => <g fill={p.leaf}><circle cx="100" cy="78" r={30 + s * 3} /><circle cx="70" cy="90" r={20 + s * 2} /><circle cx="130" cy="90" r={20 + s * 2} /></g>,
  },
  vine: {
    body: 'M100 72 C130 72 146 96 144 124 C142 154 124 176 100 176 C76 176 58 154 56 124 C54 96 70 72 100 72Z', face: [100, 124], top: 72,
    extras: (p) => <path d="M56 120 c-18 -6 -24 -26 -10 -34 c10 -6 18 6 10 12 M144 120 c18 -6 24 -26 10 -34 c-10 -6 -18 6 -10 12 M100 72 c-4 -14 6 -24 16 -20" stroke={p.leaf} strokeWidth="5" fill="none" strokeLinecap="round" />,
  },
  fruit: {
    body: 'M100 72 C130 72 152 96 152 126 C152 156 128 178 100 178 C72 178 48 156 48 126 C48 96 70 72 100 72Z', face: [100, 126], top: 72,
    extras: (p, s) => <g><path d="M100 74 q2 -14 10 -20" stroke={p.ink} strokeWidth="4" fill="none" strokeLinecap="round" />{leafPair(108, 58, s === 3 ? 3 : 1, p.leaf)}</g>,
  },
  nut_seed: {
    body: 'M100 94 C134 94 150 118 146 146 C142 168 124 178 100 178 C76 178 58 168 54 146 C50 118 66 94 100 94Z', face: [100, 138], top: 62,
    extras: (p) => <g><path d="M50 108 C54 78 76 64 100 64 C124 64 146 78 150 108 C132 100 118 98 100 98 C82 98 68 100 50 108Z" fill={p.shade} /><path d="M100 64 q2 -10 8 -14" stroke={p.ink} strokeWidth="4" strokeLinecap="round" fill="none" /><path d="M62 92 h76 M70 82 h60" stroke={p.light} strokeWidth="2" opacity=".5" /></g>,
  },
  aquatic: {
    body: 'M100 62 C116 86 152 112 150 142 C148 164 128 178 100 178 C72 178 52 164 50 142 C48 112 84 86 100 62Z', face: [100, 138], top: 58,
    extras: (p) => <g><path d="M58 92 C58 76 80 66 100 66 C120 66 142 76 142 92 C142 104 120 110 100 110 L100 92 L92 108 C72 106 58 100 58 92Z" fill={p.leaf} transform="translate(0 -26)" /></g>,
  },
  mushroom: {
    body: 'M76 108 L124 108 C129 138 132 160 128 172 C120 179 80 179 72 172 C68 160 71 138 76 108Z', face: [100, 142], top: 52,
    extras: (p, s) => <g><path d="M38 112 C40 74 68 52 100 52 C132 52 160 74 162 112 C140 120 60 120 38 112Z" fill={p.danger ? p.shade : p.accent} /><g fill={p.light} opacity=".85">{[[72, 84, 7], [104, 70, 9], [134, 90, 6], [88, 100, 5]].slice(0, s + 1).map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}</g></g>,
  },
  insect: {
    body: 'M100 82 C134 82 150 108 150 134 C150 160 128 178 100 178 C72 178 50 160 50 134 C50 108 66 82 100 82Z', face: [100, 126], top: 82,
    back: (p, s) => <g fill={p.light} opacity=".75"><ellipse cx={58} cy={104} rx={14 + s * 6} ry={9 + s * 3} transform="rotate(-30 58 104)" /><ellipse cx={142} cy={104} rx={14 + s * 6} ry={9 + s * 3} transform="rotate(30 142 104)" /></g>,
    extras: (p) => <g stroke={p.ink} strokeWidth="3" fill="none" strokeLinecap="round"><path d="M88 84 q-8 -22 -22 -26 M112 84 q8 -22 22 -26" /><circle cx="66" cy="58" r="4" fill={p.ink} /><circle cx="134" cy="58" r="4" fill={p.ink} /></g>,
  },
  arthropod: {
    body: 'M100 92 C130 92 146 114 146 136 C146 160 126 176 100 176 C74 176 54 160 54 136 C54 114 70 92 100 92Z', face: [100, 132], top: 92,
    back: (p) => <g stroke={p.shade} strokeWidth="5" strokeLinecap="round">{[110, 130, 150].map((y) => <g key={y}><path d={`M58 ${y} l-22 ${y > 120 ? 10 : -8}`} /><path d={`M142 ${y} l22 ${y > 120 ? 10 : -8}`} /></g>)}</g>,
    extras: (p) => <path d="M60 146 Q100 160 140 146 M62 124 Q100 136 138 124" stroke={p.shade} strokeWidth="3" fill="none" opacity=".6" />,
  },
  mollusc: {
    body: 'M44 176 C40 150 58 132 86 132 L148 132 C164 132 170 150 164 162 C158 174 148 177 136 177Z', face: [78, 152], top: 64,
    back: (p, s) => <g><circle cx="122" cy="108" r={38 + s * 3} fill={p.accent} /><path d="M122 108 m-4 0 a6 6 0 1 1 10 4 a14 14 0 1 1 -22 -10 a24 24 0 1 1 36 18" stroke={p.shade} strokeWidth="5" fill="none" strokeLinecap="round" /></g>,
    extras: (p) => <g stroke={p.base} strokeWidth="5" strokeLinecap="round"><path d="M64 136 l-8 -20 M80 134 l2 -22" /></g>,
  },
  fish: {
    body: 'M38 124 C54 88 104 80 140 104 L172 84 C168 106 168 132 172 152 L140 138 C104 164 54 160 38 124Z', face: [70, 118], top: 86,
    extras: (p) => <path d="M96 92 q14 -20 30 -14 q-6 10 -6 22 M92 150 q10 14 24 12" fill={p.accent} stroke="none" />,
  },
  crustacean: {
    body: 'M100 98 C140 98 160 120 158 144 C156 166 132 178 100 178 C68 178 44 166 42 144 C40 120 60 98 100 98Z', face: [100, 138], top: 70,
    back: (p) => <g fill={p.shade}><path d="M50 112 C30 104 24 84 34 70 L46 82 L50 64 C64 74 66 98 58 116Z" /><path d="M150 112 C170 104 176 84 166 70 L154 82 L150 64 C136 74 134 98 142 116Z" /></g>,
  },
  amphibian: {
    body: 'M100 92 C146 92 166 120 164 146 C162 170 134 178 100 178 C66 178 38 170 36 146 C34 120 54 92 100 92Z', face: [100, 104], top: 74,
    back: (p) => <g fill={p.base}><circle cx="74" cy="96" r="20" /><circle cx="126" cy="96" r="20" /></g>,
    extras: (p) => <g fill={p.shade}><ellipse cx="62" cy="176" rx="18" ry="7" /><ellipse cx="138" cy="176" rx="18" ry="7" /></g>,
  },
  reptile: {
    body: 'M100 74 C124 74 136 90 134 108 C132 124 118 132 100 132 C82 132 68 124 66 108 C64 90 76 74 100 74Z', face: [100, 104], top: 74,
    back: (p) => <g><ellipse cx="100" cy="162" rx="62" ry="17" fill={p.shade} /><ellipse cx="100" cy="146" rx="50" ry="15" fill={p.base} /><path d="M150 166 q22 -2 26 -16" stroke={p.shade} strokeWidth="9" strokeLinecap="round" fill="none" /></g>,
  },
  bird: {
    body: 'M100 74 C134 74 154 100 152 132 C150 160 128 178 100 178 C72 178 50 160 48 132 C46 100 66 74 100 74Z', face: [100, 116], top: 60,
    extras: (p) => <g><path d="M92 126 L108 126 L100 140Z" fill="#F2A83B" /><path d="M48 128 C34 132 30 150 38 160 C52 158 62 146 60 132Z" fill={p.shade} /><path d="M100 76 q-6 -14 4 -18 M100 76 q6 -12 16 -10" stroke={p.shade} strokeWidth="5" fill="none" strokeLinecap="round" /><path d="M86 178 v8 M114 178 v8" stroke="#E08A2E" strokeWidth="4" strokeLinecap="round" /></g>,
  },
  mammal: {
    body: 'M100 78 C136 78 156 104 154 136 C152 162 128 178 100 178 C72 178 48 162 46 136 C44 104 64 78 100 78Z', face: [100, 120], top: 60,
    back: (p) => <g fill={p.shade}><path d="M62 96 L56 62 L88 82Z" /><path d="M138 96 L144 62 L112 82Z" /></g>,
    extras: (p) => <ellipse cx="100" cy="140" rx="16" ry="11" fill={p.light} />,
  },
  turtle: {
    body: 'M100 104 C122 104 134 120 132 140 C130 160 118 172 100 172 C82 172 70 160 68 140 C66 120 78 104 100 104Z', face: [100, 136], top: 78,
    back: (p, s) => <g><ellipse cx="52" cy="170" rx="20" ry="8" fill={p.base} transform="rotate(-20 52 170)" /><ellipse cx="148" cy="170" rx="20" ry="8" fill={p.base} transform="rotate(20 148 170)" /><path d="M36 162 C36 108 66 78 100 78 C134 78 164 108 164 162 Z" fill={p.leaf} /><path d="M70 100 l30 -10 l30 10 M60 130 h80 M80 100 v30 M120 100 v30" stroke={p.shade} strokeWidth="3" fill="none" opacity={0.4 + s * 0.1} /></g>,
  },
  marine: {
    body: 'M44 122 C44 82 70 60 100 60 C130 60 156 82 156 122 C140 128 60 128 44 122Z', face: [100, 100], top: 60,
    back: (p, s) => <g stroke={p.base} strokeWidth="6" fill="none" strokeLinecap="round" opacity=".85">{[58, 78, 100, 122, 142].slice(0, s + 2).map((x, i) => <path key={x} d={`M${x} 122 q${i % 2 ? 8 : -8} 14 0 28 q${i % 2 ? -8 : 8} 14 0 28`} />)}</g>,
  },
};

const OVERRIDE: Record<string, string> = { 'sea-turtles': 'turtle', 'cone-snails': 'mollusc' };

function Batik({ id, color, kind }: { id: string; color: string; kind: number }) {
  return kind % 2 === 0 ? (
    <pattern id={id} width="22" height="22" patternUnits="userSpaceOnUse">
      {/* kawung: four petals around a seed */}
      <g fill="none" stroke={color} strokeWidth="2"><ellipse cx="11" cy="4.5" rx="3.6" ry="5" /><ellipse cx="11" cy="17.5" rx="3.6" ry="5" /><ellipse cx="4.5" cy="11" rx="5" ry="3.6" /><ellipse cx="17.5" cy="11" rx="5" ry="3.6" /></g>
      <circle cx="11" cy="11" r="1.6" fill={color} />
    </pattern>
  ) : (
    <pattern id={id} width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      {/* parang: flowing diagonal bands */}
      <path d="M0 9 C4.5 3 9 15 13.5 9 S18 3 22 9" stroke={color} strokeWidth="2.4" fill="none" /><circle cx="4" cy="15" r="1.5" fill={color} />
    </pattern>
  );
}

function Face({ x, y, stage, danger, ink }: { x: number; y: number; stage: Stage; danger: boolean; ink: string }) {
  const big = stage === 1 ? 1.25 : 1.08;
  const ex = 17 * big;
  return (
    <g>
      {[-1, 1].map((d) => (
        <g key={d} transform={`translate(${x + d * ex} ${y})`}>
          <ellipse rx={9.5 * big} ry={11.5 * big} fill="#fff" />
          <circle cx={d * 1.2} cy={1.5} r={6.4 * big} fill={danger ? '#7A1023' : ink} />
          <circle cx={d * 1.2 - 2} cy={-1.5} r={1.9 * big} fill="#fff" />
          {danger && <path d={`M${-10 * d} ${-15 * big} L${8 * d} ${-9 * big}`} stroke={ink} strokeWidth="3.4" strokeLinecap="round" />}
        </g>
      ))}
      {danger
        ? <path d={`M${x - 8} ${y + 17} l4 -3 l4 3 l4 -3 l4 3`} stroke={ink} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        : <path d={`M${x - 6} ${y + 15} q6 6 12 0`} stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />}
      {!danger && <g fill="#FF8FA3" opacity=".45"><ellipse cx={x - ex - 9} cy={y + 12} rx="6" ry="3.6" /><ellipse cx={x + ex + 9} cy={y + 12} rx="6" ry="3.6" /></g>}
    </g>
  );
}

function Thorns({ top, color }: { top: number; color: string }) {
  const pts = [-58, -34, -12, 12, 34, 58];
  return <g fill={color}>{pts.map((dx, i) => { const y = top + Math.abs(dx) * 0.55 + 6; return <path key={i} d={`M${100 + dx - 6} ${y} L${100 + dx * 1.12} ${y - 16} L${100 + dx + 6} ${y}Z`} />; })}</g>;
}

export function Kawan({ sp, stage, size = 120, title }: { sp: Species; stage: Stage; size?: number; title?: string }) {
  const uid = useId().replace(/:/g, '');
  const shape = SHAPES[OVERRIDE[sp.id] || (sp.group === 'worm' ? 'mollusc' : sp.group)] || SHAPES.herb_shrub;
  const p = palette(sp);
  const s = stage === 0 ? 0.9 : stage === 1 ? 0.74 : stage === 2 ? 0.87 : 1;
  const g = `translate(100 180) scale(${s}) translate(-100 -180)`;
  const kind = hash(sp.id) % 2;
  const aura = AURA[sp.status];

  if (stage === 0) {
    return (
      <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={title || '?'}>
        <ellipse cx="100" cy="184" rx="40" ry="6" fill="currentColor" opacity=".08" />
        <g transform={g} fill="currentColor" opacity=".16">{shape.back?.(p, 1)}<path d={shape.body} />{shape.extras?.(p, 1)}</g>
        <text x="100" y="134" textAnchor="middle" fontSize="40" fontFamily="Fredoka, sans-serif" fontWeight="700" fill="currentColor" opacity=".35">?</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={title}>
      <defs>
        <clipPath id={`c${uid}`}><path d={shape.body} /></clipPath>
        <Batik id={`b${uid}`} color={p.shade} kind={kind} />
        <radialGradient id={`l${uid}`} cx="35%" cy="30%" r="70%"><stop offset="0" stopColor={p.light} /><stop offset="1" stopColor={p.base} /></radialGradient>
      </defs>
      <circle cx="100" cy="112" r="88" fill={aura} opacity={stage === 3 ? 0.16 : 0.09} />
      {stage === 3 && <circle cx="100" cy="112" r="88" fill="none" stroke={aura} strokeWidth="4" strokeDasharray="2 10" strokeLinecap="round" opacity=".7" />}
      <ellipse cx="100" cy="184" rx={44 * s} ry="6.5" fill="#000" opacity=".12" />
      <g transform={g}>
        {shape.back?.(p, stage)}
        {p.danger && <Thorns top={shape.top} color={p.shade} />}
        <path d={shape.body} fill={`url(#l${uid})`} />
        {stage >= 2 && <g clipPath={`url(#c${uid})`}><rect x="0" y={stage === 2 ? 128 : 0} width="200" height="200" fill={`url(#b${uid})`} opacity={stage === 2 ? 0.45 : 0.4} /></g>}
        <path d={shape.body} fill="none" stroke={p.shade} strokeWidth="3" opacity=".55" />
        {shape.extras?.(p, stage)}
        <Face x={shape.face[0]} y={shape.face[1]} stage={stage} danger={p.danger} ink={p.ink} />
        {stage === 3 && (
          <g transform={`translate(100 ${shape.top - 6})`}>
            {/* small gold ornament (sumping-like flourish) worn by guardians */}
            <path d="M-16 0 C-14 -10 -6 -14 0 -22 C6 -14 14 -10 16 0 C8 -4 -8 -4 -16 0Z" fill="#E8B43C" stroke="#9C6B12" strokeWidth="1.5" />
            <circle cy="-9" r="3" fill={aura} />
          </g>
        )}
      </g>
    </svg>
  );
}

export const stageName = (st: Stage, lang: 'id' | 'en') =>
  ({ 0: { id: 'Belum dikenal', en: 'Unknown' }, 1: { id: 'Bayi', en: 'Baby' }, 2: { id: 'Remaja', en: 'Young' }, 3: { id: 'Penjaga', en: 'Guardian' } } as const)[st][lang];

export const kawanName = (sp: Species, st: Stage, lang: 'id' | 'en') =>
  st === 0 ? '???' : `${stageName(st, lang)} ${lang === 'id' ? sp.names.id : sp.names.en}`;
