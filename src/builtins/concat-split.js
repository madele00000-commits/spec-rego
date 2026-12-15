// L055-concat-split: concat, split, strings.split_n. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/strings.go: concat joins the elements of the array with the separator string, split cuts the
// string at every separator — the empty separator splitting into single characters, as Go's strings.Split — and
// strings.split_n stops at the count.

import { CODES, regoError } from '../core/errors.js';
import { isInteger, toBigInt } from '../core/number.js';
import { operandElementError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isArray, isNumber, isSet, isString } from '../core/value.js';

const stringOperand = (name, pos, v) => {
  if (!isString(v)) throw operandTypeError(name, pos, v, 'string');
  return v;
};

defineBuiltin('concat', {
  fn: ([sep, arr]) => {
    const s = stringOperand('concat', 1, sep);
    if (!isArray(arr) && !isSet(arr)) throw operandTypeError('concat', 2, arr, 'set', 'array');
    const items = isArray(arr) ? arr : arr.values();
    const parts = [];
    for (const item of items) {
      if (!isString(item)) throw operandElementError('concat', 2, arr, item, 'string');
      parts.push(item);
    }
    return parts.join(s);
  },
});

defineBuiltin('split', {
  fn: ([str, sep]) => {
    const v = stringOperand('split', 1, str);
    const s = stringOperand('split', 2, sep);
    if (s === '') return [...v];
    return v.split(s);
  },
});

defineBuiltin('strings.split_n', {
  fn: ([str, sep, count]) => {
    const v = stringOperand('strings.split_n', 1, str);
    const s = stringOperand('strings.split_n', 2, sep);
    if (!isNumber(count)) throw operandTypeError('strings.split_n', 3, count, 'number');
    if (!isInteger(count)) {
      throw regoError(CODES.evalType, 'strings.split_n: operand 3 must be integer number but got floating-point number');
    }
    const n = Number(toBigInt(count));
    // OPA's strings.split_n is not Go's SplitN: a positive count keeps the first n pieces, a negative one the
    // last -n pieces, zero the empty array, and the split is always the full split of strings.split.
    const parts = s === '' ? [...v] : v.split(s);
    if (n === 0) return [];
    if (n > 0) return parts.slice(0, n);
    return parts.slice(Math.max(parts.length + n, 0));
  },
});
