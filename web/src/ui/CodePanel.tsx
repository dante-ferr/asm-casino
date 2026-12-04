// The firmware's own source, marked with where the processor is.
import { useEffect, useMemo, useRef, useState } from 'react';
import firmware from '../generated/firmware.json';
import type { Snapshot } from '../sim/types';
import type { Strings } from './i18n';

const map = firmware.map as unknown as Record<string, [string, number]>;
const sources = firmware.sources as Record<string, string[]>;
const labels = firmware.labels as unknown as [number, string][];

// Labels that are called somewhere, e.g. buzzer_delay_loop, are routines too
const called = new Set(
  Object.values(sources).flatMap((lines) => lines.flatMap((line) => /^\s*r?call\s+(\w+)/.exec(line)?.[1] ?? [])),
);

/** Routine containing a word address. */
function routine(address: number) {
  let name = '?';
  for (const [start, label] of labels) {
    if (start > address) break;
    // Other lower_case labels are branches inside a routine
    if (/^[A-Z]/.test(label) || called.has(label)) name = label;
  }
  return name;
}

export default function CodePanel({ snapshot, t }: { snapshot: Snapshot | null; t: Strings }) {
  const [follow, setFollow] = useState(true);
  const [view, setView] = useState<{ file: string; line: number }>({ file: 'main.asm', line: 0 });
  const [code, setCode] = useState(snapshot?.code);
  const latest = useRef(snapshot);
  latest.current = snapshot;
  const list = useRef<HTMLOListElement>(null);

  // Sample a few times a second: faster than that nobody can read
  useEffect(() => {
    const timer = setInterval(() => setCode(latest.current?.code), 250);
    return () => clearInterval(timer);
  }, []);

  const here = code ? map[code.pc] : undefined;
  useEffect(() => {
    if (follow && here) setView({ file: here[0], line: here[1] });
  }, [follow, here]);

  useEffect(() => {
    const box = list.current;
    const line = box?.children[view.line] as HTMLElement | undefined;
    if (box && line) box.scrollTop = line.offsetTop - box.clientHeight / 2;
  }, [view]);

  const heat = useMemo(() => {
    const counts = new Map<number, number>();
    let max = 1;
    for (const [pc, n] of code?.hot ?? []) {
      const at = map[pc];
      if (at?.[0] !== view.file) continue;
      counts.set(at[1], (counts.get(at[1]) ?? 0) + n);
      max = Math.max(max, counts.get(at[1])!);
    }
    return { counts, max };
  }, [code, view.file]);

  const open = (address: number) => {
    const at = map[address];
    if (!at) return;
    setFollow(false);
    setView({ file: at[0], line: at[1] });
  };
  const frames = code ? [...code.stack, code.pc] : [];

  return (
    <aside className="flex h-[80dvh] min-w-0 flex-col rounded-2xl border border-brass/30 bg-[#1b0b24] p-3">
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label={t.file}
          className="min-w-0 flex-1 rounded-lg border border-brass/40 bg-night px-2 py-1.5 font-mono text-xs"
          value={view.file}
          onChange={(e) => {
            setFollow(false);
            setView({ file: e.target.value, line: 0 });
          }}
        >
          {Object.keys(sources).sort().map((file) => <option key={file}>{file}</option>)}
        </select>
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" className="accent-brass" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
          {t.follow}
        </label>
      </div>
      <p className="mt-2 text-sm">
        {t.state}: <strong className="text-brass">{t.states[code?.state ?? 9]}</strong>
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-1 text-xs" aria-label={t.callStack}>
        <span className="mr-1 text-ivory/70">{t.callStack}:</span>
        {frames.map((address, i) => (
          <button key={i} type="button" className="cursor-pointer rounded bg-ivory/10 px-1.5 py-0.5 font-mono" onClick={() => open(address)}>
            {routine(address)}
          </button>
        ))}
      </div>
      <ol ref={list} className="relative mt-2 min-h-0 flex-1 overflow-auto rounded-lg bg-night font-mono text-xs leading-5">
        {sources[view.file]?.map((text, i) => {
          const current = here?.[0] === view.file && here[1] === i;
          const warmth = (heat.counts.get(i) ?? 0) / heat.max;
          return (
            <li
              key={i}
              className="flex w-max min-w-full gap-3 px-2 whitespace-pre"
              style={{ background: current ? '#eab54e55' : warmth ? `rgb(255 134 166 / ${0.08 + warmth * 0.35})` : undefined }}
            >
              <span className="w-8 shrink-0 text-right text-ivory/35 select-none">{i + 1}</span>
              <span className={text.trim().startsWith(';') ? 'text-ivory/50' : ''}>{text.replaceAll('\t', '    ')}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-xs text-ivory/65">{t.codeNote}</p>
    </aside>
  );
}
