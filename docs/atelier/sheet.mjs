// A sheet: its size, its paper color and the items on it, bottom first. The screen and every export draw from `markup`.

export const FONTS = {
  display: ['Condensed', '"Arial Narrow", "Avenir Next Condensed", "Roboto Condensed", Arial, sans-serif'],
  sans: ['Sans', '"Avenir Next", Avenir, "Helvetica Neue", Helvetica, Arial, sans-serif'],
  serif: ['Serif', 'Georgia, "Times New Roman", serif'],
  mono: ['Mono', '"SFMono-Regular", Consolas, "Liberation Mono", monospace'],
};
export const SIZES = { Landscape: [900, 620], Poster: [620, 877], Square: [800, 800], Story: [540, 960] };
/** Each palette starts with its paper and its ink. */
export const PALETTES = {
  Studio: ['#f7f4ec', '#0b1730', '#ff625e', '#28d7e5', '#ffc247'],
  Harbor: ['#eef3f1', '#12343b', '#e07a3f', '#5fa8a0', '#f2c14e'],
  Orchard: ['#fbf3e4', '#2f2a1f', '#d1495b', '#66865a', '#edae49'],
  Signal: ['#ffffff', '#111111', '#e4002b', '#0057b8', '#ffd100'],
  Night: ['#14132b', '#f3eee3', '#ff5fa2', '#7c6cff', '#36e2b4'],
};
/** Outlines in a box from 0,0 to w,h. */
const OUTLINES = {
  rectangle: (w, h) => `M0 0H${w}V${h}H0Z`,
  ellipse: (w, h) => `M0 ${h / 2}A${w / 2} ${h / 2} 0 0 1 ${w} ${h / 2}A${w / 2} ${h / 2} 0 0 1 0 ${h / 2}Z`,
  triangle: (w, h) => `M${w / 2} 0L${w} ${h}H0Z`,
  dome: (w, h) => `M0 ${h}A${w / 2} ${h} 0 0 1 ${w} ${h}Z`,
  quarter: (w, h) => `M0 0A${w} ${h} 0 0 1 ${w} ${h}H0Z`,
  ring: (w, h) => `${OUTLINES.ellipse(w, h)}M${w * .28} ${h / 2}A${w * .22} ${h * .22} 0 0 0 ${w * .72} ${h / 2}A${w * .22} ${h * .22} 0 0 0 ${w * .28} ${h / 2}Z`,
  star: (w, h) => `M${Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? .4 : 1, a = Math.PI * (i / 5 - .5); return `${round(w / 2 * (1 + r * Math.cos(a)))} ${round(h / 2 * (1 + r * Math.sin(a)))}`; }).join('L')}Z`,
};
export const SHAPES = Object.keys(OUTLINES);
const LIMIT = 250, HEX = /^#[0-9a-f]{6}$/i, PICTURE = /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i;

