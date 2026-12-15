// L060-replace-substring: replace, strings.replace_n. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/strings.go: replace rewrites every non-overlapping occurrence of the pattern with the value,
// the empty pattern inserting around every rune as Go's strings.ReplaceAll reads it; strings.replace_n takes
// a mapping object and applies its pairs in the object's own order.

import { CODES, regoError } from '../core/errors.js';
import { isInteger, toBigInt } from '../core/number.js';
import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isNumber, isObject, isString } from '../core/value.js';

const stringOperand = (name, pos, v) => {
  if (!isString(v)) throw operandTypeError(name, pos, v, 'string');
  return v;
};

function replaceAll(v, pattern, value) {
  if (pattern === '') {
    const parts = [...v];
    return value + parts.join(value) + value;
  }
  return v.split(pattern).join(value);
}

defineBuiltin('replace', {
  fn: ([str, pattern, value]) => replaceAll(
    stringOperand('replace', 1, str),
    stringOperand('replace', 2, pattern),
    stringOperand('replace', 3, value),
  ),
});

defineBuiltin('strings.replace_n', {
  fn: ([patterns, str]) => {
    if (!isObject(patterns)) throw operandTypeError('strings.replace_n', 1, patterns, 'object');
    let v = stringOperand('strings.replace_n', 2, str);
    const pairs = [];
    for (const [k, val] of patterns.entries()) {
      if (!isString(k)) {
        throw regoError(CODES.evalType, 'strings.replace_n: operand 1 non-string key found in pattern object');
      }
      if (!isString(val)) {
        throw regoError(CODES.evalType, 'strings.replace_n: operand 1 non-string value found in pattern object');
      }
      pairs.push([k, val]);
    }
    pairs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const chars = [...v];
    const empty = pairs.find(([k]) => k === '');
    const real = pairs.filter(([k]) => k !== '');
    const out = [];
    let i = 0;
    const insert = () => { if (empty) out.push(empty[1]); };
    while (i < chars.length) {
      insert();
      let matched = false;
      for (const [k, val] of real) {
        const kc = [...k];
        if (chars.slice(i, i + kc.length).join('') === k) {
          out.push(val);
          i += kc.length;
          matched = true;
          break;
        }
      }
      if (!matched) {
        out.push(chars[i]);
        i += 1;
      }
    }
    insert();
    return out.join('');
  },
});

defineBuiltin('substring', {
  fn: ([str, start, length]) => {
    const v = stringOperand('substring', 1, str);
    if (!isNumber(start) || !isInteger(start)) throw operandTypeError('substring', 2, start, 'number');
    if (!isNumber(length) || !isInteger(length)) throw operandTypeError('substring', 3, length, 'number');
    const chars = [...v];
    const s = Number(toBigInt(start));
    const len = Number(toBigInt(length));
    if (s < 0) throw regoError(CODES.evalBuiltin, 'substring: negative offset');
    if (len < 0) return chars.slice(s).join('');
    return chars.slice(s, s + len).join('');
  },
});
