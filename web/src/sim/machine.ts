// ATmega328P (avr8js) running the real hex, wired to the part models.
import { AVRADC, AVRIOPort, AVRTimer, CPU, adcConfig, avrInstruction, portBConfig, portCConfig, portDConfig, timer0Config, timer1Config } from 'avr8js';
import { Aip31068, Max7219, keypadVoltage } from './devices';
import type { Snapshot } from './types';

export const CLOCK_HZ = 16_000_000;
/** 16 ms: exactly one period of the firmware's 8-step software PWM, so no beating. */
export const WINDOW_CYCLES = CLOCK_HZ * 0.016;
const FSM_STATE_ADDR = 0x015a;
const TIMER0_COMPA_VECTOR = 0x1c;

export function parseHex(hex: string): Uint16Array {
  const bytes = new Uint8Array(0x8000);
  for (const line of hex.split(/\r?\n/)) {
    if (line[0] !== ':') continue;
    const count = parseInt(line.slice(1, 3), 16);
    const address = parseInt(line.slice(3, 7), 16);
    if (line.slice(7, 9) !== '00') continue;
    for (let i = 0; i < count; i++) bytes[address + i] = parseInt(line.slice(9 + i * 2, 11 + i * 2), 16);
  }
  return new Uint16Array(bytes.buffer);
}

export class Machine {
  private cpu!: CPU;
  private adc!: AVRADC;
  lcd!: Aip31068;
  matrix!: Max7219;
  private keys = [false, false, false];

  // Pin levels as a bit mask over Arduino pins 0..19
  private levels = 0;
  private since = 0;
  private windowStart = 0;
  private high = new Float64Array(20);
  private edges = new Uint32Array(20);
  private segmentTime = [new Float64Array(7), new Float64Array(7)];
  private rgbTime = new Float64Array(3);
  private segments = [new Array<number>(7).fill(0), new Array<number>(7).fill(0)];
  private rgb = [0, 0, 0];

  private stack: number[] = [];
  private hot = new Map<number, number>();
  private sampleIn = 0;

  private audio: { perSample: number; filled: number; high: number; out: number[] } | null = null;

  constructor(private readonly program: Uint16Array) {
    this.reset();
  }

  reset() {
    const cpu = (this.cpu = new CPU(this.program, 0x900));
    const ports = [new AVRIOPort(cpu, portDConfig), new AVRIOPort(cpu, portBConfig), new AVRIOPort(cpu, portCConfig)];
    new AVRTimer(cpu, timer0Config);
    new AVRTimer(cpu, timer1Config);
    this.adc = new AVRADC(cpu, adcConfig);
    this.lcd = new Aip31068();
    this.matrix = new Max7219();
    this.levels = this.since = this.windowStart = 0;
    this.high.fill(0);
    this.edges.fill(0);
    this.segmentTime.forEach((t) => t.fill(0));
    this.rgbTime.fill(0);
    this.segments.forEach((s) => s.fill(0));
    this.rgb.fill(0);
    this.stack = [];
    this.hot.clear();
    if (this.audio) this.audio = { ...this.audio, filled: 0, high: 0, out: [] };
    this.adc.channelValues[0] = keypadVoltage(this.keys);
    for (const port of ports) port.addListener(() => this.pinsChanged());
  }

  get cycles() {
    return this.cpu.cycles;
  }

  setKey(key: number, down: boolean) {
    this.keys[key] = down;
    this.adc.channelValues[0] = keypadVoltage(this.keys);
  }

  setAudio(sampleRate: number | null) {
    this.settle();
    this.audio = sampleRate ? { perSample: CLOCK_HZ / sampleRate, filled: 0, high: 0, out: [] } : null;
  }

  takeAudio(): Float32Array | null {
    if (!this.audio) return null;
    this.settle();
    const samples = Float32Array.from(this.audio.out);
    this.audio.out.length = 0;
    return samples;
  }

  /** Electrical level of every pin, from the DDR and PORT registers. */
  private readLevels(): number {
    const d = this.cpu.data;
    const ddrb = d[0x24], portb = d[0x25], ddrc = d[0x27], portc = d[0x28], ddrd = d[0x2a], portd = d[0x2b];
    const outD = ddrd & portd;
    const outB = ddrb & portb & 0x3f;
    let outC = ddrc & portc & 0x3f;
    // A4/A5 are an open-drain bus with 4.7k pull-ups: high unless driven low
    outC |= ~ddrc & 0x30;
    // A0 reads as high while no key pulls it down
    if (!this.keys.some(Boolean)) outC |= 1;
    return outD | (outB << 8) | (outC << 14);
  }

