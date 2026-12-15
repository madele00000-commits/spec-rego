// L048-array-reverse-flatten: array.reverse, array.flatten. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/array.go: array.reverse reads the array backwards, and array.flatten concatenates the elements
// that are arrays one level down — a nested array keeps its own nesting — skipping no element and never an error
// but for the operand's type.

import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isArray } from '../core/value.js';

const arrayOperand = (name, v) => {
  if (!isArray(v)) throw operandTypeError(name, 1, v, 'array');
  return v;
};

defineBuiltin('array.reverse', {
  fn: ([v]) => [...arrayOperand('array.reverse', v)].reverse(),
});

defineBuiltin('array.flatten', {
  fn: ([v]) => {
    const out = [];
    for (const item of arrayOperand('array.flatten', v)) {
      if (isArray(item)) out.push(...item);
      else out.push(item);
    }
    return out;
  },
});
