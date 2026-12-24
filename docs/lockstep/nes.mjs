// A small NES: 6502, PPU, APU and the common cartridge boards.
//
// Every part keeps its state in plain numbers and typed arrays, so a whole
// machine can be copied, hashed or sent to a peer. Fields that start with an
// underscore belong to the host (audio output, wiring) and are left out.

// ------------------------------------------------------------------ opcodes

/** Mnemonics for all 256 opcodes, sixteen to a row. */
export const OPS = `
BRK ORA KIL SLO NOP ORA ASL SLO PHP ORA ASL ANC NOP ORA ASL SLO
BPL ORA KIL SLO NOP ORA ASL SLO CLC ORA NOP SLO NOP ORA ASL SLO
JSR AND KIL RLA BIT AND ROL RLA PLP AND ROL ANC BIT AND ROL RLA
BMI AND KIL RLA NOP AND ROL RLA SEC AND NOP RLA NOP AND ROL RLA
RTI EOR KIL SRE NOP EOR LSR SRE PHA EOR LSR ALR JMP EOR LSR SRE
BVC EOR KIL SRE NOP EOR LSR SRE CLI EOR NOP SRE NOP EOR LSR SRE
RTS ADC KIL RRA NOP ADC ROR RRA PLA ADC ROR ARR JMP ADC ROR RRA
BVS ADC KIL RRA NOP ADC ROR RRA SEI ADC NOP RRA NOP ADC ROR RRA
NOP STA NOP SAX STY STA STX SAX DEY NOP TXA KIL STY STA STX SAX
BCC STA KIL KIL STY STA STX SAX TYA STA TXS KIL KIL STA KIL KIL
LDY LDA LDX LAX LDY LDA LDX LAX TAY LDA TAX LAX LDY LDA LDX LAX
BCS LDA KIL LAX LDY LDA LDX LAX CLV LDA TSX KIL LDY LDA LDX LAX
CPY CMP NOP DCP CPY CMP DEC DCP INY CMP DEX AXS CPY CMP DEC DCP
BNE CMP KIL DCP NOP CMP DEC DCP CLD CMP NOP DCP NOP CMP DEC DCP
CPX SBC NOP ISC CPX SBC INC ISC INX SBC NOP SBC CPX SBC INC ISC
BEQ SBC KIL ISC NOP SBC INC ISC SED SBC NOP ISC NOP SBC INC ISC`.trim().split(/\s+/);

const EVEN = 'imp izx imm izx zp zp zp zp imp imm acc imm abs abs abs abs'.split(' ');
const ODD = 'rel izy imp izy zpx zpx zpx zpx imp aby imp aby abx abx abx abx'.split(' ');

/** Addressing mode of each opcode; the layout is regular apart from a few cells. */
export const MODES = OPS.map((op, code) => {
  const column = code & 15, row = code >> 4;
  if (code === 0x20) return 'abs';
  if (code === 0x6c) return 'ind';
  if (column === 0 && row >= 8 && !(row & 1)) return 'imm';
  if (column === 10 && row >= 8) return 'imp';
  const mode = (row & 1 ? ODD : EVEN)[column];
  // Instructions that load or store X index with Y instead.
  if (row === 9 || row === 11) if ((column & 3) >= 2 && (mode === 'zpx' || mode === 'abx')) return mode === 'zpx' ? 'zpy' : 'aby';
  return mode;
});

const ODD_CYCLES = '2528446624274477';
const CYCLES = [
  '7628335532224466', ODD_CYCLES, '6628335542224466', ODD_CYCLES, '6628335532223466', ODD_CYCLES, '6628335542225466', ODD_CYCLES,
  '2626333322224444', '2626444425255555', '2626333322224444', '2525444424244444', '2628335522224466', ODD_CYCLES, '2628335522224466', ODD_CYCLES,
].join('').split('').map(Number);
const WRITES = new Set('STA STX STY SAX ASL LSR ROL ROR INC DEC SLO RLA SRE RRA DCP ISC'.split(' '));
const CROSS = OPS.map(op => (WRITES.has(op) ? 0 : 1)); // reads pay a cycle for crossing a page

const OP = Object.fromEntries([...new Set(OPS)].map((name, i) => [name, i]));
const CODE = OPS.map(name => OP[name]);
const MODE_NAMES = ['imp', 'acc', 'imm', 'zp', 'zpx', 'zpy', 'rel', 'abs', 'abx', 'aby', 'ind', 'izx', 'izy'];
const MODE = MODES.map(name => MODE_NAMES.indexOf(name));

// ---------------------------------------------------------------------- CPU

class Cpu {
  constructor(bus) {
    this._bus = bus;
    this.ram = new Uint8Array(2048);
    this.a = this.x = this.y = this.pc = 0;
    this.sp = 0xfd;
    this.c = this.z = this.v = this.n = this.d = 0;
    this.i = 1;
    this.stall = 0;
    this.nmi = this.irq = 0;
  }

  reset() {
    this.pc = this.word(0xfffc);
    this.sp = 0xfd;
    this.i = 1;
    this.nmi = 0;
  }

