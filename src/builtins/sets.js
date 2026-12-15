// L049-sets: `&`, `|`, intersection, union. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/sets.go and the infix operators: `and` and `or` are the binary `&` and `|` over two sets;
// intersection and union read ONE operand, a set of sets — intersection of the empty set is undefined, union of
// it the empty set.

import { operandElementError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isSet, setOf } from '../core/value.js';

const setOperand = (name, pos, v) => {
  if (!isSet(v)) throw operandTypeError(name, pos, v, 'set');
  return v;
};

defineBuiltin('and', {
  fn: ([a, b]) => {
    const x = setOperand('and', 1, a);
    const y = setOperand('and', 2, b);
    return setOf([...x.values()].filter((item) => y.has(item)));
  },
});

defineBuiltin('or', {
  fn: ([a, b]) => {
    const x = setOperand('or', 1, a);
    const y = setOperand('or', 2, b);
    return setOf([...x.values(), ...y.values()]);
  },
});

function setOfSets(name, v) {
  const outer = setOperand(name, 1, v);
  const inner = [];
  for (const item of outer.values()) {
    if (!isSet(item)) throw operandElementError(name, 1, outer, item, 'set');
    inner.push(item);
  }
  return inner;
}

defineBuiltin('intersection', {
  fn: ([v]) => {
    const sets = setOfSets('intersection', v);
    // intersection of no sets is the empty set (OPA), union of them the empty set too.
    if (sets.length === 0) return setOf([]);
    const [first, ...rest] = sets;
    return setOf([...first.values()].filter((item) => rest.every((s) => s.has(item))));
  },
});

defineBuiltin('union', {
  fn: ([v]) => {
    const sets = setOfSets('union', v);
    const out = [];
    for (const s of sets) out.push(...s.values());
    return setOf(out);
  },
});
