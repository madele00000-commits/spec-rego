// L040-numbers-range: numbers.range, numbers.range_step. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/numbers.go: both operands must be integers — the floating-point type error names them as such —
// and the range runs inclusively in whichever direction the operands point. range_step counts by its third
// operand, which must be a positive integer (the doubled prefix is how OPA's own error nesting prints it).

import { CODES, regoError } from '../core/errors.js';
import { isInteger, num, toBigInt } from '../core/number.js';
import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isNumber } from '../core/value.js';

function intOperand(name, pos, v) {
  if (!isNumber(v)) throw operandTypeError(name, pos, v, 'number');
  if (!isInteger(v)) {
    throw regoError(CODES.evalType, `${name}: operand ${pos} must be integer number but got floating-point number`);
  }
  return toBigInt(v);
}

function buildRange(name, a, b, step) {
  const out = [];
  if (step === 0n) return out;
  if (a <= b) {
    for (let i = a; i <= b; i += step) out.push(num(i));
  } else {
    for (let i = a; i >= b; i -= step) out.push(num(i));
  }
  return out;
}

defineBuiltin('numbers.range', {
  fn: ([a, b]) => buildRange('numbers.range', intOperand('numbers.range', 1, a), intOperand('numbers.range', 2, b), 1n),
});

defineBuiltin('numbers.range_step', {
  fn: ([a, b, step]) => {
    const x = intOperand('numbers.range_step', 1, a);
    const y = intOperand('numbers.range_step', 2, b);
    const s = intOperand('numbers.range_step', 3, step);
    if (s <= 0n) {
      throw regoError(CODES.evalBuiltin, 'numbers.range_step: numbers.range_step: step must be a positive integer');
    }
    return buildRange('numbers.range_step', x, y, s);
  },
});
