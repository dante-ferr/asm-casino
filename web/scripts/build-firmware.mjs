// Assembles the untouched sources in ../src with avra and emits the hex plus a
// word-address -> source-line map for the code panel.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(web, '..', 'src');
const work = mkdtempSync(join(tmpdir(), 'asm-casino-'));

try {
  cpSync(src, work, { recursive: true });
  // BACKPACK=0 is the SimulIDE build (AIP31068 display), matching circuit/FrenchRoulette.sim1
  execFileSync('avra', ['-D', 'USE_PCF8574_BACKPACK=0', '-l', 'out.lst', '-m', 'out.map', 'main.asm'], { cwd: work, stdio: 'pipe' });

  const sources = {};
  const flat = []; // every source line, in include order
  const expand = (file) => {
    const lines = readFileSync(join(src, file), 'utf8').split(/\r?\n/);
    if (!file.endsWith('.inc') || file === 'config.inc') sources[file] = lines;
    lines.forEach((text, i) => {
      flat.push({ file, line: i, text: text.trim() });
      const inc = text.match(/^\s*\.include\s+"([^"]+)"/);
      if (inc) expand(existsSync(join(src, inc[1])) ? inc[1] : normalize(join(dirname(file), inc[1])));
    });
  };
  expand('main.asm');

  const map = {};
  let cursor = 0;
  for (const row of readFileSync(join(work, 'out.lst'), 'utf8').split(/\r?\n/)) {
    const code = row.match(/^C:([0-9a-fA-F]{6})\s+([0-9a-fA-F]{4})(?:\s+[0-9a-fA-F]{4})?\s{2,}(\S.*)$/);
    if (!code) continue;
    const text = code[3].trim();
    for (let i = cursor; i < flat.length; i++) {
      if (flat[i].text === text) {
        map[parseInt(code[1], 16)] = [flat[i].file, flat[i].line];
        cursor = i + 1;
        break;
      }
    }
  }

  const labels = [];
  for (const row of readFileSync(join(work, 'out.map'), 'utf8').split('\n')) {
    const m = row.match(/^(\S+)\s+L\s+([0-9a-fA-F]+)/);
    if (m) labels.push([parseInt(m[2], 16), m[1]]);
  }
  labels.sort((a, b) => a[0] - b[0]);

  mkdirSync(join(web, 'src/generated'), { recursive: true });
  const hex = readFileSync(join(work, 'main.hex'), 'utf8');
  writeFileSync(join(web, 'src/generated/firmware.json'), JSON.stringify({ hex, map, labels, sources }));
  console.log(`firmware: ${Object.keys(map).length} instructions mapped, ${Object.keys(sources).length} files`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
