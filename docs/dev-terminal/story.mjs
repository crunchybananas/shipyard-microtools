// The Developer's Journey: one workday, told as plain data and pure functions.
//
// Text is an array of lines. The first character sets the voice:
//   "  speech    ~  thought    !  good news    ?  hint    #  place    everything else is narration

const DAY_START = 9 * 60, DAY_END = 17 * 60, MEETING = 14 * 60;

export const newDay = () => ({ room: 'desk', time: DAY_START, mood: 50, did: {}, code: null, bug: null, shipped: false, pinged: false, ending: null });
export const clock = time => `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`;
export const moodWord = mood => (mood >= 75 ? 'hopeful' : mood >= 55 ? 'steady' : mood >= 35 ? 'uneasy' : 'dread');
export const ticketWord = s => (s.shipped ? 'shipped' : !s.code ? 'open' : s.bug === 'known' ? 'bug found' : s.did.review ? 'reviewed' : 'tests pass');

export const ENDINGS = {
  mentor: ['The Mentor', 'You and Alex shipped it together, and they can explain every line of it.', 'Someone once did this for you. The tools change. That part doesn’t.'],
  champion: ['The Champion', 'You used the machine and then you checked it, and you said so in front of everyone.', 'Your manager wanted a cheerleader. They got a standard.'],
  craft: ['The Craftsperson', 'You know why every line is there, including the one that nearly wasn’t.', 'It wasn’t the fastest way. Today it was the right one.'],
  autopilot: ['Autopilot', 'At 4:40 a customer named Zoë Müller opens her export and finds a stranger called ZoÃ« MÃ¼ller.', 'The tests were green. Nobody had read the code, including you.', 'It is a small bug. You think about the ones that won’t be.'],
  walk: ['The Long Way Home', 'You leave the laptop on the desk and the badge on the laptop.', 'It isn’t a protest. You just remembered that it was allowed.', 'The birds still have not learned to code.'],
  tuesday: ['An Ordinary Tuesday', 'Five o’clock. The ticket rolls over to tomorrow, and so do the headlines.', 'Nothing was decided today. Most days are like that, and most careers are made of them.'],
};

export const ROOMS = {
  desk: {
    name: 'Your Desk', exits: { north: 'kitchen', east: 'meeting', south: 'lobby', west: 'corner' },
    look: s => [
      'Three monitors glow with your editor, the team chat and an endless stream of tech news. The office hums with keyboards.',
      s.shipped ? 'The export ticket is closed. The column looks briefly tidy.' : 'One ticket sits at the top of the board: "Customers can export their data." It is due today.',
      s.did.coffee ? 'Your mug is warm.' : 'Your mug is empty.',
    ],
  },
  kitchen: {
    name: 'Office Kitchen', exits: { south: 'desk' },
    look: s => [
      'It smells of burnt coffee and ambition. The machine gurgles. A whiteboard shows the sprint burndown, and you are behind.',
      s.did.pair ? 'Alex is drawing the export format on the whiteboard for somebody else.' : 'Alex, the junior developer, is staring at their phone with a worried expression.',
    ],
  },
  meeting: {
    name: 'Glass Meeting Room', exits: { west: 'desk' },
    look: s => [
      'Too many chairs, and a TV that never works on the first try.',
      s.did.meeting ? 'The last slide is still up: "Questions?"' : 'Your manager is setting up a deck titled "AI: Transforming Our Workflow." The meeting is at 14:00.',
    ],
  },
  lobby: {
    name: 'Office Lobby', exits: { north: 'desk', outside: 'park' },
    look: () => ['Exposed brick, a brave plant, and a TV cycling through headlines:', '"AI TO REPLACE 40% OF CODING JOBS"', '"JUNIOR DEVELOPER: AN EXTINCT SPECIES?"', 'The receptionist doesn’t look up.'],
  },
  corner: {
    name: 'Maya’s Corner', exits: { east: 'desk' },
    look: () => ['Maya’s desk is a small museum: a mechanical keyboard, a rubber duck, stickers from conferences nobody remembers.', 'She has been doing this for twenty-five years. She is reading something slowly, on paper.'],
  },
  park: {
    name: 'The Park', exits: { inside: 'lobby' },
    look: () => ['A square of grass between office buildings. A few developers eat lunch with laptops on their knees.', 'There is an empty bench under an oak. The trees do not care about AI.'],
  },
};