  word(at) { return this._bus.read(at) | (this._bus.read((at + 1) & 0xffff) << 8); }
  push(value) { this.ram[0x100 | this.sp] = value; this.sp = (this.sp - 1) & 255; }
  pull() { this.sp = (this.sp + 1) & 255; return this.ram[0x100 | this.sp]; }
  get flags() { return this.c | (this.z << 1) | (this.i << 2) | (this.d << 3) | 0x20 | (this.v << 6) | (this.n << 7); }
  set flags(p) { this.c = p & 1; this.z = (p >> 1) & 1; this.i = (p >> 2) & 1; this.d = (p >> 3) & 1; this.v = (p >> 6) & 1; this.n = p >> 7; }
  nz(value) { this.z = value ? 0 : 1; this.n = value >> 7; return value; }

  interrupt(vector, breakFlag = 0) {
    this.push(this.pc >> 8);
    this.push(this.pc & 255);
    this.push(this.flags | breakFlag);
    this.i = 1;
    this.pc = this.word(vector);
    return 7;
  }

  add(value) {
    const sum = this.a + value + this.c;
    this.c = sum > 255 ? 1 : 0;
    this.v = ((this.a ^ sum) & (value ^ sum) & 0x80) >> 7;
    this.a = this.nz(sum & 255);
  }

  compare(register, value) {
    this.c = register >= value ? 1 : 0;
    this.nz((register - value) & 255);
  }

  /** Run one instruction and return the cycles it took. */
  step() {
    if (this.stall) { const spent = this.stall; this.stall = 0; return spent; }
    if (this.nmi) { this.nmi = 0; return this.interrupt(0xfffa); }
    if (this.irq && !this.i) return this.interrupt(0xfffe);

    const bus = this._bus;
    const code = bus.read(this.pc);
    const mode = MODE[code];
    let cycles = CYCLES[code];
    let at = (this.pc + 1) & 0xffff, size = 2, base;
    switch (mode) {
      case 0: case 1: size = 1; break;
      case 2: break;
      case 3: at = bus.read(at); break;
      case 4: at = (bus.read(at) + this.x) & 255; break;
      case 5: at = (bus.read(at) + this.y) & 255; break;
      case 6: base = bus.read(at); at = (this.pc + 2 + (base < 128 ? base : base - 256)) & 0xffff; break;
      case 7: at = this.word(at); size = 3; break;
      case 8: base = this.word(at); at = (base + this.x) & 0xffff; size = 3; if ((base ^ at) & 0xff00) cycles += CROSS[code]; break;
      case 9: base = this.word(at); at = (base + this.y) & 0xffff; size = 3; if ((base ^ at) & 0xff00) cycles += CROSS[code]; break;
      case 10: // JMP (addr) wraps inside the page, as the real chip does
        base = this.word(at); at = bus.read(base) | (bus.read((base & 0xff00) | ((base + 1) & 255)) << 8); size = 3; break;
      case 11: base = (bus.read(at) + this.x) & 255; at = bus.read(base) | (bus.read((base + 1) & 255) << 8); break;
      case 12: base = bus.read(at); base = bus.read(base) | (bus.read((base + 1) & 255) << 8); at = (base + this.y) & 0xffff; if ((base ^ at) & 0xff00) cycles += CROSS[code]; break;
    }
    const from = this.pc;
    this.pc = (from + size) & 0xffff;

    const branch = taken => {
      if (!taken) return;
      cycles += ((this.pc ^ at) & 0xff00) ? 2 : 1;
      this.pc = at;
    };
    const load = () => (mode === 1 ? this.a : bus.read(at));
    const store = value => { if (mode === 1) this.a = value; else bus.write(at, value); return value; };
    const asl = v => { this.c = v >> 7; return store((v << 1) & 255); };
    const lsr = v => { this.c = v & 1; return store(v >> 1); };
    const rol = v => { const out = ((v << 1) | this.c) & 255; this.c = v >> 7; return store(out); };
    const ror = v => { const out = (v >> 1) | (this.c << 7); this.c = v & 1; return store(out); };

    switch (CODE[code]) {
      case OP.LDA: this.a = this.nz(bus.read(at)); break;
      case OP.LDX: this.x = this.nz(bus.read(at)); break;
      case OP.LDY: this.y = this.nz(bus.read(at)); break;
      case OP.LAX: this.a = this.x = this.nz(bus.read(at)); break;
      case OP.STA: bus.write(at, this.a); break;
      case OP.STX: bus.write(at, this.x); break;
      case OP.STY: bus.write(at, this.y); break;
      case OP.SAX: bus.write(at, this.a & this.x); break;
      case OP.TAX: this.x = this.nz(this.a); break;
      case OP.TAY: this.y = this.nz(this.a); break;
      case OP.TXA: this.a = this.nz(this.x); break;
      case OP.TYA: this.a = this.nz(this.y); break;
      case OP.TSX: this.x = this.nz(this.sp); break;
      case OP.TXS: this.sp = this.x; break;
      case OP.INX: this.x = this.nz((this.x + 1) & 255); break;
      case OP.INY: this.y = this.nz((this.y + 1) & 255); break;
      case OP.DEX: this.x = this.nz((this.x - 1) & 255); break;
      case OP.DEY: this.y = this.nz((this.y - 1) & 255); break;
      case OP.INC: this.nz(store((bus.read(at) + 1) & 255)); break;
      case OP.DEC: this.nz(store((bus.read(at) - 1) & 255)); break;
      case OP.ADC: this.add(bus.read(at)); break;
      case OP.SBC: this.add(bus.read(at) ^ 255); break;
      case OP.AND: this.a = this.nz(this.a & bus.read(at)); break;
      case OP.ORA: this.a = this.nz(this.a | bus.read(at)); break;
      case OP.EOR: this.a = this.nz(this.a ^ bus.read(at)); break;
      case OP.CMP: this.compare(this.a, bus.read(at)); break;
      case OP.CPX: this.compare(this.x, bus.read(at)); break;
      case OP.CPY: this.compare(this.y, bus.read(at)); break;
      case OP.BIT: { const v = bus.read(at); this.z = v & this.a ? 0 : 1; this.v = (v >> 6) & 1; this.n = v >> 7; break; }
      case OP.ASL: this.nz(asl(load())); break;
      case OP.LSR: this.nz(lsr(load())); break;
      case OP.ROL: this.nz(rol(load())); break;
      case OP.ROR: this.nz(ror(load())); break;
      case OP.BPL: branch(!this.n); break;
      case OP.BMI: branch(this.n); break;
      case OP.BVC: branch(!this.v); break;
      case OP.BVS: branch(this.v); break;
      case OP.BCC: branch(!this.c); break;
      case OP.BCS: branch(this.c); break;
      case OP.BNE: branch(!this.z); break;
      case OP.BEQ: branch(this.z); break;
      case OP.JMP: this.pc = at; break;
      case OP.JSR: { const back = this.pc - 1; this.push((back >> 8) & 255); this.push(back & 255); this.pc = at; break; }
      case OP.RTS: this.pc = ((this.pull() | (this.pull() << 8)) + 1) & 0xffff; break;
      case OP.RTI: this.flags = this.pull(); this.pc = this.pull() | (this.pull() << 8); break;
      case OP.BRK: this.pc = (this.pc + 1) & 0xffff; this.interrupt(0xfffe, 0x10); break;
      case OP.PHA: this.push(this.a); break;
      case OP.PLA: this.a = this.nz(this.pull()); break;
      case OP.PHP: this.push(this.flags | 0x10); break;
      case OP.PLP: this.flags = this.pull(); break;
      case OP.CLC: this.c = 0; break;
      case OP.SEC: this.c = 1; break;
      case OP.CLI: this.i = 0; break;
      case OP.SEI: this.i = 1; break;
      case OP.CLV: this.v = 0; break;
      case OP.CLD: this.d = 0; break;
      case OP.SED: this.d = 1; break;
      // Undocumented instructions that commercial games do use.
      case OP.SLO: this.a = this.nz(this.a | asl(bus.read(at))); break;
      case OP.RLA: this.a = this.nz(this.a & rol(bus.read(at))); break;
      case OP.SRE: this.a = this.nz(this.a ^ lsr(bus.read(at))); break;
      case OP.RRA: this.add(ror(bus.read(at))); break;
      case OP.DCP: this.compare(this.a, store((bus.read(at) - 1) & 255)); break;
      case OP.ISC: this.add(store((bus.read(at) + 1) & 255) ^ 255); break;
      case OP.ANC: this.a = this.nz(this.a & bus.read(at)); this.c = this.n; break;
      case OP.ALR: { const v = this.a & bus.read(at); this.c = v & 1; this.a = this.nz(v >> 1); break; }
      case OP.ARR: { const v = this.a & bus.read(at); this.a = this.nz((v >> 1) | (this.c << 7)); this.c = (this.a >> 6) & 1; this.v = this.c ^ ((this.a >> 5) & 1); break; }
      case OP.AXS: { const v = (this.a & this.x) - bus.read(at); this.c = v >= 0 ? 1 : 0; this.x = this.nz(v & 255); break; }
      case OP.KIL: this.pc = from; break; // a jammed CPU stays put
    }
    return cycles;
  }
}

