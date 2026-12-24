// A two-pass 6502 assembler, just big enough to build the bundled cartridge.
//
//   name = 12         constant          label:            address
//   lda #<text        immediate         sta grid,x        indexed (zero page when it fits)
//   .byte 1, 2, "HI"  data              .word label       little-endian address
import { MODES, OPS } from './nes.mjs';

const CODES = { 'NOP imp': 0xea };
OPS.forEach((op, code) => { CODES[`${op} ${MODES[code]}`] ??= code; });

const FORMS = [
  [/^#(.+)$/, 'imm'], [/^\((.+),\s*x\)$/i, 'izx'], [/^\((.+)\),\s*y$/i, 'izy'], [/^\((.+)\)$/, 'ind'],
  [/^(.+),\s*x$/i, 'abx'], [/^(.+),\s*y$/i, 'aby'], [/^(.+)$/, 'abs'],
];
const SHORT = { abs: 'zp', abx: 'zpx', aby: 'zpy' };

/** Assemble `source` at `origin` and return its bytes and symbols. `chars` maps text to tiles. */
export function assemble(source, origin, chars = ch => ch.charCodeAt(0)) {
  const symbols = {};
  const lines = source.split('\n').map(line => line.replace(/;.*/, '').trim()).filter(Boolean);
  let bytes, final;

  const term = text => {
    if (/^\$/.test(text)) return parseInt(text.slice(1), 16);
    if (/^%/.test(text)) return parseInt(text.slice(1), 2);
    if (/^\d/.test(text)) return Number(text);
    if (text in symbols) return symbols[text];
    if (final) throw new Error(`Unknown name "${text}"`);
    return 0xffff; // assume a full address until the label is known
  };
  const value = text => {
    const [, part, sum] = text.trim().match(/^([<>]?)(.+)$/);
    const total = sum.split(/(?=[+-])/).reduce((n, t) => n + (t[0] === '-' ? -term(t.slice(1).trim()) : term(t.replace('+', '').trim())), 0);
    return part === '<' ? total & 255 : part === '>' ? (total >> 8) & 255 : total;
  };

  function line(text) {
    let match;
    if ((match = text.match(/^(\w+):\s*(.*)$/))) { symbols[match[1]] = origin + bytes.length; if (match[2]) line(match[2]); return; }
    if ((match = text.match(/^(\w+)\s*=\s*(.+)$/))) { symbols[match[1]] = value(match[2]); return; }
    if ((match = text.match(/^\.byte\s+(.+)$/))) { for (const item of match[1].match(/"[^"]*"|[^,]+/g)) bytes.push(...(item[0] === '"' ? [...item.slice(1, -1)].map(chars) : [value(item) & 255])); return; }
    if ((match = text.match(/^\.word\s+(.+)$/))) { for (const item of match[1].split(',')) { const v = value(item); bytes.push(v & 255, (v >> 8) & 255); } return; }

    const [, name, operand = ''] = text.match(/^(\w+)\s*(.*)$/);
    const op = name.toUpperCase();
    if (`${op} rel` in CODES) {
      const offset = value(operand) - (origin + bytes.length + 2);
      if (final && (offset < -128 || offset > 127)) throw new Error(`Branch too far: ${text}`);
      bytes.push(CODES[`${op} rel`], offset & 255);
      return;
    }
    let mode, v = 0;
    if (!operand || operand.toLowerCase() === 'a') mode = `${op} acc` in CODES ? 'acc' : 'imp';
    else {
      const [pattern, form] = FORMS.find(([p]) => p.test(operand));
      v = value(operand.match(pattern)[1]);
      mode = SHORT[form] && v < 256 && `${op} ${SHORT[form]}` in CODES ? SHORT[form] : form;
    }
    const code = CODES[`${op} ${mode}`];
    if (code === undefined) throw new Error(`Cannot assemble "${text}"`);
    bytes.push(code);
    if (['abs', 'abx', 'aby', 'ind'].includes(mode)) bytes.push(v & 255, v >> 8);
    else if (mode !== 'imp' && mode !== 'acc') bytes.push(v & 255);
  }

  for (final of [false, true]) { bytes = []; lines.forEach(line); }
  return { bytes, symbols };
}