const WAYS = { n: 'north', s: 'south', e: 'east', w: 'west', in: 'inside', out: 'outside' };

/** Things to look at. `at` lists rooms; the first matching name wins. */
const THINGS = [
  { names: ['ticket', 'board'], at: ['desk'], look: s => ['TICKET 4471. "As a customer, I want to export my data." Priority: today.', s.code ? `Status: ${ticketWord(s)}.` : '? You could CODE WITH AI, which is quick, or CODE BY HAND, which is not.'] },
  { names: ['laptop', 'computer', 'editor', 'monitor'], at: ['desk'], look: () => ['The stickers are peeling. You have written thousands of hours of code on this machine.', '~ Will it all become obsolete? Will you?'] },
  { names: ['book'], at: ['desk'], look: () => ['Clean Code. Design Patterns. The Pragmatic Programmer. SICP, spine uncracked past chapter three.', '~ You spent years learning to think like this. Does that still matter?'] },
  { names: ['mug', 'coffee', 'machine', 'espresso'], at: ['desk', 'kitchen'], look: s => [s.did.coffee ? 'Still warm. The best thing you have made today, so far.' : 'A temperamental machine and an empty mug. They could help each other.'] },
  { names: ['whiteboard', 'burndown', 'chart'], at: ['kitchen'], look: () => ['Three points behind. Someone has drawn a sad face on the trend line.'] },
  { names: ['deck', 'slide', 'presentation', 'tv'], at: ['meeting'], look: () => ['Slide 1: "AI is not a threat, it’s an opportunity!"', 'Slide 2: "Productivity gains of 40 to 60%."', 'Slide 3: "New roles: Prompt Engineer, AI Code Reviewer."', '~ New roles. What happens to the old ones?'] },
  { names: ['news', 'headline', 'article', 'screen', 'tv'], at: ['lobby'], look: s => once(s, 'article', -10, ['You read one all the way through. "Within five years most code will be written by AI. Human programmers will be supervisors at best."', '~ Your chest tightens. The author, you notice, sells a course.'], ['You already read it. It hasn’t got any wiser.']) },
  { names: ['plant', 'receptionist'], at: ['lobby'], look: () => ['The plant is plastic. You water it anyway, some days.'] },
  { names: ['duck'], at: ['corner'], look: () => ['Battle-scarred from thousands of debugging sessions. "Take him," says Maya. "He’s good with code he didn’t write."', '? REVIEW CODE at your desk. The duck will come along.'] },
  { names: ['keyboard', 'sticker'], at: ['corner'], look: () => ['One sticker says PERL WILL OUTLIVE US ALL. So far, fair.'] },
  { names: ['bench', 'oak', 'tree', 'bird', 'sparrow'], at: ['park'], look: () => ['Sparrows work the crumbs. Someone has carved "2015 BOOTCAMP SURVIVORS" into the armrest.', '? You could sit and THINK here.'] },
  { names: ['alex'], at: ['kitchen'], look: () => ['Six months out of a bootcamp. First job. First everything.'] },
  { names: ['maya'], at: ['corner'], look: () => ['Calm, in the manner of someone who has seen this film and knows who dies.'] },
  { names: ['manager', 'boss'], at: ['meeting'], look: () => ['Aggressively optimistic, and a little tired around the eyes.'] },
];

const PEOPLE = { kitchen: 'alex', corner: 'maya', meeting: 'manager' };

function once(s, key, mood, first, again) {
  if (s.did[key]) return again;
  s.did[key] = true;
  feel(s, mood);
  return first;
}
const feel = (s, by) => { s.mood = Math.max(0, Math.min(100, s.mood + by)); };

