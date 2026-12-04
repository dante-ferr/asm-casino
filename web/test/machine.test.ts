// Drives the real firmware through the part models, as a player would.
import { describe, expect, it } from 'vitest';
import firmware from '../src/generated/firmware.json';
import { keypadVoltage } from '../src/sim/devices';
import { CLOCK_HZ, Machine, WINDOW_CYCLES, parseHex } from '../src/sim/machine';

const [A, B, SELECT] = [0, 1, 2];
const program = parseHex(firmware.hex);
const ms = (m: Machine, n: number) => m.run(m.cycles + (n * CLOCK_HZ) / 1000);
const text = (m: Machine) => m.lcd.rows().map((r) => String.fromCharCode(...r).trimEnd());
const state = (m: Machine) => m.read(0x015a);
const press = (m: Machine, key: number, hold = 150) => {
  m.setKey(key, true);
  ms(m, hold);
  m.setKey(key, false);
  ms(m, 300);
};
const balance = (m: Machine, player: number) => (m.read(0x100 + (player - 1) * 16) << 8) | m.read(0x101 + (player - 1) * 16);
const look = (m: Machine) => {
  for (let i = 0; i < 4; i++) {
    m.run(m.cycles + WINDOW_CYCLES);
    m.snapshot();
  }
  m.run(m.cycles + WINDOW_CYCLES);
  return m.snapshot();
};
const SEGMENTS: Record<string, string> = { '1111110': '0', '0110000': '1', '1101101': '2', '1111001': '3', '0110011': '4' };
const digits = (m: Machine) => look(m).segments.map((d) => SEGMENTS[d.map((v) => (v > 0.4 ? 1 : 0)).join('')] ?? '?').join('');

describe('keypad ladder', () => {
  it('produces the ADC bands the firmware expects', () => {
    const adc = (keys: boolean[]) => Math.min(1023, Math.floor((keypadVoltage(keys) / 5) * 1024));
    expect(adc([false, false, false])).toBe(1023);
    expect(adc([true, false, false])).toBe(0);
    expect(adc([false, true, false])).toBe(512);
    expect(adc([false, false, true])).toBe(704);
  });
});

describe('firmware on the emulated board', () => {
  it('boots to the welcome screen with the ball moving', () => {
    const m = new Machine(program);
    ms(m, 400);
    expect(text(m)[0]).toBe('Roleta Francesa');
    const first = m.matrix.rows().join();
    ms(m, 900);
    expect(m.matrix.rows().join()).not.toBe(first);
    expect(state(m)).toBe(9);
  });

  it('plays a full single-player round', () => {
    const m = new Machine(program);
    ms(m, 400);
    press(m, A, 600);
    ms(m, 500);
    expect(state(m)).toBe(8);
    expect(text(m)[0]).toContain('Qtd Jogadores');
    press(m, B); // 4 wraps to 1
    press(m, SELECT);
    expect(state(m)).toBe(0);
    expect(text(m).join(' ')).toContain('1000');
    expect(digits(m)).toBe('01');

    press(m, B);
    expect(state(m)).toBe(7);
    press(m, B);
    press(m, SELECT);
    expect(balance(m, 1)).toBe(1100);

    press(m, SELECT);
    expect(state(m)).toBe(1);
    expect(text(m).join(' ')).toContain('<');
    press(m, SELECT);
    expect(m.read(22)).toBe(1); // r22: betting mode "amount"
    press(m, B); // 100
    press(m, SELECT);
    expect(m.read(22)).toBe(2); // "confirm"
    press(m, SELECT); // confirm
    ms(m, 20_000);
    expect(state(m)).toBe(0);
    expect([1000, 1200]).toContain(balance(m, 1));
  });

  it('drives the buzzer with an audible square wave', () => {
    const m = new Machine(program);
    m.setAudio(48_000);
    ms(m, 1000);
    const samples = m.takeAudio()!;
    expect(samples.length).toBeGreaterThan(47_000);
    expect(samples.some((s) => s > 0.9)).toBe(true);
  });
});
