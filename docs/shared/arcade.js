// The small engine shared by the 2D arcade games: a hi-dpi stage, a loop with
// pause and sub-stepping, input, synthesized sound, particles and a DOM HUD.
// No dependencies, no asset files.

export const TAU = Math.PI * 2;
export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (lo = 1, hi) => (hi === undefined ? Math.random() * lo : lo + Math.random() * (hi - lo));
export const pick = list => list[Math.floor(Math.random() * list.length)];
export const near = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r;
export const ease = t => 1 - (1 - clamp(t)) ** 3;
/** Signed shortest turn from angle a to angle b. */
export const turn = (a, b) => ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
/** Drop dead items in place, so a frame allocates nothing. */
export const sweep = list => {
  let kept = 0;
  for (const item of list) if (!item.dead) list[kept++] = item;
  list.length = kept;
};

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const portrait = innerWidth < 700 && innerHeight > innerWidth;

const store = {
  get: key => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* storage is optional */ } },
};

/** Synthesized effects. Nothing is created until the first user gesture. */
function createSound() {
  let ctx, out, hiss;
  let muted = store.get('arcade:muted') === '1';
  const ready = () => ctx?.state === 'running' && !muted;
  const envelope = (gain, at, dur) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(out);
    return g;
  };
  return {
    get muted() { return muted; },
    toggle() { muted = !muted; store.set('arcade:muted', muted ? '1' : '0'); return muted; },
    unlock() {
      if (!ctx) {
        ctx = new AudioContext();
        out = ctx.createDynamicsCompressor();
        out.connect(ctx.destination);
        hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = hiss.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume();
    },
    tone(from, to, dur, gain = 0.15, type = 'sine', delay = 0) {
      if (!ready()) return;
      const at = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(from, at);
      osc.frequency.exponentialRampToValueAtTime(to, at + dur);
      osc.connect(envelope(gain, at, dur));
      osc.start(at);
      osc.stop(at + dur);
    },
    noise(freq, dur, gain = 0.15, q = 0.8, delay = 0) {
      if (!ready()) return;
      const at = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      src.buffer = hiss;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq, at);
      filter.frequency.exponentialRampToValueAtTime(freq * 0.4, at + dur);
      filter.Q.value = q;
      src.connect(filter).connect(envelope(gain, at, dur));
      src.start(at, Math.random() * 0.5, dur);
    },
  };
}

