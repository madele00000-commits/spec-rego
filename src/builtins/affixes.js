// L056-affixes: startswith, endswith, strings.any_prefix_match, strings.any_suffix_match. Its row is in
// DESIGN.md "Leaves".
//
// OPA's topdown/strings.go: startswith and endswith test one string against one other; the any_ forms take a
// string or a set or array of strings as the search value and answer whether any of them is a prefix or suffix
// of the string.

import { operandElementError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { isArray, isSet, isString } from '../core/value.js';

const stringOperand = (name, pos, v) => {
  if (!isString(v)) throw operandTypeError(name, pos, v, 'string');
  return v;
};

defineBuiltin('startswith', {
  fn: ([str, prefix]) => stringOperand('startswith', 1, str).startsWith(stringOperand('startswith', 2, prefix)),
});

defineBuiltin('endswith', {
  fn: ([str, suffix]) => stringOperand('endswith', 1, str).endsWith(stringOperand('endswith', 2, suffix)),
});

function asStrings(name, pos, v) {
  if (isString(v)) return [v];
  if (!isArray(v) && !isSet(v)) throw operandTypeError(name, pos, v, 'string', 'set', 'array');
  const out = [];
  for (const item of isArray(v) ? v : v.values()) {
    if (!isString(item)) throw operandElementError(name, pos, v, item, 'string');
    out.push(item);
  }
  return out;
}

function anyMatch(name, affixOf) {
  return ([strs, affixes]) => {
    const strings = asStrings(name, 1, strs);
    const fixes = asStrings(name, 2, affixes);
    for (const v of strings) {
      for (const f of fixes) {
        if (affixOf(v, f)) return true;
      }
    }
    return false;
  };
}

defineBuiltin('strings.any_prefix_match', { fn: anyMatch('strings.any_prefix_match', (v, p) => v.startsWith(p)) });
defineBuiltin('strings.any_suffix_match', { fn: anyMatch('strings.any_suffix_match', (v, s) => v.endsWith(s)) });