// ---------------------------------------------------------------------- PPU

const PALETTE = Uint32Array.from(`
666666 002a88 1412a7 3b00a4 5c007e 6e0040 6c0600 561d00 333500 0b4800 005200 004f08 00404d 000000 000000 000000
adadad 155fd9 4240ff 7527fe a01acc b71e7b b53120 994e00 6b6d00 388700 0c9300 008f32 007c8d 000000 000000 000000
fffeff 64b0ff 9290ff c676ff f36aff fe6ecc fe8170 ea9e22 bcbe00 88d800 5ce430 45e082 48cdde 4f4f4f 000000 000000
fffeff c0dfff d3d2ff e8c8ff fbc2ff fec4ea feccc5 f7d8a5 e4e594 cfef96 bdf4ab b3f3cc b5ebf2 b8b8b8 000000 000000`
  .trim().split(/\s+/), hex => { const v = parseInt(hex, 16); return 0xff000000 | ((v & 255) << 16) | (v & 0xff00) | (v >> 16); });

class Ppu {
  constructor(cart, cpu) {
    this._cart = cart;
    this._cpu = cpu;
    this._pixels = new Uint32Array(256 * 240);
    this._opaque = new Uint8Array(256);
    this.names = new Uint8Array(4096);
    this.oam = new Uint8Array(256);
    this.colors = new Uint8Array(32);
    this.ctrl = this.mask = this.status = this.oamAt = 0;
    this.v = this.t = this.fine = this.latch = this.buffer = 0;
    this.dot = 0;
    this.line = 261;
    this.odd = this.frame = 0;
    this.hitDot = -1;
  }

