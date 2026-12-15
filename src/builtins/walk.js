// L068-walk: walk: every [path, value] of a document, as a relation. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/walk.go: the relation yields [path, value] for the document itself first — the empty path —
// then every child in the document's own order, objects by their keys, arrays in order, sets in theirs.

import { defineBuiltin } from '../core/registry.js';
import { num } from '../core/number.js';
import { arrayOf, isArray, isObject, isSet } from '../core/value.js';

function* walkEntries(v, path) {
  yield [arrayOf(path), v];
  if (isObject(v)) {
    for (const [k, child] of v.entries()) {
      yield* walkEntries(child, [...path, k]);
    }
  } else if (isArray(v)) {
    for (let i = 0; i < v.length; i += 1) {
      yield* walkEntries(v[i], [...path, num(BigInt(i))]);
    }
  } else if (isSet(v)) {
    for (const child of v.values()) {
      yield* walkEntries(child, [...path, child]);
    }
  }
}

defineBuiltin('walk', {
  * relation([v]) {
    yield* walkEntries(v, []);
  },
});
