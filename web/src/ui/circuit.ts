// Geometry and explanations of the schematic, following circuit/FrenchRoulette.sim1.
import type { Lang } from './i18n';

export type PartId =
  | 'uno' | 'lcd' | 'i2cR' | 'matrix' | 'keys' | 'keyR' | 'rgb' | 'rgbR' | 'buzzer' | 'buzzerR'
  | 'segR' | 'digitL' | 'digitR' | 'bjtL' | 'bjtR';

/** net: Arduino pin number (0..19), or a rail. */
export interface Wire { net: number | 'gnd' | 'vcc'; part: PartId; points: string }

export const PIN_NAMES = ['D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D13', 'A0', 'A1', 'A2', 'A3', 'A4', 'A5'];
export const LEFT_Y = [313, 325, 336, 348, 360, 372, 383, 395, 418, 430, 442, 453, 465, 477];
export const RIGHT_Y = [372, 360, 348, 336, 325, 313]; // A0..A5
export const SEG_Y = (i: number) => 564 + i * 12;

const segmentWires: Wire[] = Array.from({ length: 7 }, (_, i) => {
  const pin = 5 + i;
  const y = SEG_Y(i);
  const rail = [79, 73, 67, 62, 56, 50, 44][i];
  const pinY = 663 + i * 12;
  return [
    { net: pin, part: 'segR' as const, points: `587,${LEFT_Y[pin]} ${rail},${LEFT_Y[pin]} ${rail},${y} 103,${y}` },
    { net: pin, part: 'digitL' as const, points: `137,${y} ${213 - i * 6},${y} ${213 - i * 6},${pinY} 220,${pinY}` },
    { net: pin, part: 'digitR' as const, points: `${213 - i * 6},${y} ${330 - i * 6},${y} ${330 - i * 6},${pinY} 337,${pinY}` },
  ];
}).flat();

export const WIRES: Wire[] = [
  { net: 18, part: 'lcd', points: '587,128 587,161 820,161 820,325 795,325' },
  { net: 19, part: 'lcd', points: '599,128 599,150 826,150 826,313 795,313' },
  { net: 18, part: 'i2cR', points: '820,255 849,255 849,270' },
  { net: 19, part: 'i2cR', points: '826,243 861,243 861,270' },
  { net: 'vcc', part: 'i2cR', points: '849,313 849,430' },
  { net: 'vcc', part: 'i2cR', points: '861,313 861,430' },
  { net: 'vcc', part: 'keyR', points: '795,430 1048,430 1048,420' },
  { net: 17, part: 'matrix', points: '795,336 961,336 961,465' },
  { net: 15, part: 'matrix', points: '795,360 973,360 973,465' },
  { net: 16, part: 'matrix', points: '795,348 985,348 985,465' },
  { net: 14, part: 'keys', points: '795,372 1075,372' },
  { net: 14, part: 'keys', points: '1060,372 1060,255 1075,255' },
  { net: 14, part: 'keys', points: '1060,313 1075,313' },
  { net: 14, part: 'keyR', points: '1048,372 1048,380' },
  { net: 'gnd', part: 'keys', points: '1123,255 1188,255 1188,827 552,827' },
  { net: 'gnd', part: 'keys', points: '1123,313 1140,313' },
  { net: 'gnd', part: 'keys', points: '1174,313 1188,313' },
  { net: 'gnd', part: 'keys', points: '1123,372 1140,372' },
  { net: 'gnd', part: 'keys', points: '1174,372 1188,372' },
  { net: 2, part: 'rgbR', points: '344,278 365,278 365,261 382,261' },
  { net: 2, part: 'rgbR', points: '416,261 447,261 447,336 587,336' },
  { net: 1, part: 'rgbR', points: '344,290 382,290' },
  { net: 1, part: 'rgbR', points: '416,290 441,290 441,325 587,325' },
  { net: 3, part: 'rgbR', points: '344,302 365,302 365,319 382,319' },
  { net: 3, part: 'rgbR', points: '416,319 435,319 435,348 587,348' },
  { net: 4, part: 'buzzerR', points: '231,290 231,360 300,360' },
  { net: 4, part: 'buzzerR', points: '336,360 587,360' },
  { net: 'gnd', part: 'rgb', points: '310,290 266,290 266,488 587,488' },
  { net: 'gnd', part: 'buzzer', points: '243,290 243,348 266,348' },
  { net: 'gnd', part: 'bjtL', points: '552,488 552,827 316,827' },
  { net: 'gnd', part: 'bjtR', points: '552,757 433,757' },
  ...segmentWires,
  { net: 'gnd', part: 'bjtR', points: '376,741 376,757 391,757' },
  { net: 12, part: 'bjtR', points: '412,778 412,803 428,803' },
  { net: 12, part: 'bjtR', points: '462,803 517,803 517,465 587,465' },
  { net: 'gnd', part: 'bjtL', points: '260,741 260,827 274,827' },
  { net: 13, part: 'bjtL', points: '295,848 295,873 313,873' },
  { net: 13, part: 'bjtL', points: '347,873 529,873 529,477 587,477' },
];

export const JOINTS: [number, number][] = [
  [820, 255], [826, 243], [820, 161], [849, 430], [861, 430], [1048, 372], [1060, 372], [1060, 313],
  [1188, 313], [1188, 372], [266, 348], [266, 488], [552, 488], [552, 757], [552, 827],
  ...Array.from({ length: 7 }, (_, i): [number, number] => [213 - i * 6, SEG_Y(i)]),
];

