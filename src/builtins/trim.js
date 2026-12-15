// L057-trim: trim, trim_left, trim_right, trim_prefix, trim_suffix, trim_space (Go's unicode.IsSpace). Its row
// is in DESIGN.md "Leaves".
//
// OPA's topdown/strings.go: trim, trim_left and trim_right cut any of the cutset's runes — not the cutset as one
// affix — off the ends, trim_prefix and trim_suffix cut the one affix once, and trim_space cuts Unicode white
// space as Go's unicode.IsSpace reads it.

import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isString } from '../core/value.js';

const stringOperand = (name, pos, v) => {
  if (!isString(v)) throw operandTypeError(name, pos, v, 'string');
  return v;
};

function trimRunes(v, cutset, left, right) {
  const cut = new Set([...cutset]);
  const chars = [...v];
  let start = 0;
  let end = chars.length;
  if (left) while (start < end && cut.has(chars[start])) start += 1;
  if (right) while (end > start && cut.has(chars[end - 1])) end -= 1;
  return chars.slice(start, end).join('');
}

// Go's unicode.IsSpace: '\t', '\n', '\v', '\f', '\r', ' ', U+0085, U+00A0 and the Unicode space category.
const SPACE = /[\t\n\v\f\r \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/u;

function trimSpace(v, left, right) {
  const chars = [...v];
  let start = 0;
  let end = chars.length;
  if (left) while (start < end && SPACE.test(chars[start])) start += 1;
  if (right) while (end > start && SPACE.test(chars[end - 1])) end -= 1;
  return chars.slice(start, end).join('');
}

defineBuiltin('trim', {
  fn: ([str, cutset]) => trimRunes(stringOperand('trim', 1, str), stringOperand('trim', 2, cutset), true, true),
});
defineBuiltin('trim_left', {
  fn: ([str, cutset]) => trimRunes(stringOperand('trim_left', 1, str), stringOperand('trim_left', 2, cutset), true, false),
});
defineBuiltin('trim_right', {
  fn: ([str, cutset]) => trimRunes(stringOperand('trim_right', 1, str), stringOperand('trim_right', 2, cutset), false, true),
});
defineBuiltin('trim_prefix', {
  fn: ([str, prefix]) => {
    const v = stringOperand('trim_prefix', 1, str);
    const p = stringOperand('trim_prefix', 2, prefix);
    return v.startsWith(p) ? v.slice(p.length) : v;
  },
});
defineBuiltin('trim_suffix', {
  fn: ([str, suffix]) => {
    const v = stringOperand('trim_suffix', 1, str);
    const s = stringOperand('trim_suffix', 2, suffix);
    return s !== '' && v.endsWith(s) ? v.slice(0, v.length - s.length) : v;
  },
});
defineBuiltin('trim_space', {
  fn: ([str]) => trimSpace(stringOperand('trim_space', 1, str), true, true),
});
