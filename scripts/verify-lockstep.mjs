#!/usr/bin/env node
// Checks the NES core and its bundled cartridge. No browser or downloads needed.
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { assemble } from '../docs/lockstep/asm.mjs';
import { Nes } from '../docs/lockstep/nes.mjs';
import { fingerprint, pack, readRom, unpack } from '../docs/lockstep/rom.mjs';
import { buildCartridge } from '../docs/lockstep/wake.mjs';

/** Wrap a program in an iNES file. Every 8 KB bank ends with its own number. */
function cartridge(source, { board = 0, banks = 2, chr = 1 } = {}) {
  const { bytes } = assemble(source, 0xe000);
  const size = banks * 16384, rom = new Uint8Array(16 + size + chr * 8192);
  rom.set([0x4e, 0x45, 0x53, 0x1a, banks, chr, (board & 15) << 4, board & 0xf0]);
  for (let bank = 0; bank < banks * 2; bank++) rom[16 + bank * 8192 + 0x1f00] = bank;
  for (let bank = 0; bank < chr * 8; bank++) rom.fill(bank, 16 + size + bank * 1024, 16 + size + (bank + 1) * 1024);
  rom.set(bytes, 16 + size - 8192);
  rom.set([0x00, 0xe0, 0x00, 0xe0, 0x80, 0xff], 16 + size - 6);
  rom[16 + size - 8192 + 0x1f80] = 0xee; // the interrupt routine: INC $30, RTI
  rom.set([0xee, 0x30, 0x00, 0x40], 16 + size - 8192 + 0x1f80);
  return rom;
}
const boot = (source, options) => new Nes(cartridge(`${source}\nend: jmp end`, options));
const steps = (nes, count) => { let cycles = 0; while (count--) cycles += nes.cpu.step(); return cycles; };

// Arithmetic, against ordinary integers, for every pair of operands.
{
  const nes = boot('lda #0'), { cpu } = nes;
  for (let a = 0; a < 256; a++) for (let b = 0; b < 256; b++) for (const c of [0, 1]) {
    Object.assign(cpu, { a, c });
    cpu.add(b);
    const sum = a + b + c, signed = (a << 24 >> 24) + (b << 24 >> 24) + c;
    assert.deepEqual([cpu.a, cpu.c, cpu.v, cpu.z, cpu.n], [sum & 255, +(sum > 255), +(signed < -128 || signed > 127), +!(sum & 255), (sum >> 7) & 1]);
  }
}
// Timing: page crossings and branches cost what the hardware charges.
const timed = (setup, instruction, before) => { const nes = boot(`${setup}\n${instruction}`); steps(nes, before); return steps(nes, 1); };
assert.equal(timed('ldx #1', 'lda $02ff,x', 1), 5);
assert.equal(timed('ldx #1', 'lda $0200,x', 1), 4);
assert.equal(timed('ldx #1', 'sta $0200,x', 1), 5);
assert.equal(timed('lda #0', 'beq end', 1), 3);
assert.equal(timed('lda #1', 'beq end', 1), 2);
// Quirks games rely on: the indirect jump wraps, and zero-page pointers wrap.
{
  const nes = boot('lda #$34\nsta $02ff\nlda #$12\nsta $0200\njmp ($02ff)');
  steps(nes, 5);
  assert.equal(nes.cpu.pc, 0x1234);
  const wrap = boot('lda #$77\nsta $0310\nlda #$10\nsta $ff\nlda #3\nsta $00\nldy #0\nlda ($ff),y');
  steps(wrap, 8);
  assert.equal(wrap.cpu.a, 0x77);
}
// The stack: calls nest, and flags survive a round trip.
{
  const nes = boot('sec\nlda #$80\nphp\njsr sub\nplp\njmp end\nsub: clc\nlda #0\nrts');
  steps(nes, 8);
  assert.deepEqual([nes.cpu.c, nes.cpu.n, nes.cpu.z, nes.cpu.sp], [1, 1, 0, 0xfd]);
}
// Cartridge boards switch banks. Bank n answers n at offset $1F00.
const bankAt = (source, options, address) => { const nes = boot(source, options); steps(nes, 60); return nes.read(address); };
assert.equal(bankAt('lda #3\nsta $8000', { board: 2, banks: 8 }, 0x9f00), 6, 'UxROM switches');
assert.equal(bankAt('lda #3\nsta $8000', { board: 2, banks: 8 }, 0xff00), 15, 'UxROM keeps the last bank');
const serial = (address, value) => Array.from({ length: 5 }, (_, i) => `lda #${(value >> i) & 1}\nsta ${address}`).join('\n');
assert.equal(bankAt(serial('$e000', 5), { board: 1, banks: 8 }, 0x9f00), 10, 'MMC1 switches');
assert.equal(bankAt('lda #6\nsta $8000\nlda #9\nsta $8001', { board: 4, banks: 8 }, 0x9f00), 9, 'MMC3 switches');
{
  const nes = boot('lda #2\nsta $8000', { board: 3, chr: 4 });
  steps(nes, 4);
  assert.equal(nes.cart.readChr(0), 16, 'CNROM switches patterns');
  // MMC3 raises an interrupt after a chosen number of drawn lines.
  const lines = boot('lda #20\nsta $c000\nsta $c001\nsta $e001\nlda #$1e\nsta $2001\ncli', { board: 4 });
  for (let i = 0; i < 4; i++) lines.frame();
  assert.ok(lines.cpu.ram[0x30] > 0, 'MMC3 interrupts');
}
assert.throws(() => new Nes(cartridge('nop', { board: 5 })), /board 5/);
assert.throws(() => new Nes(new Uint8Array(40)), /not an NES ROM/);

