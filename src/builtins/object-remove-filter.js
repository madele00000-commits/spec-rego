// L051-object-remove-filter: object.remove, object.filter. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/object.go: both take the object and a second operand that may be a set, array or object — only
// its keys matter in the object form — and answer a fresh object with the listed keys gone or kept, in the
// operand's own order.

import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isArray, isObject, isSet, objectOf } from '../core/value.js';

function keysOf(name, v) {
  if (isArray(v) || isSet(v)) return [...(isArray(v) ? v : v.values())];
  if (isObject(v)) return [...v.keys()];
  throw operandTypeError(name, 2, v, 'object', 'set', 'array');
}

const objectOperand = (name, v) => {
  if (!isObject(v)) throw operandTypeError(name, 1, v, 'object');
  return v;
};

defineBuiltin('object.remove', {
  fn: ([obj, keys]) => {
    const o = objectOperand('object.remove', obj);
    const drop = new Set(keysOf('object.remove', keys).map((k) => (typeof k === 'object' && k !== null ? JSON.stringify(k) : k)));
    const out = new Map();
    for (const [k, v] of o.entries()) {
      const probe = typeof k === 'object' && k !== null ? JSON.stringify(k) : k;
      if (!drop.has(probe)) out.set(k, v);
    }
    return objectOf(out);
  },
});

defineBuiltin('object.filter', {
  fn: ([obj, keys]) => {
    const o = objectOperand('object.filter', obj);
    const keep = new Set(keysOf('object.filter', keys).map((k) => (typeof k === 'object' && k !== null ? JSON.stringify(k) : k)));
    const out = new Map();
    for (const [k, v] of o.entries()) {
      const probe = typeof k === 'object' && k !== null ? JSON.stringify(k) : k;
      if (keep.has(probe)) out.set(k, v);
    }
    return objectOf(out);
  },
});
