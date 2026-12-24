// WAKE: an original two-boat duel for the NES, assembled in the browser.
//
// Both boats leave a wake behind them. Touch a wake or the harbor wall and you
// lose the round; three rounds win. Each boat can hop one square per round.
import { assemble } from './asm.mjs';

// Five-by-seven letters, one base-32 digit for each row.
const FONT = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhe', H: 'hhhvhhh', I: 'e44444e', J: '72222ic', K: 'hikokih', L: 'ggggggv', M: 'hrllhhh',
  N: 'hpplljh', O: 'ehhhhhe', P: 'uhhuggg', Q: 'ehhhlid', R: 'uhhukih', S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllra', X: 'hha4ahh', Y: 'hha4444', Z: 'v1248gv',
  0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'eh161he', 4: '26aiv22', 5: 'vgu11he', 6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c', '.': '0000066', '-': '000e000', '!': '4444404', "'": '4480000', '+': '044v440',
};
const GLYPHS = ` ${Object.keys(FONT).join('')}`;
const LETTERS = 32; // first letter tile
const letterTile = ch => LETTERS + Math.max(0, GLYPHS.indexOf(ch));

// Wakes are drawn from the middle of a square toward two of its edges.
const [UP, RIGHT, DOWN, LEFT] = [0, 1, 2, 3];
const wake = (...sides) => Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => {
  const inside = side => (side === UP ? y < 6 && x > 1 && x < 6 : side === DOWN ? y > 1 && x > 1 && x < 6 : side === LEFT ? x < 6 && y > 1 && y < 6 : x > 1 && y > 1 && y < 6);
  const foam = side => (side === UP || side === DOWN ? (x === 2 || x === 5) && (y + x) % 3 === 0 : (y === 2 || y === 5) && (x + y) % 3 === 0);
  return sides.some(inside) ? (sides.some(foam) ? 3 : 1) : 0;
}).join('')).join('');
const SHAPES = [[UP, DOWN], [LEFT, RIGHT], [UP, RIGHT], [RIGHT, DOWN], [DOWN, LEFT], [LEFT, UP]].map(sides => wake(...sides));
// SHAPE_AT[direction in * 4 + direction out] picks the piece that joins them.
const SHAPE_AT = [0, 3, 0, 4, 5, 1, 4, 1, 0, 2, 0, 5, 2, 1, 3, 1];

const PICTURES = {
  0: '0'.repeat(64),
  1: '0000000000000000000000000022000002002200000000000000000000000000',
  2: '3333333332222223321111233210012332100123321111233222222333333333', // harbor wall
  3: '0011110001111110113333111133331111333311113333110111111000111100', // score, player one
  4: '0022220002222220223333222233332222333322223333220222222000222200',
  5: '0033330003000030300000033000000330000003300000030300003000333300', // score, not won yet
  6: '0001100000133100001331000113311001133110013113100133331000111100', // boat, facing up
  7: '0000000001111000133331001313333113133331133331000111100000000000', // boat, facing right
  8: '3000000303000030003003000000000000000000003003000300003030000003', // crash
  10: '3333333331111113311111133111111331111113311111133111111333333333', // title blocks
  11: '3333333332222223322222233222222332222223322222233222222333333333',
  9: '0003000000303000030003003000003003000300003030000003000000000000', // hop ring
};
SHAPES.forEach((shape, i) => { PICTURES[16 + i] = shape; PICTURES[24 + i] = shape.replaceAll('1', '2'); });
[...GLYPHS].forEach((ch, i) => {
  PICTURES[LETTERS + i] = [...(FONT[ch] ?? '0000000')].map(row => `0${parseInt(row, 32).toString(2).padStart(5, '0').replaceAll('1', '3')}00`).join('') + '00000000';
});