  nameAt(at) {
    const table = (at >> 10) & 3;
    const bank = [table >> 1, table & 1, 0, 1, table][this._cart.mirror];
    return (bank << 10) | (at & 1023);
  }

  read(at) {
    at &= 0x3fff;
    if (at < 0x2000) return this._cart.readChr(at);
    if (at < 0x3f00) return this.names[this.nameAt(at)];
    return this.colors[at & (at & 3 ? 31 : 15)];
  }

  write(at, value) {
    at &= 0x3fff;
    if (at < 0x2000) this._cart.writeChr(at, value);
    else if (at < 0x3f00) this.names[this.nameAt(at)] = value;
    else this.colors[at & (at & 3 ? 31 : 15)] = value & 63;
  }

  readRegister(register) {
    if (register === 2) {
      const value = this.status;
      this.status &= 0x7f;
      this.latch = 0;
      return value;
    }
    if (register === 4) return this.oam[this.oamAt];
    if (register !== 7) return 0;
    let value = this.buffer;
    this.buffer = this.read(this.v >= 0x3f00 ? this.v - 0x1000 : this.v);
    if ((this.v & 0x3fff) >= 0x3f00) value = this.read(this.v);
    this.v = (this.v + (this.ctrl & 4 ? 32 : 1)) & 0x7fff;
    return value;
  }

  writeRegister(register, value) {
    switch (register) {
      case 0:
        if (!(this.ctrl & 0x80) && value & 0x80 && this.status & 0x80) this._cpu.nmi = 1;
        this.ctrl = value;
        this.t = (this.t & 0x73ff) | ((value & 3) << 10);
        break;
      case 1: this.mask = value; break;
      case 3: this.oamAt = value; break;
      case 4: this.oam[this.oamAt] = value; this.oamAt = (this.oamAt + 1) & 255; break;
      case 5:
        if (!this.latch) { this.t = (this.t & 0x7fe0) | (value >> 3); this.fine = value & 7; }
        else this.t = (this.t & 0x0c1f) | ((value & 7) << 12) | ((value & 0xf8) << 2);
        this.latch ^= 1;
        break;
      case 6:
        if (!this.latch) this.t = (this.t & 0xff) | ((value & 0x3f) << 8);
        else { this.t = (this.t & 0x7f00) | value; this.v = this.t; }
        this.latch ^= 1;
        break;
      case 7: this.write(this.v, value); this.v = (this.v + (this.ctrl & 4 ? 32 : 1)) & 0x7fff; break;
    }
  }

  /** Advance to a later dot, stopping only at the dots where something happens. */
  run(dots) {
    while (dots > 0) {
      const { line, dot } = this;
      const drawing = this.mask & 0x18;
      let next = 341;
      if (line < 240) next = dot < 1 ? 1 : dot < 257 ? 257 : dot < 260 ? 260 : 341;
      else if (line === 241) next = dot < 1 ? 1 : 341;
      else if (line === 261) next = dot < 1 ? 1 : dot < 257 ? 257 : dot < 260 ? 260 : dot < 304 ? 304 : 341;
      if (this.hitDot > dot && this.hitDot < next) next = this.hitDot;
      const step = Math.min(dots, next - dot);
      dots -= step;
      this.dot += step;
      if (this.dot < next) return;

      if (next === this.hitDot) { this.status |= 0x40; this.hitDot = -1; }
      if (next === 341) {
        this.dot = 0;
        this.line = line === 261 ? 0 : line + 1;
        if (line === 261) { this.odd ^= 1; if (this.odd && drawing) this.dot = 1, this.renderLine(0); }
        continue;
      }
      if (next === 1) {
        if (line < 240) this.renderLine(line);
        else if (line === 241) { this.status |= 0x80; this.frame++; if (this.ctrl & 0x80) this._cpu.nmi = 1; }
        else this.status &= 0x1f;
      } else if (drawing && next === 257) {
        if (line < 240) this.nextRow();
        this.v = (this.v & 0x7be0) | (this.t & 0x041f);
      } else if (drawing && next === 260) this._cart.scanline?.(this._cpu);
      else if (drawing && next === 304) this.v = (this.v & 0x041f) | (this.t & 0x7be0);
    }
  }

  nextRow() {
    if ((this.v & 0x7000) !== 0x7000) { this.v += 0x1000; return; }
    this.v &= 0x0fff;
    const row = (this.v >> 5) & 31;
    if (row === 29) this.v = (this.v & 0x7c1f) ^ 0x0800;
    else this.v = (this.v & 0x7c1f) | (((row + 1) & 31) << 5);
  }

