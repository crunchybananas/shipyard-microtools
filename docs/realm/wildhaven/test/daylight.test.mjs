import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({ resolve: (specifier, context, next) => next(specifier === 'three' ? new URL('../../vendor/three/three.module.js', import.meta.url).href : specifier, context) });
const { lightAt } = await import('../js/daylight.js');

const brightness = ({ sun, sky, power, fill }) => sun.getHSL({}).l * power + sky.getHSL({}).l * fill;

test('lamps are out by day and lit at night', () => {
  assert.equal(lightAt(0.4).lamps, 0);
  assert.equal(lightAt(0.9).lamps, 1);
});

test('the light never jumps, including across midnight', () => {
  let before = lightAt(0.999).from.clone(), glow = lightAt(0.999).power;
  for (let i = 0; i < 1000; i++) {
    const now = lightAt(i / 1000);
    assert.ok(now.from.distanceTo(before) < 1.6, `sun jumped at ${i / 1000}`);
    assert.ok(Math.abs(now.power - glow) < 0.05, `brightness jumped at ${i / 1000}`);
    before = now.from.clone(); glow = now.power;
  }
});

test('the sun stays above the horizon and night stays bright enough to build in', () => {
  const noon = brightness(lightAt(0.4));
  for (let i = 0; i < 100; i++) {
    const now = lightAt(i / 100);
    assert.ok(now.from.y >= 13);
    assert.ok(brightness(now) > noon * 0.35, `too dark at ${i / 100}`);
  }
});