const LOGO = ['A...A..AA..B..B.BBBB', 'A...A.A..A.B.B..B...', 'A.A.A.AAAA.BB...BBB.', 'AA.AA.A..A.B.B..B...', 'A...A.A..A.B..B.BBBB']
  .map((row, i) => { const at = 0x20e6 + i * 32; return `tlogo${i}: .byte ${at >> 8},${at & 255},${[...row].map(ch => ({ A: 10, B: 11 })[ch] ?? LETTERS)},0`; }).join('\n');

function patterns() {
  const chr = new Uint8Array(8192);
  for (const [tile, picture] of Object.entries(PICTURES)) {
    for (let i = 0; i < 64; i++) {
      const color = Number(picture[i]), row = i >> 3, bit = 7 - (i & 7);
      if (color & 1) chr[tile * 16 + row] |= 1 << bit;
      if (color & 2) chr[tile * 16 + row + 8] |= 1 << bit;
    }
  }
  chr.copyWithin(4096, 0, 4096);
  return chr;
}

const SOURCE = `
; ---- zero page
ticks = 0          ; frames since power on
drawn = 1          ; set by the frame interrupt
pad = 2            ; two bytes: buttons held
last = 4           ; two bytes: buttons held last frame
fresh = 6          ; two bytes: buttons just pressed
state = 8          ; 0 title, 1 ready, 2 racing, 3 round over, 4 match over
timer = 9
human = 10         ; nonzero once player two has touched a button
seed = 11
off = 12           ; pixels travelled inside the current square
accel = 13         ; grows during a round
carry = 14
ptr = 15           ; two bytes
cx = 17            ; two bytes each from here: column
cy = 19            ; row
dir = 21           ; 0 up, 1 right, 2 down, 3 left
want = 23          ; direction asked for
hop = 25           ; hops left
air = 27           ; hopping right now
lost = 29
score = 31
who = 33           ; the boat being worked on
tx = 34            ; target square
ty = 35
best = 36
bestdir = 37
trydir = 38
reach = 39
tmp = 40
goal = 41          ; four bytes: target pointers of both boats
noise = 45         ; frames of crash sound left
queue = 46         ; bytes waiting for the screen
oam = $200
buffer = $300      ; address high, low, tile
grid = $400

reset: sei
  cld
  ldx #$ff
  txs
  inx
  stx $2000
  stx $2001
wait1: bit $2002
  bpl wait1
  lda #0
  tax
clear: sta 0,x
  sta $100,x
  sta $200,x
  sta $300,x
  sta $400,x
  sta $500,x
  sta $600,x
  sta $700,x
  inx
  bne clear
wait2: bit $2002
  bpl wait2
  lda #$3f
  sta $2006
  lda #0
  sta $2006
  ldx #0
paint: lda palette,x
  sta $2007
  inx
  cpx #32
  bne paint
  lda #15
  sta $4015
  jsr title

; ---- one pass each frame
main: lda drawn
  beq main
  lda #0
  sta drawn
  jsr readpads
  jsr music
  lda state
  asl a
  tax
  lda states,x
  sta ptr
  lda states+1,x
  sta ptr+1
  jsr jump
  jsr sprites
  jmp main
jump: jmp (ptr)
states: .word ontitle, onready, onrace, onround, onmatch

nmi: pha
  txa
  pha
  tya
  pha
  lda #>oam
  sta $4014
  ldx #0
flush: cpx queue
  beq flushed
  lda buffer,x
  sta $2006
  lda buffer+1,x
  sta $2006
  lda buffer+2,x
  sta $2007
  inx
  inx
  inx
  bne flush
flushed: lda #0
  sta queue
  sta $2005
  sta $2005
  lda #$80
  sta $2000
  inc ticks
  lda #1
  sta drawn
  pla
  tay
  pla
  tax
  pla
irq: rti

readpads: lda #1
  sta $4016
  lda #0
  sta $4016
  ldx #1
eachpad: lda pad,x
  sta last,x
  ldy #8
eachbit: lda $4016,x
  lsr a
  ror pad,x
  dey
  bne eachbit
  lda last,x
  eor #$ff
  and pad,x
  sta fresh,x
  dex
  bpl eachpad
  lda pad+1
  beq alone
  sta human
alone: rts

; ---- screens
hide: lda #0
  sta $2000
  sta $2001
  sta queue
  rts
show: lda #0
  sta $2005
  sta $2005
showwait: bit $2002
  bpl showwait
  lda #$80
  sta $2000
  lda #$1e
  sta $2001
  rts

; Build an empty walled harbor in RAM, then copy it to the screen.
harbor: ldx #0
  lda #0
empty: sta grid,x
  sta grid+$100,x
  sta grid+$200,x
  sta grid+$300,x
  inx
  bne empty
  ldx #31
  lda #2
rim: sta grid+$60,x
  sta grid+$380,x
  dex
  bpl rim
  lda #<grid+$60
  sta ptr
  lda #>grid
  sta ptr+1
  ldx #26
sides: ldy #0
  lda #2
  sta (ptr),y
  ldy #31
  sta (ptr),y
  clc
  lda ptr
  adc #32
  sta ptr
  bcc sidesame
  inc ptr+1
sidesame: dex
  bne sides
  rts

; Copy the grid to the screen, with a ripple on the odd empty square.
copy: lda #$20
  sta $2006
  lda #0
  sta $2006
  sta ptr
  lda #>grid
  sta ptr+1
  ldx #4
  ldy #0
copyrow: lda (ptr),y
  bne copyput
  jsr random
  cmp #40
  bcs calm
  jsr random
  cmp #40
calm: lda #0
  adc #0
  eor #1
copyput: sta $2007
  iny
  bne copyrow
  inc ptr+1
  dex
  bne copyrow
  rts

; Print the message whose number is in X. The screen must be hidden.
print: lda texts,x
  sta ptr
  lda texts+1,x
  sta ptr+1
  ldy #0
  lda (ptr),y
  sta $2006
  iny
  lda (ptr),y
  sta $2006
  iny
glyph: lda (ptr),y
  beq printed
  sta $2007
  iny
  bne glyph
printed: rts
texts: .word tstart, thint1, thint2, tlogo0, tlogo1, tlogo2, tlogo3, tlogo4, thud, tready, twon1, twon2, tcpu, tone, ttwo

title: jsr hide
  lda #0
  sta state
  sta score
  sta score+1
  sta human
  sta accel
  lda #$5a
  sta seed
  jsr harbor
  jsr copy
  ldx #0
titles: jsr print
  inx
  inx
  cpx #16
  bne titles
  lda #8
  sta cx
  lda #23
  sta cx+1
  lda #14
  sta cy
  sta cy+1
  lda #1
  sta dir
  lda #3
  sta dir+1
  lda #0
  sta off
  sta air
  sta air+1
  sta lost
  sta lost+1
  jmp show

ontitle: lda fresh
  ora fresh+1
  and #8
  beq still
  lda ticks          ; the moment you press START seeds the computer
  ora #1
  sta seed
  jmp round
still: rts

round: jsr hide
  jsr harbor
  lda #7
  sta cx
  lda #24
  sta cx+1
  lda #15
  sta cy
  sta cy+1
  lda #1
  sta dir
  sta want
  sta hop
  sta hop+1
  sta state
  lda #3
  sta dir+1
  sta want+1
  lda #0
  sta off
  sta accel
  sta carry
  sta air
  sta air+1
  sta lost
  sta lost+1
  lda #75
  sta timer
  jsr copy
  ldx #16
  jsr print
  ldx #18
  jsr print
  ldx #26
  jsr print
  ldx #28
  lda human
  bne named
  ldx #24
named: jsr print
  jsr tally
  jmp show

; Score lights: three on each side of the top line.
tally: ldx #0
  lda #$20
  sta $2006
  lda #$45
  sta $2006
left3: lda #5
  cpx score
  bcs unlit1
  lda #3
unlit1: sta $2007
  inx
  cpx #3
  bne left3
  ldx #0
  lda #$20
  sta $2006
  lda #$58
  sta $2006
right3: lda #5
  cpx score+1
  bcs unlit2
  lda #4
unlit2: sta $2007
  inx
  cpx #3
  bne right3
  rts

onready: jsr steer
  dec timer
  bne readying
  ldx #9           ; wipe GET READY through the queue
wipe: stx tmp
  txa
  asl a
  adc tmp
  tay
  lda #$21
  sta buffer,y
  txa
  adc #$2b
  sta buffer+1,y
  lda #0
  sta buffer+2,y
  dex
  bpl wipe
  lda #30
  sta queue
  lda #2
  sta state
  ldx #0           ; both boats claim their first square
  jsr claimstart
  ldx #1
  jsr claimstart
readying: rts
claimstart: stx who
  lda cx,x
  sta tx
  lda cy,x
  sta ty
  jsr locate
  lda #9
  ldy #0
  sta (ptr),y
  rts

; ---- racing
steer: ldx #0
  jsr steerone
  lda human
  beq nohop
  ldx #1
steerone: lda pad,x
  ldy #0
  and #$10
  bne aim
  lda pad,x
  ldy #2
  and #$20
  bne aim
  lda pad,x
  ldy #3
  and #$40
  bne aim
  lda pad,x
  ldy #1
  and #$80
  beq steered
aim: tya             ; a boat cannot reverse
  eor dir,x
  cmp #2
  beq steered
  sty want,x
steered: lda fresh,x
  and #3
  beq nohop
  lda hop,x
  beq nohop
  sta air,x
nohop: rts

onrace: jsr steer
  lda carry
  clc
  adc accel
  sta carry
  lda off
  adc #1
  sta off
  lda ticks
  and #7
  bne noaccel
  lda accel
  cmp #250
  bcs noaccel
  inc accel
noaccel: lda off
  cmp #8
  bcs arrive
  rts

arrive: sbc #8
  sta off
  ldx #1
advance: stx who     ; finish the move, then choose the next square
  ldy dir,x
  lda cx,x
  clc
  adc dx,y
  sta cx,x
  lda cy,x
  clc
  adc dy,y
  sta cy,x
  lda air,x
  cmp #2
  bne grounded
  lda #0             ; landed: the hop covered two squares
  sta air,x
  lda cx,x
  clc
  adc dx,y
  sta cx,x
  lda cy,x
  clc
  adc dy,y
  sta cy,x
grounded: cpx #0
  beq player
  lda human
  bne player
  jsr pilot
player: jsr target
  dex
  bpl advance

  lda goal           ; both boats after the same square: nobody gets it
  cmp goal+2
  bne apart
  lda goal+1
  cmp goal+3
  bne apart
  lda #1
  sta lost
  sta lost+1
  bne settle
apart: ldx #1
check: txa
  asl a
  tay
  lda goal,y
  sta ptr
  lda goal+1,y
  sta ptr+1
  ldy #0
  lda (ptr),y
  beq open
  inc lost,x
open: lda #9
  sta (ptr),y
  dex
  bpl check
settle: ldx #1
paintwake: jsr trail
  dex
  bpl paintwake
  lda lost
  ora lost+1
  beq sail
  lda #3
  sta state
  lda #110
  sta timer
  lda #0
  sta off
  lda #30
  sta noise
sail: rts

; Set goal for boat X: the next square, or the one after it when hopping.
target: ldy dir,x
  sty tmp
  lda cx,x
  sta tx
  lda cy,x
  sta ty
  ldy want,x
  jsr step
  jsr locate
  lda air,x
  beq aimed
  ldy #0
  lda (ptr),y
  cmp #2             ; nothing hops the harbor wall
  beq aimed
  lda #2
  sta air,x
  lda #0
  sta hop,x
  ldy want,x
  jsr step
  jsr locate
aimed: txa
  asl a
  tay
  lda ptr
  sta goal,y
  lda ptr+1
  sta goal+1,y
  rts
step: lda tx
  clc
  adc dx,y
  sta tx
  lda ty
  clc
  adc dy,y
  sta ty
  rts

; ptr = the grid square at tx, ty.
locate: lda ty
  lsr a
  lsr a
  lsr a
  ora #>grid
  sta ptr+1
  lda ty
  asl a
  asl a
  asl a
  asl a
  asl a
  ora tx
  sta ptr
  rts

; Leave a wake in the square boat X is about to leave, and turn the boat.
trail: lda cx,x
  sta tx
  lda cy,x
  sta ty
  jsr locate
  lda dir,x
  asl a
  asl a
  ora want,x
  tay
  lda shapes,y
  cpx #0
  beq first
  ora #8
first: ora #16
  sta tmp
  ldy queue
  lda ptr+1
  clc
  adc #$1c
  sta buffer,y
  lda ptr
  sta buffer+1,y
  lda tmp
  sta buffer+2,y
  iny
  iny
  iny
  sty queue
  lda want,x
  sta dir,x
  rts

; The computer looks ahead, left and right and takes the longest clear run.
pilot: ldy dir,x
  jsr probe
  sta best
  sty bestdir
  jsr random
  and #15
  beq wander
  lda best
  cmp #5
  bcs pilotdone      ; plenty of room: keep going
wander: lda dir,x
  clc
  adc #1
  and #3
  tay
  jsr probe
  jsr better
  lda dir,x
  clc
  adc #3
  and #3
  tay
  jsr probe
  jsr better
  lda best
  bne pilotdone
  lda hop,x          ; boxed in: hop if there is one left
  beq pilotdone
  sta air,x
pilotdone: lda bestdir
  sta want,x
  rts
better: cmp best
  bcc worse
  beq worse
  sta best
  sty bestdir
worse: rts

; A = clear squares from boat X in direction Y, up to 14.
probe: sty trydir
  lda cx,x
  sta tx
  lda cy,x
  sta ty
  lda #0
  sta reach
looking: ldy trydir
  jsr step
  jsr locate
  ldy #0
  lda (ptr),y
  bne seen
  inc reach
  lda reach
  cmp #14
  bne looking
seen: ldy trydir
  lda reach
  rts

random: lda seed
  asl a
  bcc unmixed
  eor #$1d
unmixed: sta seed
  rts

; ---- after a round
onround: dec timer
  bne lingering
  lda lost
  cmp lost+1
  beq again
  ldx #0
  lda lost+1
  bne award
  inx
award: inc score,x
  lda score,x
  cmp #3
  bcs match
again: jmp round
match: stx who
  lda #4
  sta state
  jsr hide
  jsr harbor
  jsr copy
  ldx #16
  jsr print
  jsr tally
  ldx #0
  jsr print
  lda who
  asl a
  adc #20
  tax
  jsr print
  lda #40
  sta timer
  jmp show
lingering: rts

onmatch: lda timer
  beq matchkey
  dec timer
  rts
matchkey: lda fresh
  ora fresh+1
  and #8
  beq lingering
  jmp title

; ---- sprites
sprites: ldx #4
  lda #$f8
park: sta oam,x
  inx
  bne park
  sta oam
  lda state
  cmp #4
  bne afloats
  rts
afloats: ldx #1
boat: stx who
  ldy dir,x
  lda off            ; pixels along the way, doubled in the air
  sta tmp
  lda air,x
  cmp #2
  bne flat
  asl tmp
flat: txa
  asl a
  asl a
  asl a
  tay                ; Y = sprite slot
  lda cx,x
  asl a
  asl a
  asl a
  sta tx
  lda cy,x
  asl a
  asl a
  asl a
  sec
  sbc #1
  sta ty
  lda dir,x
  beq goup
  cmp #1
  beq goright
  cmp #2
  beq godown
  lda tx
  sec
  sbc tmp
  sta tx
  jmp moved
goup: lda ty
  sec
  sbc tmp
  sta ty
  jmp moved
goright: lda tx
  clc
  adc tmp
  sta tx
  jmp moved
godown: lda ty
  clc
  adc tmp
  sta ty
moved: lda ty
  sta oam,y
  lda tx
  sta oam+3,y
  lda lost,x
  beq afloat
  lda ticks          ; a wreck flickers
  and #4
  beq afloat
  lda #8
  sta oam+1,y
  lda #2
  sta oam+2,y
  jmp nextboat
afloat: lda dir,x
  and #1
  clc
  adc #6
  sta oam+1,y
  stx tmp
  lda dir,x
  tax
  lda flips,x
  ora tmp
  sta oam+2,y
  ldx who
nextboat: lda hop,x  ; a ring follows a boat that can still hop
  beq ringless
  lda state
  beq ringless
  lda ty
  sta oam+4,y
  lda tx
  sta oam+7,y
  lda #9
  sta oam+5,y
  lda #2
  sta oam+6,y
ringless: dex
  bmi nosprites
  jmp boat
nosprites: rts

; ---- sound: a slow bass, an engine that rises with speed, and a splash
music: lda ticks
  and #15
  bne held
  lda ticks
  lsr a
  lsr a
  lsr a
  lsr a
  and #15
  tax
  lda #$30
  sta $4008
  lda bass,x
  beq held
  sta $400a
  lda #8
  sta $400b
held: lda state
  cmp #2
  beq engine
  lda #$30
  sta $4000
  bne splash
engine: lda #$72
  sta $4000
  lda #0
  sta $4001
  lda accel
  lsr a
  eor #$ff
  sta $4002
  lda ticks
  and #7
  bne splash
  lda #1
  sta $4003
splash: lda noise
  beq quiet
  dec noise
  lsr a
  ora #$30
  sta $400c
  lda #12
  sta $400e
  lda #8
  sta $400f
  rts
quiet: lda #$30
  sta $400c
  rts

dx: .byte 0, 1, 0, $ff
dy: .byte $ff, 0, 1, 0
flips: .byte 0, 0, $80, $40
shapes: .byte ${SHAPE_AT}
bass: .byte 254, 0, 254, 0, 213, 0, 190, 0, 254, 0, 169, 0, 190, 0, 213, 0
palette: .byte $01,$2c,$27,$30, $01,$2c,$27,$30, $01,$2c,$27,$30, $01,$2c,$27,$30
  .byte $01,$2c,$27,$30, $01,$27,$2c,$30, $01,$10,$20,$30, $01,$2c,$27,$30

${LOGO}
tstart: .byte $22,$8a,"PRESS  START",0
thint1: .byte $22,$e6,"DON'T CROSS A WAKE.",0
thint2: .byte $23,$26,"A - HOP ONE SQUARE",0
thud: .byte $20,$4d,"FIRST TO 3",0
tready: .byte $21,$2b,"GET  READY",0
twon1: .byte $21,$ac,"BLUE WINS!",0
twon2: .byte $21,$ab,"AMBER WINS!",0
tcpu: .byte $20,$5c,"CPU",0
tone: .byte $20,$42,"P1",0
ttwo: .byte $20,$5c,"P2",0
`;

/** Build the cartridge as an iNES file: 16 KB of program and 8 KB of patterns. */
export function buildCartridge() {
  const { bytes, symbols } = assemble(SOURCE, 0xc000, letterTile);
  const rom = new Uint8Array(16 + 16384 + 8192);
  rom.set([0x4e, 0x45, 0x53, 0x1a, 1, 1]);
  rom.set(bytes, 16);
  ['nmi', 'reset', 'irq'].forEach((name, i) => rom.set([symbols[name] & 255, symbols[name] >> 8], 16 + 0x3ffa + i * 2));
  rom.set(patterns(), 16 + 16384);
  return rom;
}
