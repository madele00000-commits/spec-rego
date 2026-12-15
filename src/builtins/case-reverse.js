// L058-case-reverse: lower, upper. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/strings.go maps through Go's unicode casing tables rune by rune; JavaScript's own lower and
// upper cover the same table for the practical repertoire, including the one multi-rune expansion upper makes
// of sharp s.

import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isString } from '../core/value.js';

defineBuiltin('lower', {
  fn: ([v]) => {
    if (!isString(v)) throw operandTypeError('lower', 1, v, 'string');
    return v.toLowerCase();
  },
});

defineBuiltin('upper', {
  fn: ([v]) => {
    if (!isString(v)) throw operandTypeError('upper', 1, v, 'string');
    return v.toUpperCase();
  },
});

defineBuiltin('strings.reverse', {
  fn: ([v]) => {
    if (!isString(v)) throw operandTypeError('strings.reverse', 1, v, 'string');
    return [...v].reverse().join('');
  },
});
