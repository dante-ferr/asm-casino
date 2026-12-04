// Main-thread side of the emulator: worker, sound and input.
import { useSyncExternalStore } from 'react';
import firmware from '../generated/firmware.json';
import type { FromWorker, Snapshot, ToWorker } from './types';

const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
const send = (message: ToWorker) => worker.postMessage(message);

let snapshot: Snapshot | null = null;
const listeners = new Set<() => void>();
let frame = 0;

worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
  if (data.type === 'audio') speaker?.port.postMessage(data.samples, [data.samples.buffer]);
  else {
    snapshot = data.snapshot;
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      listeners.forEach((listener) => listener());
    });
  }
};
send({ type: 'load', hex: firmware.hex, sampleRate: 48_000 });

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useSnapshot = () => useSyncExternalStore(subscribe, () => snapshot);

// ---- keys: held while any source (mouse, touch, keyboard) holds them ----
const holders = [new Set<string>(), new Set<string>(), new Set<string>()];
export function hold(key: number, source: string, down: boolean) {
  const was = holders[key].size > 0;
  if (down) holders[key].add(source);
  else holders[key].delete(source);
  const is = holders[key].size > 0;
  if (was !== is) send({ type: 'key', key, down: is });
}
export const releaseAll = () => holders.forEach((set, key) => [...set].forEach((source) => hold(key, source, false)));
export const resetBoard = () => send({ type: 'reset' });

// ---- sound: the buzzer pin, sampled, played through a DC-blocking filter ----
const WORKLET = `
registerProcessor('buzzer', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = []; this.offset = 0; this.size = 0; this.last = 0; this.out = 0; this.playing = false;
    this.port.onmessage = ({ data }) => {
      this.queue.push(data); this.size += data.length;
      while (this.size > sampleRate * 0.15) { this.size -= this.queue.shift().length - this.offset; this.offset = 0; }
    };
  }
  process(_, [[channel]]) {
    if (!this.playing && this.size > sampleRate * 0.04) this.playing = true;
    for (let i = 0; i < channel.length; i++) {
      let x = this.last;
      if (this.playing && this.queue.length) {
        x = this.queue[0][this.offset++]; this.size--;
        if (this.offset === this.queue[0].length) { this.queue.shift(); this.offset = 0; }
      } else this.playing = false;
      this.out = x - this.last + 0.995 * this.out; this.last = x;
      channel[i] = this.out * 0.15;
    }
    return true;
  }
});`;

let context: AudioContext | null = null;
let speaker: AudioWorkletNode | null = null;
let muted = false;

// The Sound button shows what is actually audible, not just the preference: until the
// browser lets the context run, the page is silent and one click must turn it on.
const audible = () => !muted && context?.state === 'running';
const audioListeners = new Set<() => void>();
const audioChanged = () => audioListeners.forEach((listener) => listener());
const subscribeAudio = (listener: () => void) => {
  audioListeners.add(listener);
  return () => void audioListeners.delete(listener);
};
export const useAudible = () => useSyncExternalStore(subscribeAudio, audible);

/** Browsers only allow sound after a user gesture, so this is called from input handlers. */
export async function unlockAudio() {
  if (muted) return;
  if (context) return void context.resume();
  context = new AudioContext();
  context.onstatechange = audioChanged;
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
  await context.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
  speaker = new AudioWorkletNode(context, 'buzzer', { numberOfInputs: 0, outputChannelCount: [1] });
  speaker.connect(context.destination);
  send({ type: 'audio', on: !muted, sampleRate: context.sampleRate });
  audioChanged();
}

export function toggleSound() {
  muted = audible();
  if (context) {
    send({ type: 'audio', on: !muted, sampleRate: context.sampleRate });
    void (muted ? context.suspend() : context.resume());
  } else void unlockAudio();
  audioChanged();
}