const TALK = {
  alex: s => (s.did.pair ? ['"I keep thinking about Zoë," says Alex. "I would never have tested that. Now I’ll never not."']
    : once(s, 'alex', -5, [
      '"Did you see that article? About AI replacing juniors first?" Alex’s voice wavers.',
      '"I spent a year learning this. I have loans. And yesterday it wrote my function before I’d finished typing the name. It was amazing. Mostly it was terrifying."',
      '"Anyway. I was testing the import page, and it falls over on our customer Zoë Müller. Accents. Nobody’s picked it up."',
      '~ That sounds like something an export would do, too.',
      '? You could ask Alex to PAIR with you once there is code to look at.',
    ], ['"Let me know if I can help," says Alex, and plainly means it.', s.code && !s.shipped ? '? PAIR WITH ALEX.' : '? Alex would like to pair, once there is code.'])),
  maya: s => once(s, 'maya', 15, [
    '"Worried about the AI thing?" Maya puts the paper down.',
    '"When I started, they said the web would finish us, because anyone could make a page. Then it was outsourcing. Then no-code. I’ve been obsolete four times."',
    '"The job kept changing. Someone still had to understand the problem, and notice when the confident answer was wrong."',
    '"So use it. But read what it gives you as if a stranger wrote it, because one did."',
  ], ['"Read it as if a stranger wrote it," says Maya, back on her page. "And eat lunch."']),
  manager: s => {
    if (s.did.meeting) return ['"Great energy earlier," says your manager, to you or to the room.'];
    if (s.time < MEETING - 15) return ['"Two o’clock!" says your manager, fighting an HDMI cable. "Bring opinions. Good ones."'];
    s.did.asked = true;
    return [
      'The whole team is here. The TV works on the fourth try.',
      '"Leadership wants us to ship faster. AI is how. I need someone to show the team how it’s done." Your manager looks at you. "Are you in?"',
      '? SAY YES, ASK QUESTIONS, or SAY NO.',
    ];
  },
};

const spend = (s, minutes) => { s.time = Math.min(DAY_END, s.time + minutes); };

function write(s, how) {
  if (s.room !== 'desk') return ['Your laptop is on your desk.'];
  if (s.code) return [s.shipped ? 'It’s shipped. Let it be shipped.' : 'The code is written. What happens next is up to you.', ...(s.shipped ? [] : ['? RUN TESTS, REVIEW CODE, or SHIP IT.'])];
  s.code = how;
  if (how === 'ai') {
    s.bug = 'hidden';
    spend(s, 25);
    return ['You describe the feature in one careful comment. The code arrives before you’ve finished reading your own sentence.', 'Four files. Tidy names. A test for each one, all green.', '~ Relief, and something under the relief.', '? It took 25 minutes. You could SHIP IT, or REVIEW CODE first.'];
  }
  spend(s, 170);
  feel(s, 8);
  s.did.review = true;
  return ['You write it yourself. The CSV spec is stranger than you remembered.', 'An hour in, a test customer called Zoë comes out as ZoÃ«. You swear, read about encodings, and fix it.', 'It’s nearly lunchtime and you understand every line.', '~ Is this pride, or stubbornness wearing its coat?', '? SHIP IT when you’re ready.'];
}

function review(s) {
  if (!s.code) return ['There is nothing to review yet.'];
  if (s.room !== 'desk') return ['The code is at your desk.'];
  if (s.shipped) return ['A little late for that.'];
  if (s.did.review) return [s.bug === 'known' ? 'The bug is still there, looking back at you. FIX BUG.' : 'You’ve read it. It’s good.'];
  spend(s, 40);
  s.did.review = true;
  s.bug = 'known';
  return ['You read it line by line, out loud, to a rubber duck, as if a stranger wrote it.', 'Line 88 writes the file without saying how the text is encoded. The tests only ever export a customer named "Test User".', '! Anyone with an accent in their name would get gibberish. You found it first.', '? FIX BUG. Or fetch Alex: they’ve seen this one before.'];
}

