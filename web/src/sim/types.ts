export interface Snapshot {
  cycles: number;
  /** Emulated time / wall time over the last moments (1 = real time). */
  speed: number;
  lcd: number[][];
  matrix: number[];
  matrixIntensity: number;
  /** Brightness 0..1 of segments a..g, [left digit, right digit]. */
  segments: number[][];
  /** Brightness 0..1 of red, green, blue. */
  rgb: number[];
  /** Per Arduino pin 0..19 (D0..D13, A0..A5): fraction of time high, and edges seen. */
  duty: number[];
  edges: number[];
  keys: boolean[];
  adcVolts: number;
  code: { pc: number; stack: number[]; hot: [number, number][]; state: number; mode: number };
}

export type ToWorker =
  | { type: 'load'; hex: string; sampleRate: number }
  | { type: 'key'; key: number; down: boolean }
  | { type: 'reset' }
  | { type: 'audio'; on: boolean; sampleRate: number };

export type FromWorker = { type: 'snapshot'; snapshot: Snapshot } | { type: 'audio'; samples: Float32Array };