  renderLine(line) {
    const start = line * 256, pixels = this._pixels, opaque = this._opaque, cart = this._cart;
    const tint = this.mask & 1 ? 0x30 : 0x3f;
    pixels.fill(PALETTE[this.colors[0] & tint], start, start + 256);
    opaque.fill(0);
    if (this.mask & 8) {
      const table = (this.ctrl & 0x10) << 8, row = (this.v >> 12) & 7;
      let v = this.v;
      for (let x = -this.fine; x < 256; x += 8) {
        const tile = table | (this.names[this.nameAt(0x2000 | (v & 0x0fff))] << 4) | row;
        const attribute = this.names[this.nameAt(0x23c0 | (v & 0x0c00) | ((v >> 4) & 0x38) | ((v >> 2) & 7))];
        const group = ((attribute >> (((v >> 4) & 4) | (v & 2))) & 3) << 2;
        const low = cart.readChr(tile), high = cart.readChr(tile | 8);
        for (let bit = 0; bit < 8; bit++) {
          const px = x + bit;
          const value = ((low >> (7 - bit)) & 1) | (((high >> (7 - bit)) & 1) << 1);
          if (!value || px < 0 || px > 255 || (px < 8 && !(this.mask & 2))) continue;
          opaque[px] = 1;
          pixels[start + px] = PALETTE[this.colors[group | value] & tint];
        }
        v = (v & 31) === 31 ? (v & ~31) ^ 0x0400 : v + 1;
      }
    }
    if (this.mask & 0x10 && line) this.renderSprites(line, start, tint);
  }

  renderSprites(line, start, tint) {
    const { oam, _pixels: pixels, _opaque: opaque, _cart: cart } = this;
    const tall = this.ctrl & 0x20 ? 16 : 8;
    const found = [];
    for (let i = 0; i < 256; i += 4) {
      const row = line - 1 - oam[i];
      if (row < 0 || row >= tall) continue;
      if (found.length === 8) { this.status |= 0x20; break; }
      found.push(i);
    }
    // Later sprites first, so that earlier ones end up on top.
    for (let k = found.length - 1; k >= 0; k--) {
      const i = found[k], attributes = oam[i + 2], x = oam[i + 3];
      let row = line - 1 - oam[i], tile = oam[i + 1];
      if (attributes & 0x80) row = tall - 1 - row;
      let at = tall === 16 ? ((tile & 1) << 12) | ((tile & 0xfe) << 4) : ((this.ctrl & 8) << 9) | (tile << 4);
      at += row > 7 ? row + 8 : row;
      const low = cart.readChr(at), high = cart.readChr(at + 8);
      for (let bit = 0; bit < 8; bit++) {
        const px = x + bit, shift = attributes & 0x40 ? bit : 7 - bit;
        const value = ((low >> shift) & 1) | (((high >> shift) & 1) << 1);
        if (!value || px > 255 || (px < 8 && !(this.mask & 4))) continue;
        if (i === 0 && opaque[px] === 1 && px < 255 && !(this.status & 0x40) && this.hitDot < 0) this.hitDot = px + 2;
        // A sprite behind the background still hides the sprites below it.
        if (!(attributes & 0x20) || !(opaque[px] & 1)) pixels[start + px] = PALETTE[this.colors[0x10 | ((attributes & 3) << 2) | value] & tint];
      }
    }
  }
}

// ---------------------------------------------------------------------- APU

const LENGTHS = [10, 254, 20, 2, 40, 4, 80, 6, 160, 8, 60, 10, 14, 12, 26, 14, 12, 16, 24, 18, 48, 20, 96, 22, 192, 24, 72, 26, 16, 28, 32, 30];
const DUTIES = [0b01000000, 0b01100000, 0b01111000, 0b10011111];
const NOISE = [4, 8, 16, 32, 64, 96, 128, 160, 202, 254, 380, 508, 762, 1016, 2034, 4068];
const DMC = [428, 380, 340, 320, 286, 254, 226, 214, 190, 160, 142, 128, 106, 84, 72, 54];

class Apu {
  constructor(bus, cpu, rate) {
    this._bus = bus;
    this._cpu = cpu;
    this._step = rate / 1789773;
    this._phase = this._sum = this._count = this._dc = 0;
    this._out = new Float32Array(4096);
    this._size = 0;
    this.reg = new Uint8Array(24);
    this.enabled = this.cycle = this.frameIrq = 0;
    // Index 0 and 1 are the pulses, 2 the triangle, 3 the noise.
    this.length = new Uint8Array(4);
    this.timer = new Int32Array(5);
    this.period = new Int32Array(4);
    this.place = new Uint8Array(4);
    this.volume = new Uint8Array(4);
    this.divider = new Int32Array(4);
    this.restart = new Uint8Array(4);
    this.sweep = new Int32Array(2);
    this.sweepReload = new Uint8Array(2);
    this.linear = 0;
    this.shift = 1;
    this.dmcAt = this.dmcLeft = this.dmcBits = this.dmcByte = this.dmcLevel = this.dmcIrq = 0;
  }

  readStatus() {
    let value = 0;
    for (let i = 0; i < 4; i++) if (this.length[i]) value |= 1 << i;
    if (this.dmcLeft) value |= 16;
    value |= (this.frameIrq << 6) | (this.dmcIrq << 7);
    this.frameIrq = 0;
    this.wire();
    return value;
  }

  wire() { this._cpu.irq = (this._cpu.irq & ~1) | (this.frameIrq | this.dmcIrq ? 1 : 0); }