function fix(s) {
  if (s.bug !== 'known') return [s.bug === 'hidden' ? 'Fix what? All the tests are green.' : 'Nothing you know of is broken.'];
  if (s.room !== 'desk') return ['The code is at your desk.'];
  spend(s, 20);
  s.bug = 'fixed';
  feel(s, 8);
  return ['One line of code, and one new test, for a customer named Zoë Müller.', '! It fails without the fix and passes with it. That’s how you know.', '? SHIP IT.'];
}

function pair(s) {
  if (!s.did.alex) return ['You haven’t really spoken to Alex yet today.'];
  if (!s.code) return ['There isn’t any code to look at yet.'];
  if (s.shipped || s.did.pair) return ['You’ve done that. It went well.'];
  spend(s, 60);
  Object.assign(s.did, { pair: true, review: true });
  s.room = 'desk';
  feel(s, 15);
  const caught = s.code === 'ai';
  s.bug = caught ? 'fixed' : s.bug;
  return ['You pull up a second chair and give Alex the keyboard.', '"Explain it to me," you say. "All of it."', caught ? 'At line 88 Alex stops. "Wait. This would break on Zoë." They write the failing test, and then the fix.' : 'At the encoding part Alex says "oh!" out loud, and then goes back to fix the import page too.', '! You watch somebody become slightly harder to replace.', '? SHIP IT, together.'];
}

function ship(s) {
  if (!s.code) return ['There is nothing to ship.'];
  if (s.room !== 'desk') return ['You’ll need your laptop for that.'];
  if (s.shipped) return ['Once was enough.'];
  if (s.bug === 'known') return ['You know what’s on line 88. You can’t un-know it. FIX BUG first.'];
  spend(s, 10);
  s.shipped = true;
  feel(s, s.bug === 'hidden' ? 2 : 10);
  return ['Merge. Deploy. A small green tick.', s.bug === 'hidden' ? '~ That was fast. You didn’t actually read it, did you?' : '! It’s out there, and you could defend it in any room.', s.did.meeting ? '? The day is nearly done. WAIT, or make use of what’s left.' : '? The meeting is at 14:00.'];
}

function test(s) {
  if (!s.code) return ['No code, no tests. In a way, everything passes.'];
  spend(s, 5);
  return s.bug === 'known' ? ['Still green, which is the frightening part.'] : ['42 passed, 0 failed.', ...(s.bug === 'hidden' ? ['~ Every customer in the test data is called "Test User".'] : [])];
}

function answer(s, how) {
  if (s.room !== 'meeting' || !s.did.asked || s.did.meeting) return ['Nobody asked you anything. It’s quite peaceful.'];
  s.did.meeting = how;
  spend(s, 45);
  if (how === 'yes') { feel(s, s.did.review ? 8 : -4); return ['"I’m in," you say.', s.did.review ? '"But we read everything it writes. I found one this morning the tests missed." The room goes quiet, and then people write that down.' : '"Fantastic," says your manager, and moves on. You feel volunteered.']; }
  if (how === 'questions') { feel(s, 6); return ['"Who reviews it? What happens when it’s wrong? How do juniors learn, if it does the junior work?"', 'Your manager opens their mouth, closes it, and opens a new slide. They type your questions into it.', '~ It isn’t a yes or a no. It might be more useful than either.']; }
  feel(s, -3);
  return ['"Not like this," you say. It comes out steadier than you feel.', '"Noted," says your manager. Maya, at the back, almost smiles.'];
}

function think(s) {
  if (s.room === 'park') {
    return once(s, 'bench', 20, [
      'You sit. The sun comes through the leaves in pieces.', '~ You didn’t get into this for the syntax. You liked it when something broken started working.',
      '~ The tool is very good. It doesn’t want anything. You do.', '! The fear doesn’t leave, but it moves over and makes room for curiosity.',
    ], ['The bench is still here. So are you.']);
  }
  if (s.did.maya) return ['~ "Read it as if a stranger wrote it."', '~ What do you know that it doesn’t? The customers. The history. Alex.'];
  return ['Your thoughts go round like the headlines do.', '? It might help to talk to someone, or to get some air.'];
}

