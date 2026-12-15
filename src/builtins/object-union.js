// L052-object-union: object.union, object.union_n (the recursive merge). Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/object.go: two objects merge key by key, the right operand winning on every conflict except
// where both values are themselves objects, which merge the same way inside. object.union_n folds a set or
// array of objects through the same rule from empty.

import { operandElementError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isArray, isObject, isSet, objectOf } from '../core/value.js';

function merge(a, b) {
  const out = new Map(a.entries());
  for (const [k, v] of b.entries()) {
    const existing = out.get(k);
    if (isObject(existing) && isObject(v)) out.set(k, merge(existing, v));
    else out.set(k, v);
  }
  return objectOf(out);
}

const objectOperand = (name, pos, v) => {
  if (!isObject(v)) throw operandTypeError(name, pos, v, 'object');
  return v;
};

defineBuiltin('object.union', {
  fn: ([a, b]) => merge(objectOperand('object.union', 1, a), objectOperand('object.union', 2, b)),
});

defineBuiltin('object.union_n', {
  fn: ([v]) => {
    if (!isArray(v) && !isSet(v)) throw operandTypeError('object.union_n', 1, v, 'set', 'array');
    let acc = objectOf(new Map());
    for (const item of isArray(v) ? v : v.values()) {
      if (!isObject(item)) throw operandElementError('object.union_n', 1, v, item, 'object');
      acc = merge(acc, item);
    }
    return acc;
  },
});