// The bundled cartridge plays a whole match, and two machines never part.
const rom = buildCartridge();
assert.equal(fingerprint(rom), fingerprint(buildCartridge()));
const [one, two] = [new Nes(rom, 48000), new Nes(rom, 44100)];
let states = new Set(), frames = 0, loudest = 0, resumed;
for (; frames < 12000 && one.cpu.ram[8] !== 4; frames++) {
  const buttons = frames === 40 ? 8 : [16, 128, 32, 64][(frames >> 6) & 3];
  for (const sample of one.frame(buttons)) loudest = Math.max(loudest, Math.abs(sample));
  two.frame(buttons);
  if (frames === 300) { resumed = new Nes(rom); resumed.load(await unpack(await pack(one.save()))); } else if (frames > 300) resumed.frame(buttons);
  states.add(one.cpu.ram[8]);
  if (frames % 60 === 0) assert.equal(one.hash(), two.hash(), `machines agree at frame ${frames}`);
}
assert.deepEqual([...states].sort(), [0, 1, 2, 3, 4], 'the match reaches every screen');
assert.equal(resumed.hash(), one.hash(), 'a saved machine continues identically');
assert.deepEqual(resumed.pixels, one.pixels);
assert.ok(loudest > 0.02 && loudest < 1, `sound stays in range (${loudest.toFixed(2)})`);
assert.ok(Math.max(one.cpu.ram[31], one.cpu.ram[32]) === 3, 'someone wins three rounds');

// Zip files, stored and compressed.
for (const method of [0, 8]) {
  const name = Buffer.from('games/wake.nes'), data = method ? deflateRawSync(rom) : Buffer.from(rom);
  const local = Buffer.alloc(30), central = Buffer.alloc(46), end = Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(name.length, 26);
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(method, 10); central.writeUInt32LE(data.length, 20); central.writeUInt16LE(name.length, 28);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 10); end.writeUInt32LE(30 + name.length + data.length, 16);
  const read = await readRom(new File([local, name, data, central, name, end], 'games.zip'));
  assert.equal(read.name, 'wake.nes');
  assert.equal(fingerprint(read.bytes), fingerprint(rom));
}
console.log(`Lockstep verified: processor, five cartridge boards, ${frames} matching frames, saves and zip files.`);