  write(at, value) {
    const register = at - 0x4000;
    this.reg[register] = value;
    const i = register >> 2;
    if (register < 16) {
      const part = register & 3;
      if (part === 1 && i < 2) this.sweepReload[i] = 1;
      if (i === 3 && part === 2) this.period[3] = NOISE[value & 15];
      else if (part >= 2 && i < 3) this.period[i] = this.reg[i * 4 + 2] | ((this.reg[i * 4 + 3] & 7) << 8);
      if (part === 3) {
        if (this.enabled & (1 << i)) this.length[i] = LENGTHS[value >> 3];
        this.restart[i] = 1;
        if (i < 2) this.place[i] = 0;
      }
    } else if (register === 0x10) { if (!(value & 0x80)) { this.dmcIrq = 0; this.wire(); } }
    else if (register === 0x11) this.dmcLevel = value & 127;
    else if (register === 0x15) {
      this.enabled = value;
      for (let c = 0; c < 4; c++) if (!(value & (1 << c))) this.length[c] = 0;
      if (!(value & 16)) this.dmcLeft = 0;
      else if (!this.dmcLeft) this.startSample();
      this.dmcIrq = 0;
      this.wire();
    } else if (register === 0x17) {
      this.cycle = 0;
      if (value & 0x40) { this.frameIrq = 0; this.wire(); }
      if (value & 0x80) { this.quarter(); this.half(); }
    }
  }

  startSample() { this.dmcAt = 0xc000 | (this.reg[0x12] << 6); this.dmcLeft = (this.reg[0x13] << 4) | 1; }

  quarter() {
    for (const i of [0, 1, 3]) {
      const control = this.reg[i * 4];
      if (this.restart[i]) { this.restart[i] = 0; this.volume[i] = 15; this.divider[i] = control & 15; }
      else if (this.divider[i]-- <= 0) {
        this.divider[i] = control & 15;
        if (this.volume[i]) this.volume[i]--;
        else if (control & 0x20) this.volume[i] = 15;
      }
    }
    if (this.restart[2]) this.linear = this.reg[8] & 127;
    else if (this.linear) this.linear--;
    if (!(this.reg[8] & 0x80)) this.restart[2] = 0;
  }

  bend(i) {
    const amount = this.period[i] >> (this.reg[i * 4 + 1] & 7);
    return this.reg[i * 4 + 1] & 8 ? this.period[i] - amount - (i ? 0 : 1) : this.period[i] + amount;
  }

  half() {
    for (let i = 0; i < 4; i++) if (this.length[i] && !(this.reg[i * 4] & (i === 2 ? 0x80 : 0x20))) this.length[i]--;
    for (let i = 0; i < 2; i++) {
      const control = this.reg[i * 4 + 1], target = this.bend(i);
      if (!this.sweep[i] && control & 0x80 && control & 7 && this.period[i] >= 8 && target < 0x800) this.period[i] = Math.max(0, target);
      if (!this.sweep[i] || this.sweepReload[i]) { this.sweep[i] = (control >> 4) & 7; this.sweepReload[i] = 0; } else this.sweep[i]--;
    }
  }

  pulse(i) {
    const control = this.reg[i * 4];
    if (!this.length[i] || this.period[i] < 8 || this.bend(i) > 0x7ff || !((DUTIES[control >> 6] >> (7 - this.place[i])) & 1)) return 0;
    return control & 0x10 ? control & 15 : this.volume[i];
  }

  mix() {
    const triangle = this.place[2] < 16 ? 15 - this.place[2] : this.place[2] - 16;
    const control = this.reg[12];
    const noise = !this.length[3] || this.shift & 1 ? 0 : control & 0x10 ? control & 15 : this.volume[3];
    return 0.00752 * (this.pulse(0) + this.pulse(1)) + 0.00851 * triangle + 0.00494 * noise + 0.00335 * this.dmcLevel;
  }

  run(cycles) {
    const five = this.reg[0x17] & 0x80, { timer, period, place } = this;
    let level = this.mix();
    while (cycles-- > 0) {
      const at = ++this.cycle;
      if (at === 7457 || at === 22371) this.quarter();
      else if (at === 14913) { this.quarter(); this.half(); }
      else if (at === (five ? 37281 : 29829)) {
        this.quarter();
        this.half();
        this.cycle = 0;
        if (!five && !(this.reg[0x17] & 0x40)) { this.frameIrq = 1; this.wire(); }
      }
      let moved = 0;
      if (--timer[2] < 0) { timer[2] = period[2]; if (this.length[2] && this.linear && period[2] > 1) { place[2] = (place[2] + 1) & 31; moved = 1; } }
      if (at & 1) for (let i = 0; i < 2; i++) if (--timer[i] < 0) { timer[i] = period[i]; place[i] = (place[i] + 1) & 7; moved = 1; }
      if (--timer[3] < 0) {
        timer[3] = period[3];
        const bit = (this.shift ^ (this.shift >> (this.reg[14] & 0x80 ? 6 : 1))) & 1;
        this.shift = (this.shift >> 1) | (bit << 14);
        moved = 1;
      }
      if (--timer[4] < 0) { timer[4] = DMC[this.reg[0x10] & 15] - 1; this.clockSample(); moved = 1; }
      if (moved) level = this.mix();

      // Average every cycle inside a sample, which removes most of the aliasing.
      this._sum += level;
      this._count++;
      this._phase += this._step;
      if (this._phase < 1) continue;
      this._phase -= 1;
      const sample = this._sum / this._count;
      this._sum = this._count = 0;
      this._dc += (sample - this._dc) * 0.002;
      if (this._size < this._out.length) this._out[this._size++] = (sample - this._dc) * 1.6;
    }
  }

