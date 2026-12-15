// L066-json-marshal-options: json.marshal_with_options. Its row is in DESIGN.md "Leaves".
//
// OPA's topdown/json.go: the same exact JSON as json.marshal, with the options object's `indent` and `prefix`
// opening the multiline form Go's json.MarshalIndent writes — `pretty` true the tab-indented shorthand — and
// HTML escaping never applied to the value's own text.

import { operandError, operandTypeError } from '../core/operands.js';
import { defineBuiltin } from '../core/registry.js';
import { compare, isArray, isBoolean, isNumber, isObject, isSet, isString } from '../core/value.js';

function writeJson(v, out, indent, prefix, depth) {
  const pad = indent === null ? null : (n) => prefix + indent.repeat(n);
  if (v === null) { out.push('null'); return; }
  if (isBoolean(v)) { out.push(v ? 'true' : 'false'); return; }
  if (isNumber(v)) { out.push(v.text); return; }
  if (isString(v)) { out.push(JSON.stringify(v)); return; }
  if (isArray(v)) {
    if (v.length === 0) { out.push('[]'); return; }
    out.push('[');
    v.forEach((item, i) => {
      if (i > 0) out.push(',');
      if (indent !== null) out.push('\n' + pad(depth + 1));
      writeJson(item, out, indent, prefix, depth + 1);
    });
    if (indent !== null) out.push('\n' + pad(depth));
    out.push(']');
    return;
  }
  if (isObject(v)) {
    const keys = [...v.keys()].sort(compare);
    if (keys.length === 0) { out.push('{}'); return; }
    out.push('{');
    keys.forEach((k, i) => {
      if (i > 0) out.push(',');
      if (indent !== null) out.push('\n' + pad(depth + 1));
      writeJson(k, out, null, prefix, depth + 1);
      out.push(indent === null ? ':' : ': ');
      writeJson(v.get(k), out, indent, prefix, depth + 1);
    });
    if (indent !== null) out.push('\n' + pad(depth));
    out.push('}');
    return;
  }
  if (isSet(v)) {
    const items = [...v.values()].sort(compare);
    writeJson(items, out, indent, prefix, depth);
    return;
  }
  throw operandTypeError('json.marshal_with_options', 1, v, 'any');
}

defineBuiltin('json.marshal_with_options', {
  fn: ([v, opts]) => {
    let indent = null;
    let prefix = '';
    let multiline = false;
    let disabled = false;
    if (isObject(opts)) {
      const known = new Set(['indent', 'prefix', 'pretty']);
      for (const k of opts.keys()) {
        if (!known.has(k)) {
          throw operandError('json.marshal_with_options', 2, `object contained unknown key "${k}"`);
        }
      }
      const ind = opts.get('indent');
      const pre = opts.get('prefix');
      const pretty = opts.get('pretty');
      if (isString(pre)) { prefix = pre; multiline = true; }
      if (isString(ind)) { indent = ind; multiline = true; }
      if (pretty === true) multiline = true;
      if (pretty === false) disabled = true;
    }
    if (disabled) multiline = false;
    if (multiline && indent === null) indent = '\t';
    const out = [];
    writeJson(v, out, multiline ? indent : null, prefix, 0);
    const body = out.join('');
    return multiline ? prefix + body : body;
  },
});
