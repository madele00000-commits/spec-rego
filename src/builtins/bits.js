// L042-bits: bits.or, bits.and, bits.negate, bits.xor, bits.lsh, bits.rsh. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/bits.go: the bit builtins operate on arbitrary-precision integers exactly as Go's big.Int —
// negate is the two's-complement bitwise not, so bits.negate(0) is -1 — and the shifts count by their second
// operand.

import { isInteger, num, toBigInt } from '../core/number.js';
import { CODES, regoError } from '../core/errors.js';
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

const binary = (name, op) => ([a, b]) => num(op(intOperand(name, 1, a), intOperand(name, 2, b)));

defineBuiltin('bits.or', { fn: binary('bits.or', (a, b) => a | b) });
defineBuiltin('bits.and', { fn: binary('bits.and', (a, b) => a & b) });
defineBuiltin('bits.xor', { fn: binary('bits.xor', (a, b) => a ^ b) });
defineBuiltin('bits.negate', { fn: ([a]) => num(~intOperand('bits.negate', 1, a)) });
function shift(name, op) {
  return ([a, b]) => {
    const x = intOperand(name, 1, a);
    const y = intOperand(name, 2, b);
    if (y < 0n) {
      throw regoError(CODES.evalType, `${name}: operand 2 must be an unsigned integer number but got a negative integer`);
    }
    return num(op(x, y));
  };
}

defineBuiltin('bits.lsh', { fn: shift('bits.lsh', (a, b) => a << b) });
defineBuiltin('bits.rsh', { fn: shift('bits.rsh', (a, b) => a >> b) });
