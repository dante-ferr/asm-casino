// Models of the external parts in circuit/FrenchRoulette.sim1. Each one only sees
// pin levels (or a bus), never the firmware's memory.

/** HD44780-compatible text LCD behind an AIP31068 I2C interface (write only). */
export class Aip31068 {
  static readonly ADDRESS = 0x7c;
  readonly ddram = new Uint8Array(128).fill(32);
  displayOn = false;
  private address = 0;
  private increment = 1;
  private cgram = false;

  private sda = 1;
  private scl = 1;
  private bits = 0;
  private shift = 0;
  private phase: 'idle' | 'address' | 'control' | 'payload' = 'idle';
  private control = 0;

  /** Feed the bus line levels after every change. */
  lines(sda: number, scl: number) {
    if (scl && this.scl && sda !== this.sda) {
      // SDA moving while SCL is high is a START (falling) or STOP (rising)
      this.phase = sda ? 'idle' : 'address';
      this.bits = 0;
      this.shift = 0;
    } else if (scl && !this.scl && this.phase !== 'idle') {
      if (this.bits === 8) {
        this.bits = 0; // ninth clock is the ACK slot
        this.shift = 0;
      } else {
        this.shift = ((this.shift << 1) | sda) & 0xff;
        if (++this.bits === 8) this.byte(this.shift);
      }
    }
    this.sda = sda;
    this.scl = scl;
  }

  private byte(value: number) {
    if (this.phase === 'address') {
      this.phase = value === Aip31068.ADDRESS ? 'control' : 'idle';
    } else if (this.phase === 'control') {
      this.control = value;
      this.phase = 'payload';
    } else {
      if (this.control & 0x40) this.data(value);
      else this.command(value);
      if (this.control & 0x80) this.phase = 'control'; // Co=1: another control byte follows
    }
  }

  private command(c: number) {
    if (c & 0x80) {
      this.address = c & 0x7f;
      this.cgram = false;
    } else if (c & 0x40) this.cgram = true;
    else if (c & 0x20) return; // function set
    else if (c & 0x10) {
      if (!(c & 0x08)) this.address = (this.address + (c & 0x04 ? 1 : 127)) & 0x7f;
    } else if (c & 0x08) this.displayOn = !!(c & 0x04);
    else if (c & 0x04) this.increment = c & 0x02 ? 1 : -1;
    else if (c & 0x02) this.address = 0;
    else if (c & 0x01) {
      this.ddram.fill(32);
      this.address = 0;
      this.increment = 1;
      this.cgram = false;
    }
  }

  private data(value: number) {
    if (this.cgram) return; // the firmware defines no custom glyphs
    this.ddram[this.address] = value;
    this.address = (this.address + this.increment) & 0x7f;
  }

  /** The two visible 16-character rows as character codes. */
  rows(): number[][] {
    return [0x00, 0x40].map((start) =>
      Array.from(this.ddram.subarray(start, start + 16), (c) => (this.displayOn ? c : 32)),
    );
  }
}

/** MAX7219 LED driver with its 8x8 matrix. */
export class Max7219 {
  private readonly digits = new Uint8Array(8);
  private shift = 0;
  private sck = 0;
  private cs = 1;
  private on = false;
  private test = false;
  private scanLimit = 0;
  intensity = 0;

  lines(din: number, sck: number, cs: number) {
    if (sck && !this.sck) this.shift = ((this.shift << 1) | din) & 0xffff;
    if (cs && !this.cs) this.latch((this.shift >> 8) & 0x0f, this.shift & 0xff);
    this.sck = sck;
    this.cs = cs;
  }

  private latch(register: number, value: number) {
    if (register >= 1 && register <= 8) this.digits[register - 1] = value;
    else if (register === 0x0a) this.intensity = value & 0x0f;
    else if (register === 0x0b) this.scanLimit = value & 0x07;
    else if (register === 0x0c) this.on = !!(value & 1);
    else if (register === 0x0f) this.test = !!(value & 1);
  }

  /**
   * Rows top to bottom as seen on the bench: bit 0 is the leftmost LED. The module
   * is mounted rotated 180 degrees, so digit 8 is the top row.
   */
  rows(): number[] {
    return Array.from({ length: 8 }, (_, row) => {
      const digit = 7 - row;
      if (this.test) return 0xff;
      return this.on && digit <= this.scanLimit ? this.digits[digit] : 0;
    });
  }
}

/** Series resistance to ground of each key (A, B, Select), 10k pull-up on A0. */
export const KEY_OHMS = [0, 10_000, 22_000] as const;
export const PULLUP_OHMS = 10_000;

export function keypadVoltage(pressed: readonly boolean[], vcc = 5): number {
  let conductance = 0;
  for (let i = 0; i < KEY_OHMS.length; i++) {
    if (!pressed[i]) continue;
    if (KEY_OHMS[i] === 0) return 0;
    conductance += 1 / KEY_OHMS[i];
  }
  if (conductance === 0) return vcc;
  const r = 1 / conductance;
  return (vcc * r) / (r + PULLUP_OHMS);
}