/** Particles, rings, floating words and screen shake. */
function createFx() {
  const bits = [];
  let shake = 0;
  return {
    clear() { bits.length = 0; shake = 0; },
    shake(amount) { if (!calm) shake = Math.max(shake, amount); },
    burst(x, y, color, count = 8, speed = 130, size = 4, life = 0.6) {
      for (let i = 0; i < count && bits.length < 500; i++) {
        const a = rand(TAU), v = speed * rand(0.25, 1);
        bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, size: size * rand(0.5, 1.2), life: life * rand(0.6, 1.2), age: 0 });
      }
    },
    ring(x, y, color, radius = 60, life = 0.5) { bits.push({ x, y, color, radius, life, age: 0 }); },
    text(x, y, text, color = '#fff', size = 18) { bits.push({ x, y, vx: 0, vy: -38, text, color, size, life: 1.1, age: 0 }); },
    update(dt) {
      shake = Math.max(0, shake - dt * 28);
      for (const b of bits) {
        b.age += dt;
        b.dead = b.age >= b.life;
        if (b.radius) continue;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (!b.text) { b.vx *= 1 - dt * 2.4; b.vy *= 1 - dt * 2.4; }
      }
      sweep(bits);
    },
    nudge(ctx) { if (shake) ctx.translate(rand(-shake, shake), rand(-shake, shake)); },
    draw(ctx) {
      for (const b of bits) {
        const t = b.age / b.life;
        ctx.globalAlpha = 1 - t;
        if (b.text) {
          ctx.fillStyle = b.color;
          ctx.font = `800 ${b.size}px "Avenir Next", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(b.text, b.x, b.y);
        } else if (b.radius) {
          ctx.strokeStyle = b.color;
          ctx.lineWidth = 5 * (1 - t);
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius * ease(t), 0, TAU);
          ctx.stroke();
        } else {
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.size * (1 - t * 0.7), 0, TAU);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    },
  };
}

/**
 * Wire a game to the page. `start` resets the world, `update(dt)` advances it and
 * `draw(ctx, time)` paints it. Behind the menu, `idle(dt)` keeps the scene moving.
 */
export function createArcade({ slug, start, update, draw, idle, onKey }) {
  const $ = id => document.getElementById(id);
  const canvas = $('stage');
  const ctx = canvas.getContext('2d', { alpha: false });
  const [width, height] = portrait ? [720, 900] : [960, 720];
  canvas.parentElement.style.setProperty('--ratio', width / height);

  const fit = () => {
    const scale = Math.min(devicePixelRatio || 1, 2) * (canvas.clientWidth / width || 1);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
  };
  new ResizeObserver(fit).observe(canvas);
  fit();

  const keys = {};
  const sound = createSound();
  const fx = createFx();
  const shown = {};
  let hush = 0;
  const game = {
    canvas, ctx, width, height, portrait, keys, sound, fx,
    state: 'menu',
    time: 0,
    best: Number(store.get(`${slug}:best`)) || 0,
    /** -1..1 on each axis from arrows or WASD. */
    axis: () => ({
      x: (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0),
      y: (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0),
    }),
    /** Update HUD fields; values that did not change never touch the DOM. */
    hud(values) {
      for (const [key, value] of Object.entries(values)) {
        if (shown[key] === value) continue;
        shown[key] = value;
        const el = document.querySelector(`[data-hud="${key}"]`);
        if (el?.matches('.bar')) {
          el.style.setProperty('--v', value / 100);
          el.setAttribute('aria-valuenow', Math.round(value));
        } else if (el) el.textContent = value;
      }
    },
    /** Show a line over the stage for a few seconds. */
    say(text) { $('callout').textContent = text; hush = game.time + 4; },
    end(title, summary, score) {
      const record = score > game.best;
      if (record) store.set(`${slug}:best`, game.best = score);
      $('overTitle').textContent = title;
      $('overText').textContent = summary;
      $('overScore').textContent = `${score.toLocaleString()} points${record ? ', a new best' : ` · best ${game.best.toLocaleString()}`}`;
      show('over');
    },
  };

  const show = state => {
    game.state = state;
    document.body.dataset.state = state;
    for (const panel of ['menu', 'paused', 'over']) $(panel).hidden = panel !== state;
    if (state === 'playing') canvas.focus({ preventScroll: true });
    else $(state).querySelector('button').focus({ preventScroll: true });
  };
  const release = () => { for (const code in keys) keys[code] = false; };
  const pause = () => {
    release();
    if (game.state === 'playing') show('paused');
  };
  const begin = () => {
    sound.unlock();
    release();
    fx.clear();
    game.time = 0;
    game.say('');
    start();
    show('playing');
  };
  const mute = () => {
    const off = sound.toggle();
    $('mute').textContent = off ? 'Sound off' : 'Sound on';
    $('mute').setAttribute('aria-pressed', String(!off));
  };

  for (const button of document.querySelectorAll('[data-start]')) button.onclick = begin;
  $('resume').onclick = () => { sound.unlock(); show('playing'); };
  $('pause').onclick = () => (game.state === 'paused' ? show('playing') : pause());
  $('mute').onclick = mute;
  $('mute').textContent = sound.muted ? 'Sound off' : 'Sound on';
  $('best').textContent = game.best ? `Best ${game.best.toLocaleString()}` : '';

  addEventListener('keydown', event => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    // A key still held from the fight must not press a menu button.
    if (event.code === 'Space' && event.repeat) event.preventDefault();
    if (event.code === 'KeyM' && !event.repeat) mute();
    if ((event.code === 'KeyP' || event.code === 'Escape') && !event.repeat) {
      if (game.state === 'paused') show('playing');
      else pause();
    }
    if (game.state !== 'playing') return;
    if (/^(Arrow|Space|Tab)/.test(event.code) && (event.code !== 'Tab' || onKey)) event.preventDefault();
    if (!event.repeat) onKey?.(event.code, event);
    keys[event.code] = true;
  });
  addEventListener('keyup', event => { keys[event.code] = false; });
  addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  for (const button of document.querySelectorAll('.pad [data-key]')) {
    const code = button.dataset.key;
    const set = down => event => {
      event.preventDefault();
      if (down && !keys[code] && game.state === 'playing') onKey?.(code, event);
      keys[code] = down;
      button.classList.toggle('is-down', down);
    };
    button.addEventListener('pointerdown', set(true));
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) button.addEventListener(type, set(false));
    button.addEventListener('contextmenu', event => event.preventDefault());
  }

  let last = performance.now();
  const frame = now => {
    // A slow frame is split into short steps, and a long stall is dropped.
    let left = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (game.state !== 'paused') game.time += left;
    if (game.state === 'menu') idle?.(left);
    if (hush && game.time > hush) { hush = 0; $('callout').textContent = ''; }
    while (left > 0 && game.state === 'playing') {
      const dt = Math.min(left, 1 / 60);
      update(dt);
      fx.update(dt);
      left -= dt;
    }
    ctx.save();
    fx.nudge(ctx);
    draw(ctx, game.time);
    ctx.restore();
    requestAnimationFrame(frame);
  };

  // Wait until the calling module has finished defining its own constants.
  queueMicrotask(() => {
    start();
    show('menu');
    requestAnimationFrame(frame);
  });
  if (new URLSearchParams(location.search).has('debug')) window.ARCADE = game;
  return game;
}
