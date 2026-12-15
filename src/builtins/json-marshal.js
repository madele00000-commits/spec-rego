// L065-json-marshal: json.marshal. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/json.go builtinJSONMarshal: the value as compact JSON — object keys sorted, a set a sorted
// array, a number its exact decimal text as written or computed (1.50 keeps its trailing zero).

import { operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { compare, isArray, isBoolean, isNumber, isObject, isSet, isString } from '../core/value.js';

function writeJson(v, out) {
  if (v === null) { out.push('null'); return; }
  if (isBoolean(v)) { out.push(v ? 'true' : 'false'); return; }
  if (isNumber(v)) { out.push(v.text); return; }
  if (isString(v)) { out.push(JSON.stringify(v)); return; }
  if (isArray(v)) {
    out.push('[');
    v.forEach((item, i) => {
      if (i > 0) out.push(',');
      writeJson(item, out);
    });
    out.push(']');
    return;
  }
  if (isObject(v)) {
    const keys = [...v.keys()].sort(compare);
    out.push('{');
    keys.forEach((k, i) => {
      if (i > 0) out.push(',');
      writeJson(k, out);
      out.push(':');
      writeJson(v.get(k), out);
    });
    out.push('}');
    return;
  }
  if (isSet(v)) {
    const items = [...v.values()].sort(compare);
    out.push('[');
    items.forEach((item, i) => {
      if (i > 0) out.push(',');
      writeJson(item, out);
    });
    out.push(']');
    return;
  }
  throw operandTypeError('json.marshal', 1, v, 'any');
}

defineBuiltin('json.marshal', {
  fn: ([v]) => {
    const out = [];
    writeJson(v, out);
    return out.join('');
  },
});