export const round = n => Math.round(n * 100) / 100;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const number = (value, low, high, otherwise) => clamp(Number.isFinite(+value) && value !== null && value !== '' ? +value : otherwise, low, high);
const color = (value, otherwise) => HEX.test(value) ? value.toLowerCase() : otherwise;
const safe = text => String(text).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`).replace(/[\0-\x08\x0b\x0c\x0e-\x1f]/g, '');

let made = 0;
export const newId = () => `${Date.now().toString(36)}-${made++}`;
let ruler;
/** Fits a text item's box to its words. */
export function measure(item) {
  if (item.type !== 'text') return item;
  ruler ??= document.createElement('canvas').getContext('2d');
  ruler.font = `${item.weight} ${item.size}px ${FONTS[item.font][1]}`;
  const wide = line => ruler.measureText(line || ' ').width + Math.max(0, line.length - 1) * item.spacing;
  const lines = item.text.split('\n');
  return Object.assign(item, { w: Math.ceil(Math.max(...lines.map(wide)) + 4), h: Math.ceil(lines.length * item.size * item.leading) });
}

/** A safe item from anything: another file, a link, or an item from the first Atelier. Null when it is nothing we draw. */
export function readItem(from) {
  const type = from?.type === 'circle' ? 'ellipse' : from?.type;
  if (!SHAPES.includes(type) && type !== 'text' && !(type === 'picture' && PICTURE.test(from.src))) return null;
  const item = {
    id: newId(), type, x: number(from.x, -4000, 4000, 40), y: number(from.y, -4000, 4000, 40), w: number(from.w, 2, 4000, 160), h: number(from.h, 2, 4000, 160),
    turn: number(from.turn, -360, 360, 0), fill: color(from.fill, '#0b1730'), fade: number(from.fade, .05, 1, 1),
  };
  if (from.edge) Object.assign(item, { edge: color(from.edge, '#0b1730'), edgeWidth: number(from.edgeWidth, 1, 80, 6) });
  if (from.hidden) item.hidden = true;
  if (from.locked) item.locked = true;
  if (type === 'picture') item.src = from.src;
  if (type === 'text') Object.assign(item, {
    text: String(from.text || 'Text').slice(0, 600), size: number(from.size ?? from.fontSize, 6, 600, 48), font: FONTS[from.font ?? from.fontFamily] ? from.font ?? from.fontFamily : 'display',
    weight: number(from.weight ?? from.fontWeight, 100, 900, 600), align: ['start', 'middle', 'end'].includes(from.align) ? from.align : 'start', spacing: number(from.spacing, -20, 80, 0), leading: number(from.leading, .6, 3, 1.08),
  });
  return measure(item);
}
/** A safe sheet, from this version's files or the first version's. */
export function readSheet(from) {
  const items = from?.items ?? from?.elements;
  if (!Array.isArray(items)) return null;
  const size = from.size ?? [from.artboard?.width ?? 900, from.artboard?.height ?? 620];
  return { size: [number(size[0], 100, 4000, 900), number(size[1], 100, 4000, 620)], paper: color(from.paper ?? from.artboard?.background, '#f7f4ec'), items: items.slice(0, LIMIT).map(readItem).filter(Boolean) };
}

export function drawing(item) {
  const middle = `${round(item.w / 2)} ${round(item.h / 2)}`;
  const place = `transform="translate(${round(item.x)} ${round(item.y)})${item.turn ? ` rotate(${round(item.turn)} ${middle})` : ''}"${item.fade < 1 ? ` opacity="${item.fade}"` : ''}`;
  if (item.type === 'picture') return `<image ${place} width="${round(item.w)}" height="${round(item.h)}" preserveAspectRatio="xMidYMid slice" href="${item.src}"/>`;
  const paint = `fill="${item.fill}"${item.edge ? ` stroke="${item.edge}" stroke-width="${item.edgeWidth}"` : ''}`;
  if (item.type !== 'text') return `<path ${place} ${paint} d="${OUTLINES[item.type](round(item.w), round(item.h))}"/>`;
  const x = { start: 2, middle: item.w / 2, end: item.w - 2 }[item.align];
  const lines = item.text.split('\n').map((line, i) => `<tspan x="${round(x)}" y="${round(item.size * (.5 + item.leading * (i + .5) - .14))}">${safe(line) || ' '}</tspan>`);
  return `<text ${place} ${paint}${item.edge ? ' paint-order="stroke"' : ''} font-family="${safe(FONTS[item.font][1])}" font-size="${round(item.size)}" font-weight="${item.weight}" letter-spacing="${item.spacing}" text-anchor="${item.align}" xml:space="preserve">${lines.join('')}</text>`;
}
export const markup = ({ size: [w, h], paper, items }) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><title>Made in Atelier</title><rect width="${w}" height="${h}" fill="${paper}"/>${items.filter(item => !item.hidden).map(drawing).join('')}</svg>`;

/** The box around items, turned ones included. */
export function bounds(items) {
  const corners = items.flatMap(item => corner(item).map(([x, y]) => ({ x, y })));
  const x = Math.min(...corners.map(p => p.x)), y = Math.min(...corners.map(p => p.y));
  return { x, y, w: Math.max(...corners.map(p => p.x)) - x, h: Math.max(...corners.map(p => p.y)) - y };
}
export const spin = (x, y, degrees) => { const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
/** Corners on the sheet: top left, top right, bottom right, bottom left. */
export const corner = ({ x, y, w, h, turn }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const [dx, dy] = spin(a * w / 2, b * h / 2, turn); return [x + w / 2 + dx, y + h / 2 + dy]; });

