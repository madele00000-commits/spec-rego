// L046-sort: sort. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/sort.go: the operand is a set or an array, the result one array of its values in the value order
// of core/value.js's compare — the total order OPA sorts by — and anything else is the type error
// `sort: operand 1 must be one of {set, array} but got <type>`.

import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { compare, isArray, isSet } from '../core/value.js';

defineBuiltin('sort', {
  fn: ([v]) => {
    if (!isArray(v) && !isSet(v)) throw operandTypeError('sort', 1, v, 'set', 'array');
    const items = isArray(v) ? [...v] : [...v.values()];
    return items.sort(compare);
  },
});
