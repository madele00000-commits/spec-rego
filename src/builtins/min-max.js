// L045-min-max: max, min over arrays and sets. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/aggregates.go: the operand is one of {set, array} (OPA's error text orders them so), the extreme
// is read by the value order of core/value.js's compare — the same order sort and the set iterators use — and an
// empty collection leaves the call undefined, never an error.

import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { compare, isArray, isSet } from '../core/value.js';

function extreme(name, v) {
  if (!isArray(v) && !isSet(v)) throw operandTypeError(name, 1, v, 'set', 'array');
  const items = isArray(v) ? v : v.values();
  let best;
  let has = false;
  for (const item of items) {
    if (!has) {
      best = item;
      has = true;
    } else {
      const c = compare(item, best);
      if ((name === 'max' && c > 0) || (name === 'min' && c < 0)) best = item;
    }
  }
  return has ? best : undefined;
}

defineBuiltin('max', { fn: ([v]) => extreme('max', v) });
defineBuiltin('min', { fn: ([v]) => extreme('min', v) });