/** Swaps every color for the one in the same place of another palette, matching by closeness. */
export function recolor(sheet, name) {
  const to = PALETTES[name], rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const far = (a, b) => rgb(a).reduce((sum, v, i) => sum + (v - rgb(b)[i]) ** 2, 0);
  const used = [...new Set([sheet.paper, ...sheet.items.flatMap(item => [item.fill, item.edge]).filter(Boolean)])];
  const home = Object.values(PALETTES).map(from => [from, used.reduce((sum, c) => sum + Math.min(...from.map(p => far(c, p))), 0)]).sort((a, b) => a[1] - b[1])[0][0];
  const swap = hex => hex && to[home.map((p, i) => [far(hex, p), i]).sort((a, b) => a[0] - b[0])[0][1]];
  sheet.paper = swap(sheet.paper);
  for (const item of sheet.items) { item.fill = swap(item.fill); if (item.edge) item.edge = swap(item.edge); }
}

const WORDS = [['MAKE', 'ROOM'], ['SLOW', 'TIDE'], ['OPEN', 'LATE'], ['NORTH', 'LIGHT'], ['SMALL', 'HOURS'], ['LOUD', 'COLOR'], ['HALF', 'MOON'], ['SALT', 'WIND'], ['FIRST', 'BOAT']];
/** A poster on a grid of simple shapes, in the given size and palette. */
export function compose(size, palette, random = Math.random) {
  const [w, h] = size, [paper, ink, ...colors] = PALETTES[palette], pick = list => list[Math.floor(random() * list.length)];
  const across = pick(w > h ? [4, 5, 6] : [3, 4]), cell = w / across, down = Math.max(2, Math.floor(h * pick([.5, .62, .7]) / cell)), top = random() < .5;
  const items = [], start = top ? 0 : h - down * cell;
  const add = item => items.push(readItem(item));
  let last;
  for (let row = 0; row < down; row++) for (let column = 0; column < across; column++) {
    const x = column * cell, y = start + row * cell;
    if (random() < .12) { last = null; continue; }
    const back = pick([ink, ...colors].filter(c => c !== last)), front = pick([paper, ink, ...colors].filter(c => c !== back));
    last = back;
    add({ type: 'rectangle', x, y, w: cell, h: cell, fill: back });
    if (random() < .84) {
      const type = pick(['ellipse', 'dome', 'quarter', 'quarter', 'triangle', 'ring', 'dome']), inset = type === 'ring' || type === 'ellipse' ? pick([0, cell * .12]) : 0;
      const tall = type === 'dome' ? cell / 2 : cell - inset * 2;
      add({ type, x: x + inset, y: y + (type === 'dome' ? cell / 4 : inset), w: cell - inset * 2, h: tall, fill: front, turn: type === 'ring' || type === 'ellipse' ? 0 : 90 * Math.floor(random() * 4) });
    }
  }
  const [one, two] = pick(WORDS), room = h - down * cell, line = top ? down * cell : 0;
  const title = readItem({ type: 'text', text: room > w * .34 ? `${one}\n${two}` : `${one} ${two}`, size: 100, weight: 800, leading: .92, fill: ink });
  title.size = Math.floor(100 * Math.min(w * .84 / title.w, room * .66 / title.h));
  measure(title);
  items.push(Object.assign(title, { x: w * .06, y: line + room * .1 }));
  add({ type: 'text', text: `No. ${10 + Math.floor(random() * 89)}`, font: 'mono', size: Math.max(13, w / 46), weight: 600, fill: ink, x: w * .065, y: line + room * .84 });
  return { size: [...size], paper, items };
}

export const starter = () => readSheet({
  size: SIZES.Landscape, paper: '#f7f4ec', items: [
    { type: 'rectangle', x: 64, y: 58, w: 350, h: 440, fill: '#0b1730' },
    { type: 'ring', x: 612, y: 54, w: 226, h: 226, fill: '#28d7e5' },
    { type: 'dome', x: 478, y: 214, w: 256, h: 128, fill: '#ffc247', turn: -90 },
    { type: 'rectangle', x: 398, y: 374, w: 426, h: 86, fill: '#ff625e' },
    { type: 'text', x: 98, y: 96, fill: '#f7f4ec', text: 'MAKE\nROOM', size: 104, weight: 800, leading: .95 },
    { type: 'text', x: 102, y: 330, fill: '#28d7e5', text: 'FOR THE UNEXPECTED', size: 21, font: 'mono' },
    { type: 'text', x: 432, y: 403, fill: '#0b1730', text: 'CUT  /  PLACE  /  PRINT', size: 26, weight: 800 },
    { type: 'text', x: 620, y: 523, fill: '#0b1730', text: 'ATELIER, SHEET 01', size: 16, font: 'mono' },
  ],
});