function leave(s) {
  if (s.room !== 'park' && s.room !== 'lobby') return ['You look at the door. You’d have to walk through the lobby.'];
  if (!s.did.leaving) { s.did.leaving = true; return ['~ You could just go. Not to lunch. Go.', '? QUIT again if you mean it.']; }
  s.ending = 'walk';
  return [];
}

const HELP = ['LOOK · GO NORTH · EXAMINE DUCK · TALK TO MAYA · THINK · WAIT', 'CODE WITH AI · CODE BY HAND · RUN TESTS · REVIEW CODE · FIX BUG · PAIR WITH ALEX · SHIP IT', 'STATUS · UNDO · RESTART · ENDINGS', '? Press Tab to complete a word and ↑ to repeat a command, or just use the buttons.'];

function status(s) {
  const carrying = [s.did.coffee && 'warm coffee', s.did.article && 'a headline you can’t shake', s.did.maya && 'Maya’s advice', s.did.alex && 'a customer named Zoë', s.did.bench && 'some perspective'].filter(Boolean);
  return [`It is ${clock(s.time)}. You feel ${moodWord(s.mood)}. The ticket is ${ticketWord(s)}.`, carrying.length ? `You are carrying ${carrying.join(', ')}.` : 'You aren’t carrying anything in particular.'];
}

const place = s => [`# ${ROOMS[s.room].name}`, ...ROOMS[s.room].look(s)];

