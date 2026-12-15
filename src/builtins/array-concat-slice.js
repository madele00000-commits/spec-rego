// L047-array-concat-slice: array.concat, array.slice. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/array.go: array.concat joins two arrays into one new array, and array.slice(arr, start, stop)
// reads the half-open range with both ends clamped into [0, len] — negative and over-long indices reach the ends,
// never an error — a start past the stop reading as empty.

import { isInteger, toBigInt } from '../core/number.js';
import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isArray, isNumber } from '../core/value.js';

const arrayOperand = (name, pos, v) => {
  if (!isArray(v)) throw operandTypeError(name, pos, v, 'array');
  return v;
};

const indexOperand = (name, pos, v) => {
  if (!isNumber(v)) throw operandTypeError(name, pos, v, 'number');
  return toBigInt(v);
};

defineBuiltin('array.concat', {
  fn: ([a, b]) => [...arrayOperand('array.concat', 1, a), ...arrayOperand('array.concat', 2, b)],
});

defineBuiltin('array.slice', {
  fn: ([arr, start, stop]) => {
    const v = arrayOperand('array.slice', 1, arr);
    const len = BigInt(v.length);
    const clamp = (x) => (x < 0n ? 0n : x > len ? len : x);
    const from = clamp(indexOperand('array.slice', 2, start));
    const to = clamp(indexOperand('array.slice', 3, stop));
    return v.slice(Number(from), Number(to < from ? from : to));
  },
});