  clockSample() {
    if (!this.dmcBits) {
      if (!this.dmcLeft) return;
      this.dmcByte = this._bus.read(this.dmcAt);
      this._cpu.stall += 4;
      this.dmcAt = this.dmcAt === 0xffff ? 0x8000 : this.dmcAt + 1;
      this.dmcBits = 8;
      if (!--this.dmcLeft) {
        if (this.reg[0x10] & 0x40) this.startSample();
        else if (this.reg[0x10] & 0x80) { this.dmcIrq = 1; this.wire(); }
      }
    }
    if (this.dmcByte & 1) { if (this.dmcLevel < 126) this.dmcLevel += 2; } else if (this.dmcLevel > 1) this.dmcLevel -= 2;
    this.dmcByte >>= 1;
    this.dmcBits--;
  }
}

// --------------------------------------------------------------- cartridges

const HORIZONTAL = 0, VERTICAL = 1, LOW = 2, HIGH = 3, FOUR = 4;

/** Board 0: no banking. Other boards override the write and bank methods. */
class Cartridge {
  constructor(prg, chr, mirror) {
    this._prg = prg;
    this._rom = chr;
    this.vram = chr.length ? new Uint8Array(0) : new Uint8Array(8192);
    this.wram = new Uint8Array(8192);
    this.mirror = mirror;
    // Byte offsets of four 8 KB program and eight 1 KB pattern windows.
    this.code = new Int32Array(4);
    this.tiles = new Int32Array(8);
    this.program(0, 0, 4);
    this.program(4, Math.max(0, prg.length / 8192 - 4), 4);
    this.pattern(0, 0, 8);
  }

  program(slot, bank, count) { for (let i = 0; i < count && slot + i < 4; i++) this.code[slot + i] = ((bank + i) * 8192) % this._prg.length; }
  pattern(slot, bank, count) { const size = this._rom.length || 8192; for (let i = 0; i < count; i++) this.tiles[slot + i] = ((bank + i) * 1024) % size; }
  read(at) { return at < 0x8000 ? this.wram[at & 8191] : this._prg[this.code[(at >> 13) & 3] | (at & 8191)]; }
  write(at, value) { if (at < 0x8000) this.wram[at & 8191] = value; else this.board(at, value); }
  readChr(at) { return (this._rom.length ? this._rom : this.vram)[this.tiles[at >> 10] | (at & 1023)]; }
  writeChr(at, value) { if (this.vram.length) this.vram[this.tiles[at >> 10] | (at & 1023)] = value; }
  board() { /* fixed banks */ }
}

class Mmc1 extends Cartridge {
  constructor(...args) {
    super(...args);
    this.shift = 16;
    this.control = 12;
    this.a = this.b = this.p = 0;
    this.arrange();
  }

  board(at, value) {
    if (value & 0x80) { this.shift = 16; this.control |= 12; this.arrange(); return; }
    const full = this.shift & 1;
    this.shift = (this.shift >> 1) | ((value & 1) << 4);
    if (!full) return;
    this[['control', 'a', 'b', 'p'][(at >> 13) & 3]] = this.shift;
    this.shift = 16;
    this.arrange();
  }

  arrange() {
    this.mirror = [LOW, HIGH, VERTICAL, HORIZONTAL][this.control & 3];
    const last = this._prg.length / 8192 - 2, page = (this.p & 15) * 2;
    const mode = (this.control >> 2) & 3;
    if (mode < 2) this.program(0, page & ~2, 4);
    else { this.program(0, mode === 2 ? 0 : page, 2); this.program(2, mode === 2 ? page : last, 2); }
    if (this.control & 16) { this.pattern(0, this.a * 4, 4); this.pattern(4, this.b * 4, 4); } else this.pattern(0, (this.a & ~1) * 4, 8);
  }
}

class Uxrom extends Cartridge {
  constructor(...args) { super(...args); this.program(2, this._prg.length / 8192 - 2, 2); }
  board(at, value) { this.program(0, value * 2, 2); }
}

class Cnrom extends Cartridge { board(at, value) { this.pattern(0, value * 8, 8); } }

class Axrom extends Cartridge {
  board(at, value) { this.program(0, (value & 7) * 4, 4); this.mirror = value & 16 ? HIGH : LOW; }
}

class Mmc3 extends Cartridge {
  constructor(...args) {
    super(...args);
    this.select = this.latch = this.counter = this.reload = this.armed = 0;
    this.banks = Uint8Array.of(0, 2, 4, 5, 6, 7, 0, 1);
    this.arrange();
  }

  board(at, value) {
    const odd = at & 1;
    if (at < 0xa000) { if (odd) this.banks[this.select & 7] = value; else this.select = value; this.arrange(); }
    else if (at < 0xc000) { if (!odd && this.mirror !== FOUR) this.mirror = value & 1 ? HORIZONTAL : VERTICAL; }
    else if (at < 0xe000) { if (odd) this.reload = 1; else this.latch = value; }
    else { this.armed = odd; if (!odd) this._quiet = 1; }
  }

  arrange() {
    const { banks: b } = this, last = this._prg.length / 8192 - 1, swap = this.select & 0x40;
    this.program(0, swap ? last - 1 : b[6], 1);
    this.program(1, b[7], 1);
    this.program(2, swap ? b[6] : last - 1, 1);
    this.program(3, last, 1);
    const flip = this.select & 0x80 ? 4 : 0;
    this.pattern(flip, b[0] & 254, 2);
    this.pattern(flip + 2, b[1] & 254, 2);
    for (let i = 0; i < 4; i++) this.pattern((flip ^ 4) + i, b[2 + i], 1);
  }

