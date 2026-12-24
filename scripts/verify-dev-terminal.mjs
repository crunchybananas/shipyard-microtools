#!/usr/bin/env node
// Plays the Developer's Journey story to every ending. No browser needed.
import assert from 'node:assert/strict';
import { ENDINGS, ROOMS, choices, newDay, play } from '../docs/dev-terminal/story.mjs';

const run = (...commands) => {
  const state = newDay();
  const log = commands.flatMap(command => play(state, command));
  for (let i = 0; !state.ending && i < 20; i++) log.push(...play(state, 'wait'));
  return { state, log };
};
const paths = {
  autopilot: ['code with ai', 'ship it'],
  craft: ['code with ai', 'review code', 'fix bug', 'ship it'],
  champion: ['code with ai', 'review code', 'fix bug', 'ship it', 'wait', 'wait', 'wait', 'wait', 'go east', 'talk to manager', 'say yes'],
  mentor: ['code with ai', 'n', 'talk to alex', 'pair with alex', 'ship it'],
  walk: ['go south', 'quit', 'quit'],
  tuesday: [],
};
for (const [ending, commands] of Object.entries(paths)) assert.equal(run(...commands).state.ending, ending, ending);
assert.deepEqual(Object.keys(paths).sort(), Object.keys(ENDINGS).sort(), 'every ending is reachable');

// A reviewed AI change exposes the bug, and a known bug cannot ship.
const s = newDay();
play(s, 'code with ai');
play(s, 'review code');
play(s, 'ship it');
assert.equal(s.shipped, false);

// Random play through the offered choices never dead-ends or prints a refusal.
for (let seed = 0; seed < 400; seed++) {
  const day = newDay();
  let r = seed + 1;
  for (let i = 0; i < 600 && !day.ending; i++) {
    const options = choices(day);
    assert.ok(options.length, `choices in ${day.room}`);
    r = (r * 48271) % 2147483647;
    const pick = options[r % options.length];
    const lines = play(day, pick);
    assert.ok(lines.length && !/get nowhere|don’t see that|can’t go/.test(lines.join(' ')), `"${pick}" works in ${day.room}: ${lines[0]}`);
    assert.ok(ROOMS[day.room] && day.mood >= 0 && day.mood <= 100);
  }
  assert.ok(day.ending, 'the day always ends');
}
console.log(`Developer's Journey verified: ${Object.keys(paths).length} endings, 400 random days.`);
