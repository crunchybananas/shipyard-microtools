// Terminal front end for the story: printing, history, completion, undo and saves.
import { ENDINGS, ROOMS, choices, clock, moodWord, newDay, play, ticketWord, vocabulary } from './story.mjs';

const $ = id => document.getElementById(id);
const [output, input, chips] = [$('output'), $('input'), $('chips')];
const VOICES = { '"': 'speech', '~': 'thought', '!': 'good', '?': 'hint', '#': 'place', '>': 'command' };
const MAP = [['', 'kitchen', ''], ['corner', 'desk', 'meeting'], ['', 'lobby', ''], ['', 'park', '']];

const store = {
  read(key, fallback) { try { return JSON.parse(localStorage.getItem(`dev-journey:${key}`)) ?? fallback; } catch { return fallback; } },
  write(key, value) { try { localStorage.setItem(`dev-journey:${key}`, JSON.stringify(value)); } catch { /* storage is optional */ } },
};

let state = store.read('day', null);
const seen = new Set(store.read('endings', []));
const past = [];     // state snapshots, for undo
const history = [];  // typed commands, for the arrow keys
let recall = 0;

function print(lines) {
  let first;
  for (const line of lines) {
    const voice = VOICES[line[0]];
    const p = document.createElement('p');
    if (voice) p.className = voice;
    p.textContent = voice === 'speech' || !voice ? line : line.slice(1).trim();
    output.append(p);
    first ??= p;
  }
  while (output.childElementCount > 240) output.firstChild.remove();
  // Long replies start at their first line rather than scrolling past it.
  output.scrollTop = first ? first.offsetTop - output.offsetTop - 12 : output.scrollHeight;
}

function refresh() {
  $('clock').textContent = clock(state.time);
  $('mood').textContent = moodWord(state.mood);
  $('ticket').textContent = ticketWord(state);
  $('found').textContent = `${seen.size}/${Object.keys(ENDINGS).length}`;
  for (const cell of $('map').children) cell.toggleAttribute('data-here', cell.dataset.room === state.room);
  chips.replaceChildren(...choices(state).map(text => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = text;
    button.onclick = () => submit(text);
    return button;
  }));
}

const intro = ['! THE DEVELOPER’S JOURNEY', 'One workday. One ticket. The whole industry having a feeling about it.', '? Type a command or use the buttons. Every action takes time, and the day ends at five.'];

function restart() {
  past.push(structuredClone(state ?? newDay()));
  state = newDay();
  output.replaceChildren();
  print([...intro, ...play(state, 'look')]);
}

function submit(text) {
  if (!text.trim()) return;
  history.push(text);
  recall = history.length;
  input.value = '';
  const word = text.trim().toLowerCase();
  const echo = `> ${text.trim()}`;
  if (word === 'restart') restart();
  else if (word === 'undo') {
    if (past.length) { state = past.pop(); print([echo, 'You take that back.', ...play(structuredClone(state), 'look')]); }
    else print([echo, 'There is nothing to take back.']);
  } else if (word === 'endings') {
    print([echo, ...Object.entries(ENDINGS).map(([id, [name]]) => (seen.has(id) ? `! ${name}` : '? Not found yet'))]);
  } else if (state.ending) print([echo, 'The day is over.', '? RESTART or UNDO.']);
  else {
    past.push(structuredClone(state));
    if (past.length > 50) past.shift();
    print([echo, ...play(state, text)]);
    if (state.ending) { seen.add(state.ending); store.write('endings', [...seen]); }
  }
  store.write('day', state);
  refresh();
}

$('prompt').addEventListener('submit', event => { event.preventDefault(); submit(input.value); });
input.addEventListener('keydown', event => {
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault();
    recall = Math.max(0, Math.min(history.length, recall + (event.key === 'ArrowUp' ? -1 : 1)));
    input.value = history[recall] ?? '';
  } else if (event.key === 'Tab' && input.value.trim()) {
    const match = vocabulary(state).find(word => word.startsWith(input.value.toLowerCase()));
    if (match) { event.preventDefault(); input.value = match; }
  }
});

$('map').append(...MAP.flat().map(room => {
  const cell = document.createElement('span');
  if (room) { cell.dataset.room = room; cell.textContent = ROOMS[room].name.replace(/^(Your|Office|Glass|The) | Room$/g, ''); }
  return cell;
}));

if (state && ROOMS[state.room]) print([...intro, '? Picking up where you left off. RESTART for a new day.', ...play(structuredClone(state), 'look')]);
else { state = newDay(); print([...intro, ...play(state, 'look')]); }
refresh();
if (matchMedia('(pointer: fine)').matches) input.focus();
