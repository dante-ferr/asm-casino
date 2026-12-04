import { useState } from 'react';
import type { Snapshot } from '../sim/types';
import { CAPS, keyHandlers } from './Key';
import { JOINTS, LEFT_Y, PARTS, PIN_NAMES, RIGHT_Y, SEG_Y, WIRES, type PartId, type Wire } from './circuit';
import type { Lang, Strings } from './i18n';
import { Digit, Lcd, Matrix, rgbColor } from './parts';

const INK = '#d9c7e0';

function wireStyle(net: Wire['net'], s: Snapshot | null) {
  if (net === 'vcc') return { stroke: '#ff6b6b', busy: false };
  if (net === 'gnd') return { stroke: '#7f6a8a', busy: false };
  if (!s) return { stroke: '#5d4a68', busy: false };
  // A0 is analog: colour follows the voltage
  const level = net === 14 ? s.adcVolts / 5 : s.duty[net];
  return { stroke: `color-mix(in srgb, #ffd25e ${Math.round(level * 100)}%, #5d4a68)`, busy: s.edges[net] > 0 };
}

export default function Schematic({ snapshot: s, lang, t }: { snapshot: Snapshot | null; lang: Lang; t: Strings }) {
  const [selected, setSelected] = useState<PartId | null>(null);

  const part = (id: PartId, children: React.ReactNode) => (
    <g
      key={id}
      role="button"
      tabIndex={0}
      aria-label={PARTS[id][lang][0]}
      aria-pressed={selected === id}
      className="cursor-pointer"
      style={{ filter: selected === id ? 'drop-shadow(0 0 7px #ff86a6)' : undefined }}
      onClick={() => setSelected(id)}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        e.stopPropagation();
        setSelected(id);
      }}
    >
      {children}
    </g>
  );
  const resistor = (x: number, y: number, vertical = false) => (
    <rect x={x} y={y} width={vertical ? 9 : 34} height={vertical ? 40 : 10} rx="2" fill="#e9d3a3" stroke="#8a5b1c" />
  );
  const label = (x: number, y: number, text: string, anchor: 'start' | 'middle' | 'end' = 'middle') => (
    <text x={x} y={y} textAnchor={anchor} fontSize="12" fill={INK}>{text}</text>
  );
  const bjt = (x: number, y: number) => (
    <g>
      <circle cx={x} cy={y} r="21" fill="#24102e" stroke={INK} strokeWidth="2" />
      <path d={`M${x} ${y + 21}V${y + 6}M${x - 13} ${y + 6}h26M${x - 7} ${y + 6}L${x - 20} ${y - 8}M${x + 7} ${y + 6}L${x + 20} ${y - 8}`} stroke={INK} strokeWidth="2.5" fill="none" />
    </g>
  );

  const lamp = rgbColor(s?.rgb);
  const activePins = selected ? [...new Set(WIRES.filter((w) => w.part === selected && typeof w.net === 'number').map((w) => w.net as number))] : [];

  return (
    <div className="mx-auto w-full" style={{ maxWidth: 'max(48rem, calc((100dvh - 15rem) * 1.35))' }}>
      <div className="overflow-x-auto rounded-2xl border border-brass/30 bg-[#1b0b24]">
        <svg viewBox="25 10 1180 890" className="block w-full min-w-[640px]">
          {WIRES.map((wire, i) => {
            const style = wireStyle(wire.net, s);
            const marked = selected === wire.part;
            return (
              <g key={i} onClick={() => setSelected(wire.part)} className="cursor-pointer">
                {marked && <polyline points={wire.points} fill="none" stroke="#ff86a6" strokeWidth="8" opacity="0.55" />}
                <polyline points={wire.points} fill="none" stroke={style.stroke} strokeWidth="2.5" strokeDasharray={style.busy ? '9 3' : undefined} />
                <polyline points={wire.points} fill="none" stroke="transparent" strokeWidth="9" />
              </g>
            );
          })}
          {JOINTS.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="3.5" fill={INK} />)}

          {part('uno', (
            <g>
              <rect x="587" y="292" width="208" height="300" rx="10" fill="#1f4e8c" />
              <rect x="615" y="555" width="55" height="62" fill="#9b9ba5" />
              <rect x="755" y="544" width="40" height="58" fill="#0d0a10" />
              <text x="691" y="525" textAnchor="middle" fontSize="18" fontWeight="600" fill="#fff">Arduino Uno</text>
              {LEFT_Y.map((y, i) => <text key={y} x="594" y={y + 4} fontSize="11" fill="#fff">{PIN_NAMES[i]}</text>)}
              {RIGHT_Y.map((y, i) => <text key={y} x="788" y={y + 4} fontSize="11" textAnchor="end" fill="#fff">A{i}</text>)}
              <text x="594" y="492" fontSize="11" fill="#fff">GND</text>
              <text x="788" y="434" fontSize="11" textAnchor="end" fill="#fff">5V</text>
            </g>
          ))}
          {part('lcd', (
            <g>
              <rect x="560" y="20" width="312" height="108" rx="6" fill="#2b4566" />
              <Lcd rows={s?.lcd} x={568} y={30} width={296} height={74} />
              {label(587, 122, 'SDA')}{label(620, 122, 'SCL')}
            </g>
          ))}
          {part('i2cR', <g>{resistor(844, 271, true)}{resistor(857, 271, true)}{label(876, 295, '4.7 kΩ', 'start')}</g>)}
          {part('matrix', (
            <g>
              <rect x="890" y="465" width="120" height="146" rx="6" fill="#2b4566" />
              {label(961, 480, 'CS')}{label(973, 492, 'DIN')}{label(991, 480, 'SCK')}
              <rect x="896" y="497" width="108" height="108" fill="#17110f" />
              <Matrix rows={s?.matrix} intensity={s?.matrixIntensity} x={898} y={499} width={104} height={104} />
              {label(950, 628, 'MAX7219')}
            </g>
          ))}
          {part('keyR', <g>{resistor(1043, 380, true)}{label(1036, 405, '10 kΩ', 'end')}</g>)}
          {part('keys', <g>{resistor(1140, 308)}{resistor(1140, 367)}{label(1157, 301, '10 kΩ')}{label(1157, 360, '22 kΩ')}</g>)}
          {CAPS.map((key, i) => {
            const y = [255, 313, 372][i];
            const down = !!s?.keys[i];
            return (
              <g key={key.label} role="button" tabIndex={0} aria-label={key.label} className="cursor-pointer" style={{ touchAction: 'none' }} {...keyHandlers(i)} onClickCapture={() => setSelected('keys')}>
                <rect x="1075" y={y - 24} width="48" height="46" fill="transparent" />
                <line x1="1078" x2="1120" y1={down ? y : y - 9} y2={down ? y : y - 9} stroke={INK} strokeWidth="3" />
                <rect x="1085" y={y + (down ? 6 : 4)} width="28" height="20" rx="5" fill={key.cap} opacity={down ? 0.7 : 1} />
                <text x="1099" y={y + (down ? 20 : 18)} textAnchor="middle" fontSize="11" fontWeight="700" fill="#24102e">{i === 2 ? 'SEL' : key.label}</text>
              </g>
            );
          })}
          {part('rgb', (
            <g>
              <rect x="310" y="270" width="34" height="40" rx="12" fill="#17110f" />
              <circle cx="327" cy="290" r="11" fill={lamp.level > 0.02 ? lamp.css : '#4c3b52'} style={{ filter: lamp.level > 0.02 ? `drop-shadow(0 0 ${12 * lamp.level}px ${lamp.css})` : undefined }} />
              {label(327, 262, 'RGB')}
            </g>
          ))}
          {part('rgbR', <g>{resistor(382, 256)}{resistor(382, 285)}{resistor(382, 314)}{label(399, 250, '330 Ω')}{label(399, 341, '220 Ω')}</g>)}
          {part('buzzer', (
            <g>
              <path d="M208 250h58l-18 22v18h-22v-18z" fill="#24102e" stroke={s?.edges[4] ? '#ffd25e' : INK} strokeWidth="2.5" />
              {s?.edges[4] ? <path d="M212 238q25-16 50 0M222 245q15-9 30 0" stroke="#ffd25e" strokeWidth="2" fill="none" /> : null}
            </g>
          ))}
          {part('buzzerR', <g>{resistor(301, 355)}{label(318, 382, '220 Ω')}</g>)}
          {part('segR', <g>{Array.from({ length: 7 }, (_, i) => <g key={i}>{resistor(103, SEG_Y(i) - 5)}</g>)}{label(120, 660, '220 Ω')}</g>)}
          {part('digitL', <Digit levels={s?.segments[0]} x={220} y={655} width={56} height={90} />)}
          {part('digitR', <Digit levels={s?.segments[1]} x={337} y={655} width={56} height={90} />)}
          {part('bjtL', <g>{bjt(295, 827)}{resistor(313, 868)}{label(330, 890, '1 kΩ')}</g>)}
          {part('bjtR', <g>{bjt(412, 757)}{resistor(428, 798)}{label(445, 822, '1 kΩ')}</g>)}
        </svg>
      </div>

      <div className="mt-3 min-h-32 rounded-2xl bg-night-2 p-4" aria-live="polite">
        {selected ? (
          <>
            <h2 className="text-lg font-semibold text-brass">{PARTS[selected][lang][0]}</h2>
            <p className="mt-1 max-w-[75ch] leading-relaxed">{PARTS[selected][lang][1]}</p>
            {s && (
              <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ivory/75 tabular-nums">
                {activePins.map((pin) => (
                  <li key={pin}>
                    {PIN_NAMES[pin]}: {pin === 14 ? `${s.adcVolts.toFixed(2)} V` : `${Math.round(s.duty[pin] * 100)}% high, ${s.edges[pin]} edges / 16 ms`}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="text-ivory/75">{t.pick}</p>
        )}
      </div>
    </div>
  );
}
