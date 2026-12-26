// Keeping someone's work: undo, browser storage, files and links. Shared by FlowForge and Synth Studio.

export const store = {
  read(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } },
};

/** Undo and redo over whole states. Changes that share a tag, such as typing in one field, count as one step. */
export class Steps {
  constructor(state) { this.now = JSON.stringify(state); this.past = []; this.future = []; this.tag = null; }
  /** Notes the latest state. Returns whether anything changed. */
  add(state, tag = null) {
    const next = JSON.stringify(state), changed = next !== this.now;
    if (changed) {
      if (!tag || tag !== this.tag) this.past = [...this.past.slice(-99), this.now];
      this.future = [];
      this.now = next;
    }
    this.tag = tag;
    return changed;
  }
  #travel(from, to) { if (!from.length) return null; to.push(this.now); this.now = from.pop(); this.tag = null; return JSON.parse(this.now); }
  undo() { return this.#travel(this.past, this.future); }
  redo() { return this.#travel(this.future, this.past); }
}

export function saveFile(name, content) {
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([content])), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

let quiet;
/** Shows a passing message in the page's #toast. */
export function say(words) {
  const toast = document.getElementById('toast');
  toast.textContent = words;
  toast.classList.add('on');
  clearTimeout(quiet);
  quiet = setTimeout(() => toast.classList.remove('on'), 3200);
}
export async function copy(words, done) {
  try { await navigator.clipboard.writeText(words); say(done); } catch { say('This browser would not allow copying'); }
}

const LIMIT = 2e6; // characters a link may unpack to
const through = (stream, bytes) => new Blob([bytes]).stream().pipeThrough(stream);
async function pack(value) {
  const bytes = new Uint8Array(await new Response(through(new CompressionStream('deflate-raw'), JSON.stringify(value))).arrayBuffer());
  return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join('')).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
async function unpack(words) {
  const reader = through(new DecompressionStream('deflate-raw'), Uint8Array.from(atob(words.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt())).pipeThrough(new TextDecoderStream()).getReader();
  let text = '';
  for (let part; !(part = await reader.read()).done;) if ((text += part.value).length > LIMIT) throw new Error('too long');
  return JSON.parse(text);
}

/** An address that holds the work itself. The part after # is never sent to a server. */
export const linkTo = async value => `${location.origin}${location.pathname}#f=${await pack(value)}`;
/** Opens work from the address now and whenever it changes. `use` returns false for data it cannot use. */
export async function onLink(use) {
  const open = async () => {
    if (!location.hash.startsWith('#f=')) return;
    const words = location.hash.slice(3);
    history.replaceState(null, '', location.pathname + location.search);
    try { if (use(await unpack(words)) === false) throw new Error('unusable'); } catch { say('That link is damaged or incomplete'); }
  };
  addEventListener('hashchange', open);
  await open();
}
