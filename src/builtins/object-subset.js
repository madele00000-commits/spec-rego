// L053-object-subset: object.subset. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/object.go: object.subset(super, sub) walks the sub-object; every key must exist in super, and
// object values must subset recursively while scalars, arrays and sets compare by equality. Set and array
// operands of the same shape use the subset rule inside their elements as Go writes it: arrays pair off in
// order, sets must cover every element by some element of the other set.

import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { equal, isArray, isObject, isSet } from '../core/value.js';

function objectSubset(sup, sub) {
  if (!isObject(sup)) return false;
  for (const [k, v] of sub.entries()) {
    if (!sup.has(k)) return false;
    if (!subsetOf(sup.get(k), v)) return false;
  }
  return true;
}

function setSubset(sup, sub) {
  if (!isSet(sup) && !isArray(sup)) return false;
  const candidates = isSet(sup) ? sup.values() : sup;
  for (const item of sub.values()) {
    let covered = false;
    for (const cand of candidates) {
      if (equal(cand, item)) { covered = true; break; }
    }
    if (!covered) return false;
  }
  return true;
}

function arrayAt(sup, sub, start) {
  for (let i = 0; i < sub.length; i += 1) {
    if (!subsetOf(sup[start + i], sub[i])) return false;
  }
  return true;
}

function arraySubset(sup, sub) {
  if (!isArray(sup)) return false;
  if (sub.length > sup.length) return false;
  for (let start = 0; start + sub.length <= sup.length; start += 1) {
    if (arrayAt(sup, sub, start)) return true;
  }
  return sub.length === 0;
}

function subsetOf(sup, sub) {
  if (isObject(sub)) return objectSubset(sup, sub);
  if (isSet(sub)) return setSubset(sup, sub);
  if (isArray(sub)) return arraySubset(sup, sub);
  return equal(sup, sub);
}

defineBuiltin('object.subset', {
  fn: ([sup, sub]) => {
    if (!isObject(sup) && !isArray(sup) && !isSet(sup)) throw operandTypeError('object.subset', 1, sup, 'object', 'set', 'array');
    return subsetOf(sup, sub);
  },
});