/** Each rule is [pattern, handler(state, match)]. The first match wins. */
const RULES = [
  [/^(?:go |walk |head )?(?:to )?(?:the )?(north|south|east|west|inside|outside|in|out|n|s|e|w)$/, (s, [, way]) => {
    const to = ROOMS[s.room].exits[WAYS[way] || way];
    if (!to) return ['You can’t go that way.'];
    s.room = to;
    spend(s, to === 'park' || (to === 'lobby' && way.startsWith('in')) ? 10 : 5);
    return place(s);
  }],
  [/^(look|l|look around)$/, place],
  [/^(?:code|write|type|build)\b.*\b(ai|copilot|assistant)$|^(?:use|try) (?:the )?(ai|copilot)$/, s => write(s, 'ai')],
  [/^(?:code|write|type|build)\b.*\b(hand|myself|traditional|yourself)$/, s => write(s, 'hand')],
  [/^(code|write code|write|work)$/, s => (s.code ? write(s) : ['The export ticket is waiting.', '? CODE WITH AI takes minutes. CODE BY HAND takes the morning.'])],
  [/^(run )?tests?$/, test],
  [/^(review|read|check)( the| my)? (code|it)$|^review$/, review],
  [/^fix\b/, fix],
  [/^(pair|work with|ask alex to pair)\b/, pair],
  [/^(ship|deploy|merge)\b/, ship],
  [/^(say )?yes$|^i'?m in$/, s => answer(s, 'yes')],
  [/^(say )?no$/, s => answer(s, 'no')],
  [/^ask (hard |some )?questions?$/, s => answer(s, 'questions')],
  [/^(?:talk|speak|chat|ask|say hi)(?: to| with)?(?: the| my)? ?(alex|junior|maya|senior|manager|boss)?$/, (s, [, who]) => {
    const here = PEOPLE[s.room];
    const name = { junior: 'alex', senior: 'maya', boss: 'manager' }[who] || who || here;
    if (!here || name !== here) return [name ? `${name === 'manager' ? 'Your manager' : name[0].toUpperCase() + name.slice(1)} isn’t here.` : 'There’s nobody here to talk to.'];
    const lines = TALK[here](s);
    spend(s, 10);
    return lines;
  }],
  [/^(?:use|make|drink|get|brew|have)\b.*(coffee|machine|espresso)/, s => (s.room !== 'kitchen' ? ['The machine is in the kitchen.'] : (spend(s, 5), once(s, 'coffee', 6, ['The machine hisses, sputters, and makes something perfect.', '! For five minutes nobody needs anything from you.'], ['Any more and you’ll be able to hear colors.'])))],
  [/^(think|reflect|sit|contemplate)\b/, s => { const lines = think(s); spend(s, 15); return lines; }],
  [/^(wait|rest|nap)\b/, s => { spend(s, s.time < MEETING && s.time + 60 > MEETING ? MEETING - s.time : 60); return ['Time passes, the way it does in offices.']; }],
  [/^(quit|leave|resign|walk out)\b/, leave],
  [/^(status|inventory|inv|i)$/, status],
  [/^(help|\?|commands)$/, () => HELP],
  [/^(?:examine|look at|look|x|inspect|read|take|use|pet)(?: the| my)? (.+)$/, (s, [, noun]) => {
    const thing = THINGS.find(t => t.at.includes(s.room) && t.names.some(name => noun.includes(name)));
    return thing ? thing.look(s) : ['You don’t see that here.'];
  }],
];

function judge(s) {
  if (s.shipped && s.bug === 'hidden') return 'autopilot';
  if (s.shipped && s.did.pair) return 'mentor';
  if (s.shipped && s.code === 'ai' && s.did.meeting === 'yes') return 'champion';
  return s.shipped ? 'craft' : 'tuesday';
}

/** Advance the day by one command. Changes `s` and returns the lines to print. */
export function play(s, input) {
  const text = input.toLowerCase().trim().replace(/[.!]+$/, '').replace(/\s+/g, ' ');
  let lines;
  for (const [pattern, run] of RULES) {
    const match = text.match(pattern);
    if (match) { lines = run(s, match); break; }
  }
  if (!lines) return [`You think about how to "${input.trim()}" and get nowhere.`, '? HELP lists what works.'];
  if (!s.pinged && s.time >= MEETING - 15 && !s.did.meeting && s.room !== 'meeting') {
    s.pinged = true;
    lines = [...lines, `? ${clock(s.time)}. Your calendar chimes. The meeting is in the glass room, east of your desk.`];
  }
  if (!s.ending && s.time >= DAY_END) s.ending = judge(s);
  if (s.ending) lines = [...lines, ...epilogue(s.ending)];
  return lines;
}

const epilogue = id => { const [name, ...text] = ENDINGS[id]; return [`# Ending: ${name}`, ...text, '? RESTART to live the day again, or UNDO to change your mind.']; };

/** What a player could sensibly do now, for the buttons and for Tab completion. */
export function choices(s) {
  if (s.ending) return ['restart', 'undo', 'endings'];
  const list = [];
  const { did } = s;
  if (s.room === 'meeting' && did.asked && !did.meeting) return ['say yes', 'ask questions', 'say no'];
  if (s.room === 'desk') {
    if (!s.code) list.push('code with ai', 'code by hand');
    else if (!s.shipped) list.push(...(did.review ? [] : ['review code', 'run tests']), ...(s.bug === 'known' ? ['fix bug'] : ['ship it']));
  }
  if (PEOPLE[s.room]) list.push(`talk to ${PEOPLE[s.room]}`);
  if (s.room === 'kitchen' && did.alex && s.code && !s.shipped && !did.pair) list.push('pair with alex');
  if (s.room === 'kitchen' && !did.coffee) list.push('make coffee');
  if (s.room === 'park') list.push('think');
  const thing = THINGS.find(t => t.at.includes(s.room) && !PEOPLE[s.room]?.includes(t.names[0]));
  if (thing) list.push(`examine ${thing.names[0]}`);
  list.push(...Object.keys(ROOMS[s.room].exits).map(way => `go ${way}`));
  if (s.shipped || s.time > MEETING) list.push('wait');
  return list;
}

export const vocabulary = s => [...choices(s), 'look', 'think', 'wait', 'status', 'help', 'undo', 'restart', 'endings', ...THINGS.filter(t => t.at.includes(s.room)).map(t => `examine ${t.names[0]}`)];
