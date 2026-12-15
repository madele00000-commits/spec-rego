// L059-search: indexof, indexof_n, contains. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/strings.go: indexof answers the first rune offset of the search string or -1, indexof_n the
// list of every non-overlapping hit, and contains the boolean. The empty search string matches at offset zero
// and then between the runes, as Go's strings package reads it.

import { operandTypeError } from '../core/operands.js';
import { num } from '../core/number.js';
import { builtinError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isString } from '../core/value.js';

const stringOperand = (name, pos, v) => {
  if (!isString(v)) throw operandTypeError(name, pos, v, 'string');
  return v;
};

function runeOffsets(v) {
  const offsets = new Map();
  let i = 0;
  for (const ch of v) {
    offsets.set(i, offsets.size);
    i += ch.length;
  }
  offsets.set(v.length, offsets.size);
  return offsets;
}

defineBuiltin('indexof', {
  fn: ([str, search]) => {
    const v = stringOperand('indexof', 1, str);
    const s = stringOperand('indexof', 2, search);
    if (s === '') throw builtinError('indexof', 'empty search character');
    const idx = v.indexOf(s);
    if (idx < 0) return num(-1n);
    return num(BigInt(runeOffsets(v).get(idx)));
  },
});

defineBuiltin('indexof_n', {
  fn: ([str, search]) => {
    const v = stringOperand('indexof_n', 1, str);
    const s = stringOperand('indexof_n', 2, search);
    const offsets = runeOffsets(v);
    const out = [];
    if (s === '') throw builtinError('indexof_n', 'empty search character');
    let pos = 0;
    for (;;) {
      const idx = v.indexOf(s, pos);
      if (idx < 0) break;
      out.push(num(BigInt(offsets.get(idx))));
      pos = idx + s.length;
    }
    return out;
  },
});

defineBuiltin('contains', {
  fn: ([str, search]) => {
    const v = stringOperand('contains', 1, str);
    const s = stringOperand('contains', 2, search);
    return v.includes(s);
  },
});

defineBuiltin('strings.count', {
  fn: ([str, search]) => {
    const v = stringOperand('strings.count', 1, str);
    const s = stringOperand('strings.count', 2, search);
    if (s === '') return num(BigInt([...v].length + 1));
    let n = 0;
    let pos = 0;
    for (;;) {
      const idx = v.indexOf(s, pos);
      if (idx < 0) break;
      n += 1;
      pos = idx + s.length;
    }
    return num(BigInt(n));
  },
});