  private pinsChanged() {
    const next = this.readLevels();
    if (next === this.levels) return;
    this.settle();
    const changed = next ^ this.levels;
    for (let pin = 0; pin < 20; pin++) if (changed & (1 << pin)) this.edges[pin]++;
    this.levels = next;
    const pin = (n: number) => (next >> n) & 1;
    // A1 DIN, A2 SCK, A3 CS, A4 SDA, A5 SCL
    this.matrix.lines(pin(15), pin(16), pin(17));
    this.lcd.lines(pin(18), pin(19));
  }

  /** Account for the time spent at the current levels. */
  private settle() {
    const dt = this.cpu.cycles - this.since;
    if (dt <= 0) return;
    this.since = this.cpu.cycles;
    const levels = this.levels;
    for (let pin = 0; pin < 20; pin++) if (levels & (1 << pin)) this.high[pin] += dt;

    // Segments a..g are D5..D11. Each digit's cathode is switched by an NPN:
    // left digit from D13, right digit from D12 (conducting when the pin is high).
    const bases = [(levels >> 13) & 1, (levels >> 12) & 1];
    for (let digit = 0; digit < 2; digit++) {
      if (!bases[digit]) continue;
      for (let s = 0; s < 7; s++) if (levels & (1 << (5 + s))) this.segmentTime[digit][s] += dt;
    }
    // RGB LED: red on D2, green on D1, blue on D3
    if (levels & (1 << 2)) this.rgbTime[0] += dt;
    if (levels & (1 << 1)) this.rgbTime[1] += dt;
    if (levels & (1 << 3)) this.rgbTime[2] += dt;

    const audio = this.audio;
    if (audio) {
      const buzzer = (levels >> 4) & 1;
      let left = dt;
      while (left > 0) {
        const step = Math.min(left, audio.perSample - audio.filled);
        audio.filled += step;
        if (buzzer) audio.high += step;
        left -= step;
        if (audio.filled >= audio.perSample - 1e-6) {
          audio.out.push(audio.high / audio.filled);
          audio.filled = audio.high = 0;
        }
      }
    }
  }

  /** Execute until the cycle counter reaches `target`. */
  run(target: number) {
    const cpu = this.cpu;
    const program = this.program;
    while (cpu.cycles < target) {
      const op = program[cpu.pc];
      const from = cpu.pc;
      avrInstruction(cpu);
      // Shadow call stack for the code panel: rcall, call, icall / ret, reti
      if ((op & 0xf000) === 0xd000 || (op & 0xfe0e) === 0x940e || op === 0x9509) this.stack.push(from);
      else if (op === 0x9508 || op === 0x9518) this.stack.pop();
      const before = cpu.pc;
      cpu.tick();
      if (cpu.pc !== before && cpu.pc === TIMER0_COMPA_VECTOR) this.stack.push(before);
      if (--this.sampleIn <= 0) {
        this.sampleIn = 61;
        this.hot.set(cpu.pc, (this.hot.get(cpu.pc) ?? 0) + 1);
      }
    }
  }

  /** What an observer sees; closes the current persistence window. */
  snapshot(speed = 1): Snapshot {
    this.settle();
    const span = Math.max(1, this.cpu.cycles - this.windowStart);
    this.windowStart = this.cpu.cycles;
    // Blend with the previous window, like an eye does
    const blend = (previous: number, now: number) => (previous + 2 * Math.min(1, now)) / 3;
    for (let digit = 0; digit < 2; digit++) {
      // A multiplexed digit is lit at most half of the time: that is full brightness
      for (let s = 0; s < 7; s++) this.segments[digit][s] = blend(this.segments[digit][s], (this.segmentTime[digit][s] / span) * 2);
      this.segmentTime[digit].fill(0);
    }
    for (let c = 0; c < 3; c++) this.rgb[c] = blend(this.rgb[c], this.rgbTime[c] / span);
    this.rgbTime.fill(0);
    const duty = Array.from(this.high, (t) => t / span);
    const edges = Array.from(this.edges);
    this.high.fill(0);
    this.edges.fill(0);
    const hot = [...this.hot].sort((a, b) => b[1] - a[1]).slice(0, 40);
    this.hot.clear();
    return {
      cycles: this.cpu.cycles,
      speed,
      lcd: this.lcd.rows(),
      matrix: this.matrix.rows(),
      matrixIntensity: this.matrix.intensity,
      segments: this.segments.map((s) => s.slice()),
      rgb: this.rgb.slice(),
      duty,
      edges,
      keys: this.keys.slice(),
      adcVolts: keypadVoltage(this.keys),
      code: { pc: this.cpu.pc, stack: this.stack.slice(-8), hot, state: this.cpu.data[FSM_STATE_ADDR], mode: this.cpu.data[22] },
    };
  }

  /** RAM peek, for tests. */
  read(address: number) {
    return this.cpu.data[address];
  }
}
