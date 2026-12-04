// Keeps the machine in step with wall time, off the UI thread.
import { CLOCK_HZ, Machine, WINDOW_CYCLES, parseHex } from './machine';
import type { FromWorker, ToWorker } from './types';

const post = (message: FromWorker, transfer: Transferable[] = []) => self.postMessage(message, { transfer });

let machine: Machine | null = null;
let last = 0;
let owed = 0;
let nextSnapshot = 0;
let speed = 1;
let wall = 0;
let emulated = 0;
const pending: { at: number; key: number; down: boolean }[] = [];

function tick() {
  if (!machine) return;
  const now = performance.now();
  const elapsed = now - last;
  last = now;
  // Never try to catch up more than 50 ms after a stall
  owed = Math.min(owed + (elapsed / 1000) * CLOCK_HZ, CLOCK_HZ * 0.05);

  const start = machine.cycles;
  const target = start + owed;
  const deadline = now + 12;
  while (machine.cycles < target && performance.now() < deadline) {
    let stop = Math.min(target, nextSnapshot, machine.cycles + 16_000);
    if (pending.length) stop = Math.min(stop, Math.max(pending[0].at, machine.cycles + 1));
    machine.run(stop);
    while (pending.length && machine.cycles >= pending[0].at) {
      const { key, down } = pending.shift()!;
      machine.setKey(key, down);
    }
    if (machine.cycles >= nextSnapshot) {
      nextSnapshot += WINDOW_CYCLES;
      post({ type: 'snapshot', snapshot: machine.snapshot(speed) });
    }
  }
  owed -= machine.cycles - start;
  emulated += machine.cycles - start;
  wall += elapsed;
  if (wall > 500) {
    speed = emulated / ((wall / 1000) * CLOCK_HZ);
    wall = emulated = 0;
  }
  const samples = machine.takeAudio();
  if (samples?.length) post({ type: 'audio', samples }, [samples.buffer]);
}

function restart() {
  pending.length = 0;
  owed = 0;
  nextSnapshot = WINDOW_CYCLES;
  last = performance.now();
}

self.onmessage = ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === 'load') {
    machine = new Machine(parseHex(data.hex));
    restart();
    setInterval(tick, 4);
  } else if (!machine) return;
  else if (data.type === 'key') {
    // A finger is not synchronised to the CPU clock. The PRNG reads Timer1, so land
    // the edge at a random cycle within the next millisecond.
    const after = pending.length ? pending[pending.length - 1].at : machine.cycles;
    pending.push({ at: after + 1 + Math.floor(Math.random() * 16_000), key: data.key, down: data.down });
  } else if (data.type === 'reset') {
    machine.reset();
    restart();
  } else if (data.type === 'audio') machine.setAudio(data.on ? data.sampleRate : null);
};
