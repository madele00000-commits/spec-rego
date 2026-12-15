// L044-sum-product: sum, product. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/aggregates.go: the operand is a set or an array of numbers — a non-number element is the type
// error `<name>: operand 1 must be array of numbers but got array containing <type>` (set likewise) — the empty
// collection sums to 0 and multiplies to 1, and the arithmetic is the exact arithmetic of L038's add/multiply.

import { num } from '../core/number.js';
import { operandElementError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isArray, isNumber, isSet } from '../core/value.js';
import { add, multiply } from './arith.js';

function fold(name, v, empty, op) {
  if (!isArray(v) && !isSet(v)) throw operandTypeError(name, 1, v, 'set', 'array');
  let acc = empty;
  for (const item of isArray(v) ? v : v.values()) {
    if (!isNumber(item)) throw operandElementError(name, 1, v, item, 'number');
    acc = op(acc, item);
  }
  return acc;
}

const num0 = () => num(0n);
const num1 = () => num(1n);

defineBuiltin('sum', { fn: ([v]) => fold('sum', v, num0(), add) });
defineBuiltin('product', { fn: ([v]) => fold('product', v, num1(), multiply) });

