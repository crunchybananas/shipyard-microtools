// Reads the small expressions people type into parts, such as item.price * 1.2 or
// `${item.name} is ${item.age}`. It never runs text as code, so a shared flow is safe to open.

const TOKEN = /\s*(?:(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|([A-Za-z_$][\w$]*)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|(`(?:[^`\\]|\\.)*`)|(=>|\?\.|\?\?|\*\*|===|!==|==|!=|<=|>=|&&|\|\||[-+*/%<>!?:.,()[\]{}]))/y;
const POWER = { '??': 1, '||': 2, '&&': 3, '==': 4, '!=': 4, '===': 4, '!==': 4, '<': 5, '>': 5, '<=': 5, '>=': 5, '+': 6, '-': 6, '*': 7, '/': 7, '%': 7, '**': 8 };
const APPLY = {
  '==': (a, b) => a == b, '!=': (a, b) => a != b, '===': (a, b) => a === b, '!==': (a, b) => a !== b, // eslint-disable-line eqeqeq
  '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b,
  '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b, '**': (a, b) => a ** b,
};
const bare = entries => Object.freeze(Object.assign(Object.create(null), entries));
const WORDS = bare({
  true: true, false: false, null: null, undefined, NaN, Infinity,
  Math: bare(Object.fromEntries(Object.getOwnPropertyNames(Math).map(key => [key, Math[key]]))),
  Object: bare({ keys: Object.keys, values: Object.values, entries: Object.entries }),
  Number: value => Number(value), String: value => String(value), Boolean: value => Boolean(value),
});
const HIDDEN = new Set(['constructor', '__proto__', 'prototype', '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__']);

function read(object, wanted) {
  const key = String(wanted); // settled once, so that it cannot change between the check and the read
  if (object == null) throw new Error(`Cannot read "${key}" of ${object}`);
  if (typeof object === 'function' || HIDDEN.has(key)) throw new Error(`"${key}" is not available here`);
  return object[key];
}
const unescape = text => text.replace(/\\(.)/g, (_, c) => ({ n: '\n', t: '\t' })[c] ?? c);

function split(source) {
  const tokens = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < source.trimEnd().length) {
    const at = TOKEN.lastIndex, match = TOKEN.exec(source);
    if (!match) throw new Error(`Unexpected "${source.slice(at).trim()[0]}"`);
    const [, number, word, string, template, sign] = match;
    if (HIDDEN.has(word)) throw new Error(`"${word}" is not available here`);
    tokens.push(number ? { value: Number(number) } : word ? { word } : string ? { value: unescape(string.slice(1, -1)) } : template ? { template: template.slice(1, -1) } : { sign });
  }
  return tokens;
}

/** Turns text into a function of the named values. Throws with a readable message. */
export function compile(source, names) {
  const tokens = split(source);
  let at = 0;
  const is = sign => tokens[at]?.sign === sign;
  const take = sign => is(sign) && ++at > 0;
  const show = token => token ? token.sign ?? token.word ?? JSON.stringify(token.value ?? token.template) : 'the end';
  const need = sign => { if (!take(sign)) throw new Error(`Expected "${sign}" but found ${show(tokens[at])}`); };
  const list = end => { const items = []; while (!take(end)) { items.push(whole()); if (!is(end)) need(','); } return items; };

  /** x => … or (x, y) => …, if that is what comes next. */
  function arrow() {
    const start = at, params = [];
    if (tokens[at]?.word) params.push(tokens[at++].word);
    else if (take('(')) while (!take(')')) { if (!tokens[at]?.word) { at = start; return null; } params.push(tokens[at++].word); if (!is(')') && !take(',')) { at = start; return null; } }
    if (!params.length && at === start || !take('=>')) { at = start; return null; }
    const body = whole();
    return scope => (...values) => body(Object.assign(Object.create(scope), Object.fromEntries(params.map((name, i) => [name, values[i]]))));
  }
  function whole() {
    const lambda = arrow();
    if (lambda) return lambda;
    const test = binary(0);
    if (!take('?')) return test;
    const yes = whole();
    need(':');
    const no = whole();
    return scope => test(scope) ? yes(scope) : no(scope);
  }
  function binary(least) {
    let left = unary();
    for (let sign; (sign = tokens[at]?.sign) in POWER && POWER[sign] > least;) {
      at++;
      const a = left, b = binary(sign === '**' ? POWER[sign] - 1 : POWER[sign]);
      left = sign === '&&' ? scope => a(scope) && b(scope) : sign === '||' ? scope => a(scope) || b(scope) : sign === '??' ? scope => a(scope) ?? b(scope) : scope => APPLY[sign](a(scope), b(scope));
    }
    return left;
  }
  function unary() {
    if (take('!')) { const value = unary(); return scope => !value(scope); }
    if (take('-')) { const value = unary(); return scope => -value(scope); }
    if (take('+')) { const value = unary(); return scope => +value(scope); }
    return postfix(primary());
  }
  /** Property reads and method calls. Each step hands on its owner, so that methods keep their "this". */
  function postfix(value) {
    let owner = null;
    for (;;) {
      const before = value;
      if (is('.') || is('?.')) {
        const maybe = tokens[at++].sign === '?.', key = tokens[at++]?.word;
        if (!key) throw new Error('Expected a name after the dot');
        const from = before;
        owner = from;
        value = maybe ? scope => { const object = from(scope); return object == null ? undefined : read(object, key); } : scope => read(from(scope), key);
        value.key = () => key;
      } else if (take('[')) {
        const inner = whole();
        need(']');
        owner = before;
        value = scope => read(before(scope), inner(scope));
        value.key = inner;
      } else if (take('(')) {
        const args = list(')'), from = owner, key = before.key;
        value = scope => {
          const self = from?.(scope), call = from ? self == null ? undefined : read(self, key(scope)) : before(scope);
          if (typeof call !== 'function') throw new Error(from ? `There is no "${key(scope)}" to call on this value` : 'That is not something you can call');
          return call.apply(self, args.map(arg => arg(scope)));
        };
        owner = null;
      } else return value;
    }
  }
  function primary() {
    const token = tokens[at++];
    if (!token) throw new Error('The expression stops too early');
    if ('value' in token) return () => token.value;
    if ('template' in token) {
      const parts = token.template.split(/\$\{([^{}]*)\}/).map((part, i) => i % 2 ? inner(part) : () => unescape(part));
      return scope => parts.map(part => part(scope)).join('');
    }
    if (token.word) {
      const { word } = token;
      return scope => { if (word in scope) return scope[word]; throw new Error(`"${word}" is not known here. Try ${names[0]}.`); };
    }
    if (token.sign === '(') { const value = whole(); need(')'); return value; }
    if (token.sign === '[') { const items = list(']'); return scope => items.map(item => item(scope)); }
    if (token.sign === '{') {
      const pairs = [];
      while (!take('}')) {
        const key = tokens[at++], name = key?.word ?? key?.value;
        if (name === undefined) throw new Error('Expected a name inside { }');
        pairs.push([String(name), take(':') ? whole() : scope => scope[name]]);
        if (!is('}')) need(',');
      }
      return scope => Object.fromEntries(pairs.map(([name, value]) => [name, value(scope)]));
    }
    throw new Error(`Unexpected ${show(token)}`);
  }
  /** An expression inside a template sees the same names. */
  function inner(part) { const run = compile(part, names); return scope => run.within(scope); }

  if (!tokens.length) throw new Error('Type an expression');
  const body = whole();
  if (at < tokens.length) throw new Error(`Unexpected ${show(tokens[at])}`);
  const run = (...values) => body(Object.assign(Object.create(WORDS), Object.fromEntries(names.map((name, i) => [name, values[i]]))));
  run.within = body;
  return run;
}
