import type { Snapshot } from '../sim/types';
import { CAPS, keyHandlers } from './Key';
import { keyGuide, type Strings } from './i18n';
import { Digit, Lcd, Matrix, rgbColor } from './parts';

// The 20 matrix LEDs the firmware moves the ball along, as [row, column]
const RING = [[1, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 6], [2, 7], [3, 7], [4, 7], [5, 7], [6, 6], [7, 5], [7, 4], [7, 3], [7, 2], [6, 1], [5, 0], [4, 0], [3, 0], [2, 0]];

/** Marquee bulbs mirroring the ring of the real matrix. */
function Bulbs({ rows }: { rows?: number[] }) {
  return (
    <div className="flex justify-between px-2" aria-hidden="true">
      {RING.map(([r, c], i) => {
        const lit = !!rows && !!((rows[r] >> c) & 1);
        return (
          <span
            key={i}
            className="size-2 rounded-full sm:size-2.5"
            style={{ background: lit ? '#fff6c4' : '#8a5b1c', boxShadow: lit ? '0 0 12px 4px #ffd25e99' : 'none' }}
          />
        );
      })}
    </div>
  );
}

export default function Casino({ snapshot, t }: { snapshot: Snapshot | null; t: Strings }) {
  const lamp = rgbColor(snapshot?.rgb);
  const guide = keyGuide(t, snapshot?.code.state ?? -1, snapshot?.code.mode ?? 0);
  return (
    <div className="mx-auto w-full" style={{ maxWidth: 'min(36rem, max(23rem, 66dvh))' }}>
      <div className="relative rounded-t-[45%_7rem] border-x-8 border-t-8 border-brass bg-lacquer px-4 pt-5 pb-3 text-center">
        <h1 className="font-marquee text-3xl text-ivory sm:text-4xl" style={{ textShadow: '0 3px 0 #7a1234, 0 0 24px #ffd25e66' }}>
          Roleta Francesa
        </h1>
        <p className="mx-auto mt-1 mb-3 text-sm text-ivory/80">{t.subtitle}</p>
        <Bulbs rows={snapshot?.matrix} />
      </div>

      <div className="border-x-8 border-brass bg-lacquer px-4 pb-3 sm:px-8">
        <div className="rounded-2xl bg-night p-3 shadow-[inset_0_4px_12px_#0009]">
          <Lcd rows={snapshot?.lcd} className="block w-full rounded-md" />
        </div>

        <div className="mt-3 grid grid-cols-[1fr_2fr_1fr] items-center gap-3 sm:gap-5">
          <div role="group" aria-label={t.player}>
            <div className="flex justify-center gap-1 rounded-lg bg-night p-2">
              <Digit levels={snapshot?.segments[0]} className="w-1/2" />
              <Digit levels={snapshot?.segments[1]} className="w-1/2" />
            </div>
          </div>
          <div role="group" aria-label={t.ball}>
            <div className="aspect-square rounded-2xl border-[10px] border-brass bg-felt p-[7%] shadow-[0_8px_24px_#0008,inset_0_0_20px_#0007]">
              <div className="rounded-lg bg-[#17110f] p-1.5">
                <Matrix rows={snapshot?.matrix} intensity={snapshot?.matrixIntensity} className="block w-full" />
              </div>
            </div>
          </div>
          <div role="group" aria-label={t.lamp}>
            <div
              className="mx-auto aspect-square w-3/4 rounded-full border-4 border-brass"
              style={{
                background: `radial-gradient(circle at 35% 30%, #ffffffaa 0 6%, transparent 30%), ${lamp.level > 0.02 ? lamp.css : '#4c3b52'}`,
                boxShadow: lamp.level > 0.02 ? `0 0 ${36 * lamp.level}px ${10 * lamp.level}px ${lamp.css}` : 'none',
              }}
            />
          </div>
        </div>
      </div>

      <div className="rounded-b-3xl border-8 border-brass bg-felt px-3 py-3 shadow-[0_24px_60px_#0009]">
        <div className="grid grid-cols-3 gap-2">
          {CAPS.map((key, i) => (
            <div key={key.label} className="flex flex-col items-center gap-2 text-center">
              <button type="button" className="arcade" data-down={!!snapshot?.keys[i]} aria-label={`${key.label}: ${guide[i]}`} {...keyHandlers(i)}>
                <span className="arcade-collar">
                  <span className="arcade-cap text-night" style={{ '--cap': key.cap, '--cap-side': key.side } as React.CSSProperties}>
                    {i === 2 ? <span className="text-sm">{t.select}</span> : key.label}
                  </span>
                </span>
              </button>
              <span className="text-sm font-medium">{guide[i]}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="mt-4 text-center text-sm text-ivory/70">{t.hold}</p>
    </div>
  );
}
