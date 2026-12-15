// L039-rounding: round, ceil, floor, abs. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/arithmetic.go: round goes to the nearest integer with halves away from zero, as Go's
// math.Round reads it; ceil and floor follow the float; abs negates the negative. Numbers already integral
// pass through the first three unchanged.

import { isInteger, num, toBigInt, toFloat } from '../core/number.js';
import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isNumber } from '../core/value.js';

const numberOperand = (name, v) => {
  if (!isNumber(v)) throw operandTypeError(name, 1, v, 'number');
  return v;
};

const integral = (name, pick) => ([v]) => {
  const n = numberOperand(name, v);
  if (isInteger(n)) return n;
  return num(pick(toFloat(n)));
};

defineBuiltin('round', { fn: integral('round', (x) => (x < 0 ? -Math.round(-x) : Math.round(x))) });
defineBuiltin('ceil', { fn: integral('ceil', (x) => Math.ceil(x)) });
defineBuiltin('floor', { fn: integral('floor', (x) => Math.floor(x)) });

defineBuiltin('abs', {
  fn: ([v]) => {
    const n = numberOperand('abs', v);
    if (isInteger(n)) {
      const b = toBigInt(n);
      if (b !== null) return num(b < 0n ? -b : b);
    }
    return num(Math.abs(toFloat(n)));
  },
});