  scanline(cpu) {
    if (!this.counter || this.reload) { this.counter = this.latch; this.reload = 0; } else this.counter--;
    if (!this.counter && this.armed) cpu.irq |= 2;
  }
}

const BOARDS = { 0: Cartridge, 1: Mmc1, 2: Uxrom, 3: Cnrom, 4: Mmc3, 7: Axrom };

function openCartridge(bytes) {
  if (bytes.length < 16 || bytes[0] !== 0x4e || bytes[1] !== 0x45 || bytes[2] !== 0x53 || bytes[3] !== 0x1a) throw new Error('That file is not an NES ROM');
  const board = (bytes[6] >> 4) | (bytes[7] & 0xf0);
  if (!BOARDS[board]) throw new Error(`This game uses cartridge board ${board}, which is not supported yet`);
  const start = 16 + (bytes[6] & 4 ? 512 : 0), prg = bytes[4] * 16384, chr = bytes[5] * 8192;
  if (!prg || bytes.length < start + prg + chr) throw new Error('This ROM file is cut short');
  const mirror = bytes[6] & 8 ? FOUR : bytes[6] & 1 ? VERTICAL : HORIZONTAL;
  return new BOARDS[board](bytes.slice(start, start + prg), bytes.slice(start + prg, start + prg + chr), mirror);
}

// ------------------------------------------------------------------ machine

export class Nes {
  constructor(rom, sampleRate = 48000) {
    this.cart = openCartridge(rom);
    this.cpu = new Cpu(this);
    this.ppu = new Ppu(this.cart, this.cpu);
    this.apu = new Apu(this, this.cpu, sampleRate);
    this.pads = { held: Uint8Array.of(0, 0), shift: Uint8Array.of(0, 0), strobe: 0 };
    this.cpu.reset();
  }

  /** The last picture, as 256 by 240 RGBA words. */
  get pixels() { return this.ppu._pixels; }

  read(at) {
    if (at < 0x2000) return this.cpu.ram[at & 2047];
    if (at < 0x4000) return this.ppu.readRegister(at & 7);
    if (at >= 0x6000) return this.cart.read(at);
    if (at === 0x4015) return this.apu.readStatus();
    if (at === 0x4016 || at === 0x4017) {
      const { pads } = this, i = at & 1;
      if (pads.strobe) return 0x40 | (pads.held[i] & 1);
      const bit = pads.shift[i] & 1;
      pads.shift[i] = (pads.shift[i] >> 1) | 0x80;
      return 0x40 | bit;
    }
    return 0;
  }

  write(at, value) {
    if (at < 0x2000) this.cpu.ram[at & 2047] = value;
    else if (at < 0x4000) this.ppu.writeRegister(at & 7, value);
    else if (at >= 0x6000) { this.cart.write(at, value); if (this.cart._quiet) { this.cart._quiet = 0; this.cpu.irq &= ~2; } }
    else if (at === 0x4014) {
      const { ppu } = this;
      for (let i = 0; i < 256; i++) ppu.oam[(ppu.oamAt + i) & 255] = this.read((value << 8) | i);
      this.cpu.stall += 513;
    } else if (at === 0x4016) {
      this.pads.strobe = value & 1;
      if (this.pads.strobe) this.pads.shift.set(this.pads.held);
    } else if (at < 0x4018) this.apu.write(at, value);
  }

  reset() { this.cpu.reset(); this.apu.write(0x4015, 0); }

  /** Run one video frame. Masks hold A, B, Select, Start, Up, Down, Left, Right from bit 0. */
  frame(one = 0, two = 0) {
    this.pads.held[0] = one;
    this.pads.held[1] = two;
    this.apu._size = 0;
    const target = this.ppu.frame + 1;
    while (this.ppu.frame < target) {
      const cycles = this.cpu.step();
      this.ppu.run(cycles * 3);
      this.apu.run(cycles);
    }
    return this.apu._out.subarray(0, this.apu._size);
  }

  get parts() { return [this.cpu, this.ppu, this.apu, this.cart, this.pads]; }

  /** Copy the machine into a plain structure that JSON can carry. */
  save() {
    return this.parts.map(part => Object.fromEntries(Object.entries(part)
      .filter(([key]) => key[0] !== '_')
      .map(([key, value]) => [key, typeof value === 'number' ? value : Array.from(value)])));
  }

  load(saved) {
    this.parts.forEach((part, i) => {
      for (const [key, value] of Object.entries(saved[i])) if (key in part && key[0] !== '_') { if (typeof value === 'number') part[key] = value; else part[key].set(value); }
    });
  }

  /** FNV-1a over work RAM and the registers: enough to notice two machines parting ways. */
  hash() {
    let h = 0x811c9dc5;
    const mix = byte => { h = Math.imul(h ^ byte, 0x01000193); };
    this.cpu.ram.forEach(mix);
    for (const value of [this.cpu.pc & 255, this.cpu.pc >> 8, this.cpu.a, this.cpu.x, this.cpu.y, this.cpu.sp, this.cpu.flags]) mix(value);
    return h >>> 0;
  }
}
