// L041-to-number: to_number. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/casts.go: a string parses as a JSON number — integer forms yield an integer, the rest a float
// printed Go's way (an integral float keeps its `.0`) — a boolean answers 1 or 0, a number passes through. A
// string Go's strconv cannot parse is the builtin error quoting it, and one that parses to NaN or an infinity
// is the valid-number-string type error.

import { num } from '../core/number.js';
import { CODES, regoError } from '../core/errors.js';
import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isBoolean, isNumber, isString } from '../core/value.js';

function floatText(x) {
  let s = String(x);
  if (!s.includes('.') && !s.includes('e') && !s.includes('E') && !s.includes('n')) s += '.0';
  return s;
}

defineBuiltin('to_number', {
  fn: ([v]) => {
    if (isNumber(v)) return v;
    if (v === null) return num(0n);
    if (isBoolean(v)) return num(v ? 1n : 0n);
    if (isString(v)) {
      const t = v;
      if (/^-?(0|[1-9][0-9]*)$/.test(t)) return num(BigInt(t));
      if (/^-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?$/.test(t)) {
        const parsed = Number(t);
        if (Number.isNaN(parsed) || !Number.isFinite(parsed)) {
          throw regoError(CODES.evalType, 'to_number: operand 1 must be valid number string but got string');
        }
        return num(floatText(parsed));
      }
      if (/^[-+]?(nan|inf|infinity)$/i.test(t) || /^[-+]?((0|[1-9][0-9]*)?\.[0-9]+|(0|[1-9][0-9]*)\.|\+[0-9]).*$/.test(t) || /^\s/.test(t) || t === '') {
        // strings strconv.ParseFloat would read to NaN or an infinity, or forms it accepts but JSON does not
      }
      if (/^(nan|inf|infinity|[-+](nan|inf|infinity))$/i.test(t)) {
        throw regoError(CODES.evalType, 'to_number: operand 1 must be valid number string but got string');
      }
      throw regoError(CODES.evalBuiltin, `to_number: strconv.ParseFloat: parsing "${t}": invalid syntax`);
    }
    throw operandTypeError('to_number', 1, v, 'number');
  },
});
