// The visible hardware, drawn as SVG so the cabinet and the schematic share it.
import { memo } from 'react';
import { glyphPath } from './font';

type Box = { x?: number; y?: number; width?: number | string; height?: number | string; className?: string };

export const Lcd = memo(function Lcd({ rows, ...box }: Box & { rows?: number[][] }) {
  let d = '';
  rows?.forEach((row, r) => row.forEach((code, c) => (d += glyphPath(code, c * 6, r * 9))));
  const text = rows?.map((row) => String.fromCharCode(...row)).join('\n');
  return (
    <svg viewBox="-4 -4 103 24" role="img" aria-label={text} {...box}>
      <rect x="-4" y="-4" width="103" height="24" rx="2" fill="#c6dcb4" />
      {Array.from({ length: 32 }, (_, i) => (
        <rect key={i} x={(i % 16) * 6 - 0.2} y={Math.floor(i / 16) * 9 - 0.2} width="5.3" height="7.3" fill="#1d2b1d" opacity="0.07" />
      ))}
      <path d={d} fill="#1d2b1d" />
    </svg>
  );
}, (a, b) => String(a.rows) === String(b.rows) && a.x === b.x && a.className === b.className);

export function Matrix({ rows, intensity = 3, ...box }: Box & { rows?: number[]; intensity?: number }) {
  const strength = 0.7 + (intensity / 15) * 0.3;
  return (
    <svg viewBox="0 0 80 80" role="img" aria-label="LED matrix" {...box}>
      {Array.from({ length: 64 }, (_, i) => {
        const r = i >> 3, c = i & 7;
        const lit = !!rows && !!((rows[r] >> c) & 1);
        return (
          <g key={i}>
            {lit && <circle cx={c * 10 + 5} cy={r * 10 + 5} r="6" fill="#ffd23f" opacity={0.25 * strength} />}
            <circle cx={c * 10 + 5} cy={r * 10 + 5} r="3.7" fill={lit ? '#ffe168' : '#3a2f22'} opacity={lit ? strength : 1} />
          </g>
        );
      })}
    </svg>
  );
}

// Segments a..g
const SEGMENTS = [
  'M9 4h22l-4 5H13z', 'M33 6v24l-5-4V11z', 'M33 34v24l-5-5V38z', 'M9 60h22l-4-5H13z',
  'M7 34v24l5-5V38z', 'M7 6v24l5-4V11z', 'M9 32l4-3h14l4 3-4 3H13z',
];

export function Digit({ levels, ...box }: Box & { levels?: number[] }) {
  return (
    <svg viewBox="0 0 40 64" aria-hidden="true" {...box}>
      <rect width="40" height="64" rx="3" fill="#17110f" />
      {SEGMENTS.map((d, i) => {
        const level = levels?.[i] ?? 0;
        return (
          <g key={i}>
            <path d={d} fill="#3b2c1c" />
            <path d={d} fill="#ffcf3f" opacity={Math.min(1, level)} />
          </g>
        );
      })}
    </svg>
  );
}

/** Perceived colour of the RGB LED from the three duty cycles. */
export function rgbColor([r, g, b]: number[] = [0, 0, 0]) {
  const channel = (v: number) => Math.round(255 * Math.min(1, v) ** 0.6);
  return { css: `rgb(${channel(r)} ${channel(g)} ${channel(b)})`, level: Math.min(1, Math.max(r, g, b) ** 0.6) };
}
