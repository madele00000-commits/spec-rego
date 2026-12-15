// L050-object-get-keys: object.get (a key or a path), object.keys. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/object.go: object.get reads one key — or, given an array, the path of keys it holds — with the
// default answering when the object or any step of the path has no such key, and object.keys reads the object's
// keys as one array in the value order of core/value.js's compare.

import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isInteger, toBigInt } from '../core/number.js';
import { compare, isArray, isNumber, isObject } from '../core/value.js';

const objectOperand = (name, pos, v) => {
  if (!isObject(v)) throw operandTypeError(name, pos, v, 'object');
  return v;
};

defineBuiltin('object.get', {
  fn: ([obj, key, fallback]) => {
    const o = objectOperand('object.get', 1, obj);
    const keys = isArray(key) ? key : [key];
    let cur = o;
    for (const k of keys) {
      if (isObject(cur)) {
        cur = cur.get(k);
      } else if (isArray(cur) && isNumber(k) && isInteger(k)) {
        const idx = toBigInt(k);
        cur = idx >= 0n && idx < BigInt(cur.length) ? cur[Number(idx)] : undefined;
      } else {
        return fallback;
      }
      if (cur === undefined) return fallback;
    }
    return cur;
  },
});

defineBuiltin('object.keys', {
  fn: ([obj]) => {
    const o = objectOperand('object.keys', 1, obj);
    return [...o.keys()].sort(compare);
  },
});