export const PARTS: Record<PartId, Record<Lang, [string, string]>> = {
  uno: {
    en: ['Arduino Uno (ATmega328P)', 'Runs the assembled firmware at 16 MHz. Timer0 interrupts every 2 ms to refresh the digits, Timer1 free-runs and is read as the random number, and the ADC reads the keys.'],
    pt: ['Arduino Uno (ATmega328P)', 'Executa o firmware montado a 16 MHz. O Timer0 interrompe a cada 2 ms para atualizar os dígitos, o Timer1 corre livre e é lido como número aleatório, e o ADC lê os botões.'],
  },
  lcd: {
    en: ['16×2 LCD (AIP31068)', 'Receives text over I2C on A4 (data) and A5 (clock). The firmware generates the protocol by toggling those pins itself, with no hardware I2C.'],
    pt: ['LCD 16×2 (AIP31068)', 'Recebe texto por I2C em A4 (dados) e A5 (clock). O firmware gera o protocolo alternando os próprios pinos, sem o I2C de hardware.'],
  },
  i2cR: {
    en: ['I2C pull-ups, 4.7 kΩ', 'Hold both bus lines high. The processor only ever pulls them low or lets go.'],
    pt: ['Pull-ups do I2C, 4,7 kΩ', 'Mantêm as duas linhas em nível alto. O processador apenas as puxa para baixo ou as solta.'],
  },
  matrix: {
    en: ['8×8 LED matrix (MAX7219)', 'A1 sends data, A2 clocks it in, and a rising edge on A3 latches each 16-bit command. The chip scans the LEDs by itself.'],
    pt: ['Matriz de LEDs 8×8 (MAX7219)', 'A1 envia os dados, A2 dá o clock e a subida de A3 grava cada comando de 16 bits. O chip faz a varredura dos LEDs sozinho.'],
  },
  keys: {
    en: ['Three keys on one analog pin', 'Each key connects A0 to ground through a different resistance (0, 10 kΩ, 22 kΩ), so each produces its own voltage: 0 V for A, 2.5 V for B, 3.4 V for Select, 5 V when idle.'],
    pt: ['Três botões em um pino analógico', 'Cada botão liga A0 ao terra por uma resistência diferente (0, 10 kΩ, 22 kΩ), gerando uma tensão própria: 0 V para A, 2,5 V para B, 3,4 V para Select e 5 V em repouso.'],
  },
  keyR: {
    en: ['Keypad pull-up, 10 kΩ', 'Forms a voltage divider with whichever key resistance is connected.'],
    pt: ['Pull-up do teclado, 10 kΩ', 'Forma um divisor de tensão com a resistência do botão pressionado.'],
  },
  rgb: {
    en: ['RGB LED, common cathode', 'Shows the active player or the colour of a roulette number (blue stands for black). On the welcome screen it fades using PWM made in software.'],
    pt: ['LED RGB, cátodo comum', 'Mostra o jogador ativo ou a cor do número da roleta (azul representa preto). Na tela inicial faz um fade com PWM por software.'],
  },
  rgbR: {
    en: ['LED resistors', '330 Ω for red, 220 Ω for green and blue. They limit the current from D2, D1 and D3.'],
    pt: ['Resistores do LED', '330 Ω no vermelho, 220 Ω no verde e no azul. Limitam a corrente de D2, D1 e D3.'],
  },
  buzzer: {
    en: ['Buzzer', 'Makes sound when D4 toggles. Each note is a square wave timed with delay loops.'],
    pt: ['Buzzer', 'Produz som quando D4 alterna. Cada nota é uma onda quadrada temporizada por laços de atraso.'],
  },
  buzzerR: {
    en: ['Buzzer resistor, 220 Ω', 'Limits the current drawn from D4.'],
    pt: ['Resistor do buzzer, 220 Ω', 'Limita a corrente drenada de D4.'],
  },
  segR: {
    en: ['Segment resistors, 7 × 220 Ω', 'D5 to D11 drive segments a to g. Both digits share these seven lines.'],
    pt: ['Resistores dos segmentos, 7 × 220 Ω', 'D5 a D11 acionam os segmentos a até g. Os dois dígitos compartilham essas sete linhas.'],
  },
  digitL: {
    en: ['Left digit (tens)', 'Lights only while its transistor conducts. The two digits take turns every 2 ms, too fast to see.'],
    pt: ['Dígito esquerdo (dezenas)', 'Só acende enquanto seu transistor conduz. Os dois dígitos se revezam a cada 2 ms, rápido demais para perceber.'],
  },
  digitR: {
    en: ['Right digit (units)', 'Shares the segment lines with the left digit and takes its turn through its own transistor.'],
    pt: ['Dígito direito (unidades)', 'Compartilha os segmentos com o esquerdo e tem sua vez através do próprio transistor.'],
  },
  bjtL: {
    en: ['Left digit switch (NPN)', 'When D13 is high, the transistor connects the left digit’s common cathode to ground.'],
    pt: ['Chave do dígito esquerdo (NPN)', 'Com D13 em nível alto, o transistor liga o cátodo comum do dígito esquerdo ao terra.'],
  },
  bjtR: {
    en: ['Right digit switch (NPN)', 'When D12 is high, the transistor connects the right digit’s common cathode to ground.'],
    pt: ['Chave do dígito direito (NPN)', 'Com D12 em nível alto, o transistor liga o cátodo comum do dígito direito ao terra.'],
  },
};
